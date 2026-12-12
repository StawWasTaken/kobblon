import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { faThumbtack, faTrash, faPaperPlane } from '@fortawesome/free-solid-svg-icons'
import { Card } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { Reactions } from '@/components/social/Reactions'
import { RichText } from '@/components/chat/RichText'
import { StickerCard, forgetOwnStickers } from '@/components/chat/StickerCard'
import { MakeSticker } from '@/components/stickers/MakeSticker'
import { useStickerPeek } from '@/components/stickers/StickerPeek'
import { GifCard } from '@/components/chat/GifCard'
import { gifsReady } from '@/lib/gifs'
import { EmojiCard } from '@/components/chat/EmojiCard'
import { Pen, PenTab } from '@/components/ui/Pen'
import { Icon } from '@/components/brand/Icon'
import { Glyph } from '@/components/brand/Glyph'
import { cn } from '@/lib/cn'
import { pictureUrl, stickersToOffer, tokenFor, useNamedPictures } from '@/lib/stickers'
import { reactionsOnMany, type ReactionCount } from '@/lib/api'
import {
  listCommunityPosts, peopleNamed, postToCommunity, removeCommunityPost, setPostPinned,
} from '@/lib/api'
import type { CommunityOverview, CommunityPost } from '@/types/db'
import { avatarOf } from '@/lib/avatars'
import { profileLink } from '@/lib/links'
import { NameMarks } from '@/components/brand/Verified'

/** The author, in the shape the avatar and link helpers expect. */
const authorOf = (post: CommunityPost) => ({
  username: post.author_username,
  display_name: post.author_display_name,
  avatar_url: post.author_avatar_url,
  is_guest: post.author_is_guest,
  content_id: post.author_content_id,
})

/** A wall post carries who said it, their rank, and when. */
function stamp(at: string) {
  const when = new Date(at)
  return `${when.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} | ${when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
}

export function CommunityWall({
  communityId, rights, bare,
}: {
  communityId: string
  rights: CommunityOverview | null
  /** Inside a tab that already says "Wall", so it does not say it twice. */
  bare?: boolean
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [body, setBody] = useState('')
  const [pending, setPending] = useState(false)
  /** Whether the sticker card is open under the box. */
  /** Which card is open under the box, if either. */
  const [card, setCard] = useState<'sticker' | 'gif' | 'emoji' | null>(null)
  /* Making one, from the plus in the sticker card. */
  const [making, setMaking] = useState(false)
  /* Pressing a sticker in a post opens the keep-it card. */
  const peek = useStickerPeek()
  const [here, setHere] = useState(false)
  /** A sticker or a GIF waiting to go with the words. */
  const [held, setHeld] = useState<{ token: string; picture: string } | null>(null)
  /* No key, no button: the same rule the chat composer carries. */
  const [gifs, setGifs] = useState(false)
  useEffect(() => {
    let live = true
    void gifsReady().then((yes) => { if (live) setGifs(yes) })
    return () => { live = false }
  }, [])
  const field = useRef<HTMLTextAreaElement>(null)

  const named = useNamedPictures()
  const stickers = stickersToOffer(named)

  const posts = useAsync(() => listCommunityPosts(communityId), [communityId])

  /*
   * Every post's faces in one call rather than one call per post. A wall
   * of twenty asking separately is twenty round trips before anybody can
   * read the first one.
   */
  const ids = (posts.data ?? []).map((one) => String(one.id)).join(',')
  const reactions = useAsync(
    async () => (ids ? reactionsOnMany('post', ids.split(',')) : {} as Record<string, ReactionCount[]>),
    [ids],
  )
  const faces = reactions.data ?? {}
  const reloadFaces = reactions.reload


  const pin = async (post: CommunityPost) => {
    try {
      await setPostPinned(post.id, !post.is_pinned)
      toast(post.is_pinned ? 'Unpinned.' : 'Pinned to the top.', 'success')
      posts.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    }
  }

  /** Words, or something attached, or both. */
  const ready = !!body.trim() || !!held

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile || !ready) return
    setPending(true)
    try {
      /* The sticker or GIF goes on its own line under the words, which
         is what `RichText` draws as a picture. */
      const words = [body.trim(), held?.token].filter(Boolean).join('\n')
      await postToCommunity({ communityId, authorId: profile.id, body: words, isAnnouncement: false })
      setBody(''); setHeld(null); setCard(null)
      posts.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not post.', 'error')
    } finally {
      setPending(false)
    }
  }

  /*
   * An emoji lands where the caret is, not at the end. Appending it is
   * the version that looks right in a demo and wrong the first time
   * somebody goes back to fix a word.
   */
  /* Every `@name` on the wall, asked about in one call, so a real
     account comes out as a pill and a typo stays words. */
  const mentioned = useAsync(
    async () => {
      const rows = posts.data ?? []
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

  const remove = async (id: number) => {
    try {
      await removeCommunityPost(id)
      posts.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not delete.', 'error')
    }
  }

  return (
    <section>
      {!bare && <h2 className="mb-3 font-display text-xl font-extrabold">Wall</h2>}

      {rights?.can_post_wall && (
        /*
          * The same `Pen` the chat window uses. Staw: "next you gotta fix
          * the textboxes for the posts (like we did for this)". A wall
          * post and a chat message are the same gesture, and before this
          * they were a bordered textarea with a column of buttons beside
          * it on one page and a composer on the other.
          */
        <form onSubmit={send}>
          <Pen
            lit={here}
            card={
              card === 'sticker' ? (
                <StickerCard
                  /* Attached, not sent: the send button is still the
                     thing that posts. */
                  onPick={(one) => {
                    setHeld({ token: tokenFor(one), picture: pictureUrl(one.small ?? one.picture) })
                    setCard(null)
                  }}
                  onClose={() => setCard(null)}
                  onMake={() => { setCard(null); setMaking(true) }}
                />
              ) : card === 'gif' ? (
                <GifCard
                  /* The whole post, like a sticker: `gifIn` is the rule
                     both sides already carry. */
                  onPick={(url) => { setHeld({ token: url, picture: url }); setCard(null) }}
                  onClose={() => setCard(null)}
                />
              ) : card === 'emoji' ? (
                <EmojiCard onPick={addEmoji} onClose={() => setCard(null)} />
              ) : null
            }
            tools={<>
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
            send={(
              <button
                type="submit"
                aria-label="Post"
                aria-disabled={!ready || pending}
                className={cn(
                  'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors',
                  ready && !pending
                    ? 'bg-brand text-on-art hover:bg-brand-bright'
                    : 'bg-ink-hover text-white/45',
                )}
              >
                <Glyph icon={faPaperPlane} className="text-note" />
              </button>
            )}
          >
            <label className="sr-only" htmlFor="wall-post">Say something</label>
            <textarea
              id="wall-post"
              ref={field}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onFocus={() => setHere(true)}
              onBlur={() => setHere(false)}
              maxLength={1000}
              rows={2}
              placeholder="Say something..."
              /* The drag handle stays. Staw: "i want the resize lid
                 back" - a wall post can run long and a box somebody can
                 pull open is the cheapest way to let it. */
              className="min-h-[3rem] w-full resize-y bg-transparent py-1 text-sm placeholder:text-white/30 focus:outline-none"
            />
          </Pen>

          {held && (
            <div className="mt-2 flex items-center gap-3 kob-cut border-2 border-ink-line bg-ink-card p-2">
              <img src={held.picture} alt="" className="h-14 w-24 shrink-0 rounded-lg object-contain" />
              <p className="min-w-0 flex-1 truncate text-xs text-muted">Going with your post</p>
              <button
                type="button"
                onClick={() => setHeld(null)}
                className="shrink-0 text-xs font-bold text-muted hover:text-white"
              >
                Take it off
              </button>
            </div>
          )}
        </form>
      )}

      {/* Making one, from the plus in the sticker card. */}
      <MakeSticker
        open={making}
        onClose={() => setMaking(false)}
        onMade={() => { forgetOwnStickers(); setCard('sticker') }}
      />

      {peek.dialog}

      {posts.loading && (
        <Card className="mt-3 space-y-3 p-4">
          {[0, 1].map((i) => <Skeleton key={i} className="h-16" />)}
        </Card>
      )}

      {!posts.loading && !posts.data?.length && (
        <p className="mt-3 text-sm text-muted">Nobody has posted on the wall yet.</p>
      )}

      <div className="mt-3 space-y-3">
        {posts.data?.map((post) => (
          <Card key={post.id} className="p-4">
            <div className="flex items-start gap-3">
              <Link to={profileLink(authorOf(post))} className="shrink-0">
                <Avatar
                  src={avatarOf(authorOf(post))}
                  personId={post.author_id}
                  name={post.author_display_name}
                  size="lg"
                  className="rounded-xl"
                />
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {post.is_pinned && (
                    <Badge tone="brand" icon={faThumbtack}>Pinned</Badge>
                  )}
                  <Link
                    to={profileLink(authorOf(post))}
                    className="inline-flex items-center gap-1.5 font-bold hover:underline"
                  >
                    {post.author_display_name}
                    <NameMarks
                      id={post.author_id}
                      person={{ is_verified: post.author_is_verified }}
                      className="text-xs"
                    />
                  </Link>
                  {post.author_rank && (
                    <Badge tone="neutral">{post.author_rank}</Badge>
                  )}
                </div>

                {/*
                  * Drawn rather than printed, so a sticker means the same
                  * thing on a wall as it does in the friends chat. Their
                  * round 57 asked for exactly this: one function renders
                  * the token in both places, or the same post reads two
                  * ways depending on where somebody opened it.
                  *
                  * `RichText` builds elements out of runs and never markup
                  * out of what somebody typed, which is the reason it is
                  * safe to point at a wall - a wall is the most public
                  * text on this site.
                  */}
                <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-white/85">
                  <RichText
                    onSticker={peek.onSticker}
                    text={post.body}
                    people={mentioned.data ?? undefined}
                    me={profile?.username}
                    wrapMention={(username, pill) => (
                      <Link to={profileLink({ username })} className="hover:underline">
                        {pill}
                      </Link>
                    )}
                  />
                </p>

                {/*
                  * Faces, not a thumb.
                  *
                  * Staw: "Reactions are for announcements & posts, instead
                  * of simple likes/dislikes". A like on something somebody
                  * wrote is a thumb where a face would say what you
                  * actually felt - and a wall of posts with one number
                  * each tells you which was popular and nothing about why.
                  */}
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <Reactions
                    what="post"
                    which={String(post.id)}
                    counts={faces[String(post.id)] ?? []}
                    canReact={!!profile && !profile.is_guest}
                    whyNot={profile ? undefined : 'Sign in to react.'}
                    onChanged={reloadFaces}
                  />

                  <p className="text-xs text-muted">
                    {stamp(post.created_at)}
                    {post.edited_at && ' · edited'}
                  </p>
                </div>
              </div>

              {post.i_can_remove && (
                <Menu
                  label="Post options"
                  trigger={
                    <MoreButton variant="ghost" size="sm" />
                  }
                  items={[
                    ...(post.i_can_pin
                      ? [{
                          label: post.is_pinned ? 'Unpin from the top' : 'Pin to the top',
                          icon: faThumbtack,
                          onSelect: () => pin(post),
                        }]
                      : []),
                    { label: 'Delete post', icon: faTrash, onSelect: () => remove(post.id), danger: true },
                  ]}
                />
              )}
            </div>
          </Card>
        ))}
      </div>
    </section>
  )
}
