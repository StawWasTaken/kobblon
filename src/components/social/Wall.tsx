import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faPaperPlane, faReply, faThumbtack, faTrash, faEarthEurope, faPen, faFlag,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Pen, PenTab } from '@/components/ui/Pen'
import { EmojiCard } from '@/components/chat/EmojiCard'
import { StickerCard, forgetOwnStickers } from '@/components/chat/StickerCard'
import { MakeSticker } from '@/components/stickers/MakeSticker'
import { useStickerPeek } from '@/components/stickers/StickerPeek'
import { GifCard } from '@/components/chat/GifCard'
import { pictureUrl, stickersToOffer, tokenFor, useNamedPictures } from '@/lib/stickers'
import { gifsReady } from '@/lib/gifs'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { Reactions } from '@/components/social/Reactions'
import { ReportDialog } from '@/components/social/ReportDialog'
import { RichText } from '@/components/chat/RichText'
import { NameMarks } from '@/components/brand/Verified'
import {
  editWallPost, myMedia, peopleList, peopleNamed, pinWallPost, postToWall, reactionsOnMany, removeWallPost,
  mayWriteWall, wallFeed, wallOf, wallMediaUrl, wallReplies,
  type Media, type ReactionCount, type WallPost,
} from '@/lib/api'
import { avatarOf } from '@/lib/avatars'
import { profileLink, worldLink } from '@/lib/links'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/cn'

/**
 * The wall: posts on a profile, and the same posts as a feed.
 *
 * Staw asked for one thing in two places - "on ur profile & on the
 * homepage" - so it is one component with two readers behind it. A card
 * is the same card either way; the feed one says whose wall it was on,
 * because that is the part a feed cannot assume.
 *
 * Reactions rather than likes, which is Staw's rule for everything on a
 * wall, and the `reactions` table the rest of the site already uses.
 */
export function Wall({ person, feed, howMany = 20, className }: {
  /** Whose wall. Left out with `feed`, which is everybody's. */
  person?: { id: string; display_name: string | null } | null
  /** The homepage version: people you follow and your friends. */
  feed?: boolean
  howMany?: number
  className?: string
}) {
  const { profile } = useAuth()
  const toast = useToast()

  const posts = useAsync(
    async () => (feed ? wallFeed(howMany) : person ? wallOf(person.id, howMany) : []),
    [feed, person?.id, howMany],
  )

  /*
   * Whether this person may write here at all, asked of the server
   * rather than worked out from a policy the page happens to hold. The
   * box is only drawn when the answer is yes - and the answer is the
   * server's either way, so a box drawn by mistake still cannot post.
   */
  /*
   * Every `@name` on the page, asked about once. `RichText` draws a
   * mention as a pill only for a name it is told is real - otherwise an
   * email address or a typo would come out looking like a person.
   */
  const named = useAsync(
    async () => {
      const rows = posts.data ?? []
      if (!rows.length) return new Set<string>()
      const found = new Set<string>()
      for (const one of rows) {
        for (const hit of one.body.matchAll(/@([A-Za-z0-9_]{2,24})/g)) found.add(hit[1])
      }
      if (!found.size) return new Set<string>()
      const real = await peopleNamed([...found])
      return new Set(real.map((one) => one.username.toLowerCase()))
    },
    [posts.data],
  )

  const may = useAsync(
    async () => (feed ? true : profile && person ? mayWriteWall(profile.id, person.id) : false),
    [feed, profile?.id, person?.id],
  )
  const allowed = may.data !== false

  /*
   * Every post's reactions in one ask rather than one ask per card. A
   * wall of twenty posts was twenty round trips before this was written
   * for the Community wall, and it is the same mistake here.
   */
  const faces = useAsync(
    async () => {
      const rows = posts.data ?? []
      if (!rows.length) return {}
      return reactionsOnMany('wall_post' as 'post', rows.map((one) => String(one.id)))
    },
    [posts.data],
  )

  return (
    <div className={cn('space-y-3', className)}>
      {!!profile && (person || feed) && allowed && (
        <Composer
          /* The Community tab writes on **your own wall**. There is one
             place a post lives; the feed is a way of looking at several
             walls at once, not a second wall of its own. */
          wall={feed ? profile.id : person!.id}
          mine={feed || person?.id === profile.id}
          onPosted={() => posts.reload()}
        />
      )}

      {posts.loading && <Skeleton className="h-28" />}

      {!posts.loading && !posts.data?.length && (
        <EmptyState
          mood="noResults"
          title={feed ? 'Nothing yet!' : 'Nothing on this wall yet!'}
          body={feed
            ? 'Follow somebody, or say something yourself. It turns up here.'
            : allowed
              ? 'Be the first to say something!'
              : 'They only take posts from their friends.'}
        />
      )}

      {posts.data?.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          feed={feed}
          faces={faces.data?.[String(post.id)] ?? []}
          people={named.data ?? undefined}
          /*
            * Pinning belongs to a wall, not to the feed. Staw: "when u
            * pin a post it should pin it only on ur wall profile, not on
            * both ur wall profile & the community tab". The feed is a
            * view of other people's walls in time order - `wall_feed`
            * never sorted by `pinned` - so offering the control here, or
            * drawing the badge, said something the list does not do.
            */
          canPin={!feed && !!profile && profile.id === post.wall_id}
          canRemove={!!profile && (profile.id === post.author_id || profile.id === post.wall_id)}
          onChanged={() => posts.reload()}
          onReacted={() => faces.reload()}
          toast={toast}
        />
      ))}
    </div>
  )
}

/** Writing one, with the platform's own box. */
function Composer({ wall, mine, onPosted }: {
  wall: string
  mine: boolean
  onPosted: () => void
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [body, setBody] = useState('')
  const [card, setCard] = useState<'emoji' | 'media' | 'sticker' | 'gif' | null>(null)
  /* Making one, from the plus in the sticker card. */
  const [making, setMaking] = useState(false)
  /*
   * One attachment, whatever kind. Staw: "make it so a gif/sticker/
   * library gallery media is just an attachment (that u still send
   * without text) but it just doesnt automatically send when selecting a
   * gif". So picking one fills this and closes the drawer; the send
   * button is still the thing that posts.
   *
   * A library picture is a real attachment on the row. A sticker and a
   * GIF ride in the words, the way they do in chat, so they are held
   * here as the text they will become.
   */
  const [held, setHeld] = useState<
    | { kind: 'library'; one: Media }
    | { kind: 'sticker'; token: string; picture: string }
    | { kind: 'gif'; url: string }
    | null
  >(null)
  const [busy, setBusy] = useState(false)
  const [here, setHere] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)

  /* Your own library, asked for only once somebody opens the drawer: most
     people write a line and never open it. */
  const mine_media = useAsync(async () => (card === 'media' ? myMedia(24) : []), [card])

  /* Stickers and GIFs, the same two the chat window offers, under the
     same rule: no list, no button. Staw wants them on every post box on
     the platform, and a drawer that can never fill is the control
     `docs/neoclassic.md` forbids. */
  const named = useNamedPictures()
  const stickers = useMemo(() => stickersToOffer(named), [named])
  const [gifs, setGifs] = useState(false)
  useEffect(() => {
    let live = true
    void gifsReady().then((yes) => { if (live) setGifs(yes) })
    return () => { live = false }
  }, [])



  /** Words, or something attached, or both. Not neither. */
  const ready = !!body.trim() || !!held

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    try {
      /* A sticker or a GIF goes on its own line under whatever was
         typed: `RichText` draws a sticker token inline and a line that
         is nothing but a Klipy address as the picture itself, which is
         the same rule chat has always used. */
      const tail = held?.kind === 'sticker' ? held.token
        : held?.kind === 'gif' ? held.url
          : null
      await postToWall({
        wall,
        body: [body.trim(), tail].filter(Boolean).join('\n'),
        media: held?.kind === 'library' ? { kind: held.one.kind, id: held.one.id } : null,
      })
      setBody(''); setHeld(null); setCard(null)
      onPosted()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  /*
   * Who you might be naming: your friends and the people you follow,
   * asked once and filtered as you type. Not everybody on Kobblon - a
   * list of eleven thousand names behind an `@` is a search box nobody
   * asked for, and the server has the final say on a mention anyway.
   */
  const mates = useAsync(
    async () => {
      if (!profile) return []
      const [friends, following] = await Promise.all([
        peopleList(profile.id, 'friends'),
        peopleList(profile.id, 'following'),
      ])
      const seen = new Set<string>()
      return [...friends, ...following].filter((one) => {
        if (seen.has(one.id)) return false
        seen.add(one.id)
        return true
      })
    },
    [profile?.id],
  )

  /** The `@word` the caret is sitting in, if it is in one. */
  const naming = (() => {
    const box = field.current
    const at = box?.selectionStart ?? body.length
    const before = body.slice(0, at)
    const hit = /@([A-Za-z0-9_]{0,24})$/.exec(before)
    return hit ? { word: hit[1].toLowerCase(), from: at - hit[0].length, to: at } : null
  })()

  const offers = naming
    ? (mates.data ?? []).filter((one) =>
        one.username.toLowerCase().startsWith(naming.word)
        || (one.display_name ?? '').toLowerCase().includes(naming.word)).slice(0, 6)
    : []

  /** Puts the name in, where the half-typed one was. */
  const takeName = (username: string) => {
    if (!naming) return
    const next = `${body.slice(0, naming.from)}@${username} ${body.slice(naming.to)}`
    const caret = naming.from + username.length + 2
    setBody(next)
    requestAnimationFrame(() => {
      field.current?.focus()
      field.current?.setSelectionRange(caret, caret)
    })
  }

  const addEmoji = (mark: string) => {
    const box = field.current
    const at = box?.selectionStart ?? body.length
    const to = box?.selectionEnd ?? at
    setBody(body.slice(0, at) + mark + body.slice(to))
    requestAnimationFrame(() => {
      box?.focus()
      box?.setSelectionRange(at + mark.length, at + mark.length)
    })
  }

  return (
    <form onSubmit={send}>
      <Pen
        lit={here}
        tools={<>
          <PenTab
            label="Something from your library"
            on={card === 'media'}
            onPress={() => setCard((on) => (on === 'media' ? null : 'media'))}
          >
            <Icon name="workspace/world" tone="currentColor" className="h-5 w-5" />
          </PenTab>
          {!!stickers.length && (
            <PenTab
              label="Stickers"
              on={card === 'sticker'}
              onPress={() => setCard((on) => (on === 'sticker' ? null : 'sticker'))}
            >
              <Icon name="sticker" className="h-5 w-5" />
            </PenTab>
          )}
          {gifs && (
            <PenTab
              label="GIFs"
              on={card === 'gif'}
              onPress={() => setCard((on) => (on === 'gif' ? null : 'gif'))}
            >
              <Icon name="gif" className="h-5 w-5" />
            </PenTab>
          )}
          <PenTab
            label="Emoji"
            on={card === 'emoji'}
            onPress={() => setCard((on) => (on === 'emoji' ? null : 'emoji'))}
          >
            <Icon name="reaction-smile" className="h-5 w-5" />
          </PenTab>
        </>}
        card={
          card === 'emoji' ? (
            <EmojiCard onPick={addEmoji} onClose={() => setCard(null)} />
          ) : card === 'sticker' ? (
            <StickerCard
              onPick={(one) => {
                setHeld({ kind: 'sticker', token: tokenFor(one), picture: pictureUrl(one.small ?? one.picture) })
                setCard(null)
              }}
              onClose={() => setCard(null)}
              onMake={() => { setCard(null); setMaking(true) }}
            />
          ) : card === 'gif' ? (
            <GifCard
              onPick={(url) => { setHeld({ kind: 'gif', url }); setCard(null) }}
              onClose={() => setCard(null)}
            />
          ) : card === 'media' ? (
            <div className="max-h-72 overflow-y-auto p-2.5 kob-scroll">
              {mine_media.loading && <Skeleton className="h-24" />}
              {!mine_media.loading && !mine_media.data?.length && (
                <p className="p-3 text-center text-xs text-muted">
                  Nothing in your library yet! Take a picture in a World.
                </p>
              )}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {mine_media.data?.map((one) => (
                  <button
                    key={one.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { setHeld({ kind: 'library', one }); setCard(null) }}
                    className="overflow-hidden rounded-lg border-2 border-ink-line transition-colors hover:border-brand"
                  >
                    <img
                      src={wallMediaUrl({
                        media_kind: one.kind, media_path: one.path,
                        media_poster: one.poster_path,
                      } as WallPost) ?? ''}
                      alt={one.title ?? ''}
                      className="aspect-video w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : null
        }
        send={(
          <button
            type="submit"
            aria-label="Post"
            aria-disabled={!ready || busy}
            className={cn(
              'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors',
              ready && !busy
                ? 'bg-brand text-on-art hover:bg-brand-bright'
                : 'bg-ink-hover text-white/45',
            )}
          >
            <Glyph icon={faPaperPlane} className="text-note" />
          </button>
        )}
      >
        <label className="sr-only" htmlFor="wall-say">
          {mine ? 'Say something' : 'Write on their wall'}
        </label>
        <textarea
          id="wall-say"
          ref={field}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onFocus={() => setHere(true)}
          onBlur={() => setHere(false)}
          maxLength={1000}
          rows={2}
          placeholder={mine ? 'Say something...' : 'Write on their wall...'}
          className="min-h-[3rem] w-full resize-y bg-transparent py-1 text-sm placeholder:text-white/30 focus:outline-none"
        />
      </Pen>

      {/* Who you might mean, while you are typing a name. */}
      {!!offers.length && (
        <div className="mt-1 overflow-hidden kob-cut border-2 border-ink-line bg-ink-card">
          {offers.map((one) => (
            <button
              key={one.id}
              type="button"
              /* Mousedown with the default prevented: the box has to keep
                 the caret, or the name lands somewhere else. */
              onMouseDown={(e) => { e.preventDefault(); takeName(one.username) }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-ink-hover"
            >
              <Avatar
                src={avatarOf(one)}
                name={one.display_name ?? one.username}
                personId={one.id}
                size="xs"
              />
              <span className="min-w-0 flex-1 truncate font-bold">
                {one.display_name ?? one.username}
              </span>
              <span className="shrink-0 text-xs text-muted">@{one.username}</span>
            </button>
          ))}
        </div>
      )}

      {/* What is coming with it. One row, whatever kind it is, with the
          way to take it off again. */}
      {held && (
        <div className="mt-2 flex items-center gap-3 kob-cut border-2 border-ink-line bg-ink-card p-2">
          <img
            src={held.kind === 'library'
              ? (wallMediaUrl({
                  media_kind: held.one.kind,
                  media_path: held.one.path,
                  media_poster: held.one.poster_path,
                } as WallPost) ?? '')
              : held.kind === 'sticker' ? held.picture : held.url}
            alt=""
            className="h-14 w-24 shrink-0 rounded-lg object-contain"
          />
          <p className="min-w-0 flex-1 truncate text-xs text-muted">
            {held.kind === 'library'
              ? (held.one.world_name ? `From ${held.one.world_name}` : 'From your library')
              : held.kind === 'sticker' ? 'Sticker' : 'GIF'}
          </p>
          <button
            type="button"
            onClick={() => setHeld(null)}
            className="shrink-0 text-xs font-bold text-muted hover:text-white"
          >
            Take it off
          </button>
        </div>
      )}

      {!profile && null}

      {/* Making one, from the plus in the sticker card. The two lists the
          picker holds are forgotten afterwards so the new one is in the
          next card that opens. */}
      <MakeSticker
        open={making}
        onClose={() => setMaking(false)}
        onMade={() => { forgetOwnStickers(); setCard('sticker') }}
      />
    </form>
  )
}

/**
 * A mention, wrapped in a link to whoever it names.
 *
 * Here rather than inside `RichText`, which the Workspace mounts without
 * a router: a `<Link>` in there renders perfectly on the website and
 * takes the panel down over there.
 */
const toProfile = (username: string, pill: React.ReactNode) => (
  <Link to={profileLink({ username })} className="hover:underline">
    {pill}
  </Link>
)

/** One post, on a wall or in the feed. */
function PostCard({ post, feed, faces, people, canPin, canRemove, onChanged, onReacted, toast }: {
  post: WallPost
  feed?: boolean
  faces: ReactionCount[]
  /** The names on this page that are real accounts, for the pills. */
  people?: Set<string>
  canPin: boolean
  canRemove: boolean
  onChanged: () => void
  onReacted: () => void
  toast: (said: string, how?: 'success' | 'error' | 'info') => void
}) {
  const { profile } = useAuth()
  /* Pressing a sticker in a post or a reply opens the keep-it card. */
  const peek = useStickerPeek()
  const [open, setOpen] = useState(false)
  const [saying, setSaying] = useState('')
  const [busy, setBusy] = useState(false)
  /** Rewriting your own. Null means it is being read rather than changed. */
  const [fixing, setFixing] = useState<string | null>(null)
  const [reporting, setReporting] = useState(false)
  const replies = useAsync(async () => (open ? wallReplies(post.id) : []), [open, post.id])

  const picture = useMemo(() => wallMediaUrl(post), [post])

  const reply = async () => {
    if (!saying.trim()) return
    setBusy(true)
    try {
      await postToWall({ wall: post.wall_id, body: saying.trim(), replyTo: post.id })
      setSaying('')
      replies.reload()
      onChanged()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className={cn(
      'kob-cut-lg border-2 bg-ink-card p-3.5',
      post.pinned && !feed ? 'border-brand/50' : 'border-ink-line',
    )}>
      <div className="flex items-start gap-3">
        <Link to={profileLink({ username: post.author_username })} className="shrink-0">
          <Avatar
            src={avatarOf({ avatar_url: post.author_avatar_url })}
            name={post.author_display_name ?? post.author_username}
            personId={post.author_id}
            size="sm"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
            <Link
              to={profileLink({ username: post.author_username })}
              className="font-bold hover:underline"
            >
              {post.author_display_name ?? post.author_username}
            </Link>
            <NameMarks id={post.author_id} username={post.author_username} />
            {/* The feed says whose wall it landed on, which a profile
                already knows and does not repeat. */}
            {feed && post.wall_id !== post.author_id && (
              <span className="text-xs text-muted">
                on{' '}
                <Link
                  to={profileLink({ username: post.wall_username ?? '' })}
                  className="font-bold text-white/70 hover:underline"
                >
                  {post.wall_display_name ?? post.wall_username}
                </Link>
                {"'s wall"}
              </span>
            )}
            <span className="text-xs text-muted">{timeAgo(post.created_at)}</span>
            {post.pinned && !feed && <Badge tone="brand">Pinned</Badge>}
          </p>

          {fixing === null ? (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85">
              <RichText
                text={post.body}
                people={people}
                me={profile?.username}
                wrapMention={toProfile}
                onSticker={peek.onSticker}
              />
              {post.edited_at && (
                <span className="ml-1.5 text-tiny text-muted">(edited)</span>
              )}
            </p>
          ) : (
            <div className="mt-1 space-y-2">
              <textarea
                value={fixing}
                onChange={(e) => setFixing(e.target.value)}
                maxLength={1000}
                rows={3}
                className="w-full resize-y rounded-xl border-2 border-brand bg-ink/40 px-3 py-2 text-sm focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!fixing.trim() || busy}
                  onClick={() => void (async () => {
                    setBusy(true)
                    try {
                      await editWallPost(post.id, fixing.trim())
                      setFixing(null)
                      onChanged()
                    } catch (err) {
                      toast((err as Error).message, 'error')
                    } finally { setBusy(false) }
                  })()}
                  className="rounded-lg bg-brand px-3 py-1 text-xs font-extrabold text-on-art disabled:bg-ink-hover disabled:text-white/40"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setFixing(null)}
                  className="rounded-lg px-3 py-1 text-xs font-bold text-muted hover:text-white"
                >
                  Never mind
                </button>
              </div>
            </div>
          )}

          {picture && (
            <div className="mt-2.5 overflow-hidden kob-cut border-2 border-ink-line">
              {/* Always says which World it came from. Staw asked for that
                  by name, and a screenshot with no World on it is just a
                  picture of somewhere. */}
              {post.media_world && (
                <p className="flex items-center gap-1.5 border-b-2 border-ink-line bg-ink-raised px-2.5 py-1 text-tiny font-bold text-muted">
                  <Glyph icon={faEarthEurope} />
                  {post.media_world_tag ? (
                    <Link
                      to={worldLink({
                        content_id: post.media_world_tag,
                        slug: post.media_world_slug,
                        name: post.media_world,
                      })}
                      className="hover:text-white hover:underline"
                    >
                      {post.media_world}
                    </Link>
                  ) : post.media_world}
                </p>
              )}
              <img src={picture} alt="" className="w-full object-cover" />
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Reactions
              what={'wall_post' as 'post'}
              which={String(post.id)}
              counts={faces}
              onChanged={onReacted}
            />
            <button
              type="button"
              onClick={() => setOpen((on) => !on)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-muted transition-colors hover:bg-ink-hover hover:text-white"
            >
              <Glyph icon={faReply} />
              {post.replies || 'Reply'}
            </button>
          </div>

          {open && (
            <div className="mt-3 space-y-2 border-t-2 border-ink-line pt-3">
              {replies.loading && <Skeleton className="h-10" />}
              {replies.data?.map((one) => (
                <div key={one.id} className="flex items-start gap-2">
                  <Avatar
                    src={avatarOf({ avatar_url: one.author_avatar_url })}
                    name={one.author_display_name ?? one.author_username}
                    personId={one.author_id}
                    size="xs"
                  />
                  <p className="min-w-0 flex-1 text-sm">
                    <Link
                      to={profileLink({ username: one.author_username })}
                      className="font-bold hover:underline"
                    >
                      {one.author_display_name ?? one.author_username}
                    </Link>{' '}
                    <span className="text-xs text-muted">{timeAgo(one.created_at)}</span>
                    <span className="mt-0.5 block whitespace-pre-wrap break-words text-white/85">
                      <RichText
                        text={one.body}
                        people={people}
                        me={profile?.username}
                        wrapMention={toProfile}
                        onSticker={peek.onSticker}
                      />
                    </span>
                  </p>
                </div>
              ))}

              {profile && (
                <div className="flex items-center gap-2">
                  <input
                    value={saying}
                    onChange={(e) => setSaying(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void reply() } }}
                    maxLength={1000}
                    placeholder="Say something back..."
                    className="min-w-0 flex-1 rounded-xl border-2 border-ink-line bg-ink/40 px-3 py-1.5 text-sm placeholder:text-white/30 focus:border-brand focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!saying.trim() || busy}
                    onClick={() => void reply()}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand text-on-art disabled:bg-ink-hover disabled:text-white/40"
                  >
                    <Glyph icon={faPaperPlane} className="text-note" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {profile && (
          <Menu
            label="More"
            align="right"
            className="shrink-0"
            trigger={<MoreButton size="sm" />}
            items={[
              /* Your own words, yours to fix. Never the wall owner's: they
                 may take a post down, not rewrite it under your name. */
              ...(profile.id === post.author_id ? [{
                label: 'Edit it',
                icon: faPen,
                onSelect: () => setFixing(post.body),
              }] : []),
              ...(canPin ? [{
                label: post.pinned ? 'Unpin it' : 'Pin it to the top',
                icon: faThumbtack,
                onSelect: () => void (async () => {
                  try {
                    await pinWallPost(post.id, !post.pinned)
                    onChanged()
                  } catch (err) { toast((err as Error).message, 'error') }
                })(),
              }] : []),
              ...(canRemove ? [{
                label: 'Take it down',
                icon: faTrash,
                danger: true,
                onSelect: () => void (async () => {
                  try {
                    await removeWallPost(post.id)
                    toast('Gone.', 'success')
                    onChanged()
                  } catch (err) { toast((err as Error).message, 'error') }
                })(),
              }] : []),
              ...(profile.id !== post.author_id ? [{
                label: 'Report it',
                icon: faFlag,
                danger: true,
                onSelect: () => setReporting(true),
              }] : []),
            ]}
          />
        )}
      </div>

      {/* A wall post has no report target of its own, so a report about
          one is filed against whoever wrote it, carrying the post. */}
      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="profile"
        targetId={post.author_id}
        targetName={post.author_display_name ?? post.author_username}
        where={`Wall post #${post.id}: ${post.body.slice(0, 120)}`}
      />

      {peek.dialog}
    </article>
  )
}
