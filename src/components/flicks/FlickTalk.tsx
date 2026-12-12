import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faPaperPlane, faTrash, faFlag, faXmark, faFaceSmile,
} from '@fortawesome/free-solid-svg-icons'
import { Icon } from '@/components/brand/Icon'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { NameMarks } from '@/components/brand/Verified'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Pen, PenTab } from '@/components/ui/Pen'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { RichText } from '@/components/chat/RichText'
import { EmojiCard } from '@/components/chat/EmojiCard'
import { GifCard } from '@/components/chat/GifCard'
import { StickerCard } from '@/components/chat/StickerCard'
import { useStickerPeek } from '@/components/stickers/StickerPeek'
import { useAuth } from '@/hooks/useAuth'
import { profileLink } from '@/lib/links'
import { timeAgo } from '@/lib/format'
import { gifsReady } from '@/lib/gifs'
import { stickersToOffer, tokenFor, useNamedPictures } from '@/lib/stickers'
import {
  commentOnFlick, flickTalk, removeFlickComment, type FlickComment,
} from '@/lib/api'

/**
 * What people said under a flick, opening out of the flick itself.
 *
 * Staw: "for the comment thing we could do something where the comments
 * open like that opens from the video". So it is not a dialog in the
 * middle of the screen any more - it slides up inside the card, over
 * the bottom of the picture, the way a sheet does on a phone. The flick
 * stays where it is and the talk arrives on top of it.
 *
 * One level of replies, like a wall post: a reply to a reply is a
 * thread, and a thread under a flick is a forum, which this platform
 * has.
 */
export function FlickTalk({ onClose, flick, ownerId, onCount }: {
  onClose: () => void
  flick: string
  ownerId: string
  onCount: (how_many: number) => void
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const peek = useStickerPeek()
  const [rows, setRows] = useState<FlickComment[] | null>(null)
  const [saying, setSaying] = useState('')
  const [busy, setBusy] = useState(false)
  const [here, setHere] = useState(false)
  const [card, setCard] = useState<'emoji' | 'sticker' | 'gif' | null>(null)
  const foot = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)

  /* The same rule every other box on the platform carries: no list, no
     button. An empty drawer behind a control is the fake functionality
     `docs/neoclassic.md` forbids. */
  const named = useNamedPictures()
  const stickers = useMemo(() => stickersToOffer(named), [named])
  const [gifs, setGifs] = useState(false)
  useEffect(() => {
    let live = true
    void gifsReady().then((yes) => { if (live) setGifs(yes) })
    return () => { live = false }
  }, [])

  const load = async () => {
    const all = await flickTalk(flick)
    setRows(all)
    onCount(all.length)
  }

  useEffect(() => { void load() }, [flick])

  const post = async (body: string) => {
    if (!body.trim() || busy) return
    setBusy(true)
    try {
      await commentOnFlick(flick, body)
      setSaying('')
      setCard(null)
      await load()
      foot.current?.scrollIntoView({ behavior: 'smooth' })
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  /** An emoji lands where the caret is, not on the end. */
  const addEmoji = (mark: string) => {
    const box = field.current
    if (!box) { setSaying((had) => had + mark); return }
    const from = box.selectionStart ?? saying.length
    const to = box.selectionEnd ?? from
    setSaying(saying.slice(0, from) + mark + saying.slice(to))
    requestAnimationFrame(() => {
      box.focus()
      box.setSelectionRange(from + mark.length, from + mark.length)
    })
  }

  return (
    <>
      {/*
        * Beside the flick, not over it.
        *
        * Staw drew it: "VIDEO | COMMENTS", the card off the flick's
        * right edge with the button tab under it. It was a popover
        * lifting out of the tab before that, which covered the very
        * thing people were commenting on.
        *
        * In the flow rather than absolutely placed, so the row it sits
        * in gets wider and recentres - the flick slides left and both
        * stay on screen - instead of the card hanging off the side of
        * a scroller that clips it.
        */}
      <div className="animate-pop-in flex h-[min(22rem,45vh)] w-[min(21rem,calc(100vw-30rem))] min-w-[14rem] shrink-0 flex-col overflow-hidden rounded-2xl border-2 border-ink-line bg-ink shadow-[0_18px_44px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-2 border-b border-ink-line px-3 py-2.5">
          <h2 className="min-w-0 flex-1 truncate text-note font-black">
            {rows ? `${rows.length} ${rows.length === 1 ? 'comment' : 'comments'}` : 'Comments'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the comments"
            className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-ink-hover hover:text-white"
          >
            <Glyph icon={faXmark} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 kob-scroll-none">
          {!rows && <p className="py-8 text-center text-note text-muted">Looking…</p>}

          {rows && !rows.length && (
            <p className="py-8 text-center text-note text-muted">
              Nothing yet! Say the first thing.
            </p>
          )}

          {rows?.map((one) => (
            <Line
              key={one.id}
              one={one}
              canRemove={one.mine || profile?.id === ownerId}
              onGone={load}
              onSticker={peek.onSticker}
            />
          ))}
          <div ref={foot} />
        </div>

        {profile ? (
          <form
            onSubmit={(e) => { e.preventDefault(); void post(saying) }}
            className="p-3 pt-0"
          >
            {/* The platform's writing box, with the platform's pickers.
                Staw: "for the comments we want gifs, emojis &
                stickers". */}
            <Pen
              lit={here}
              card={
                card === 'emoji' ? (
                  <EmojiCard onPick={addEmoji} onClose={() => setCard(null)} />
                ) : card === 'sticker' ? (
                  <StickerCard
                    /* A sticker is the whole comment, the way it is the
                       whole message in chat. */
                    onPick={(sticker) => { setCard(null); void post(tokenFor(sticker)) }}
                    onClose={() => setCard(null)}
                  />
                ) : card === 'gif' ? (
                  <GifCard
                    onPick={(url) => { setCard(null); void post(url) }}
                    onClose={() => setCard(null)}
                  />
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
                  <Glyph icon={faFaceSmile} className="text-base" />
                </PenTab>
              </>}
              send={
                <button
                  type="submit"
                  disabled={!saying.trim() || busy}
                  aria-label="Send"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-brand-bright transition-opacity disabled:opacity-30"
                >
                  <Glyph icon={faPaperPlane} name="send" />
                </button>
              }
            >
              <input
                ref={field}
                value={saying}
                onChange={(e) => setSaying(e.target.value.slice(0, 400))}
                onFocus={() => setHere(true)}
                onBlur={() => setHere(false)}
                placeholder="Say something nice!"
                aria-label="Say something"
                className="min-w-0 flex-1 bg-transparent text-note placeholder:text-muted focus:outline-none"
              />
            </Pen>
          </form>
        ) : (
          <p className="p-4 text-center text-note text-muted">Sign in to join in!</p>
        )}

      </div>

      {peek.dialog}
    </>
  )
}

/** One comment. */
function Line({ one, canRemove, onGone, onSticker }: {
  one: FlickComment
  canRemove: boolean
  onGone: () => void
  onSticker: (sticker: { name: string }) => void
}) {
  const toast = useToast()
  const [reporting, setReporting] = useState(false)

  return (
    <div className="flex gap-2.5">
      <Link to={profileLink({ username: one.author_username })} className="shrink-0">
        <PersonAvatar
          person={{
            id: one.author_id,
            display_name: one.author_display_name || one.author_username,
            avatar_url: one.author_avatar_url,
          }}
          size="sm"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs">
          <Link
            to={profileLink({ username: one.author_username })}
            className="truncate font-extrabold hover:text-link"
          >
            {one.author_display_name || one.author_username}
          </Link>
          <NameMarks id={one.author_id} username={one.author_username} className="text-mini" />
          <span className="shrink-0 text-muted">{timeAgo(one.created_at)}</span>
        </p>
        {/* Through `RichText`, so a sticker is a sticker and a GIF is a
            GIF rather than the characters somebody typed. */}
        <div className="break-words text-note leading-snug">
          <RichText text={one.body} onSticker={onSticker} />
        </div>
      </div>

      <Menu
        label="More"
        align="right"
        trigger={<MoreButton variant="ghost" size="sm" />}
        items={[
          ...(canRemove
            ? [{
                label: 'Take it down',
                icon: faTrash,
                danger: true,
                onSelect: () => void (async () => {
                  try {
                    await removeFlickComment(one.id)
                    onGone()
                  } catch (err) { toast((err as Error).message, 'error') }
                })(),
              }]
            : []),
          ...(one.mine
            ? []
            : [{ label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) }]),
        ]}
      />

      {/* A comment has no report target of its own, so a report about one
          is filed against whoever wrote it, carrying the words. */}
      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="profile"
        targetId={one.author_id}
        targetName={one.author_display_name ?? one.author_username}
        where={`Comment on a flick: ${one.body.slice(0, 120)}`}
      />
    </div>
  )
}
