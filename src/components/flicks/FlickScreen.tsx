import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faFlag, faTrash, faPen, faMusic, faChevronLeft, faChevronRight,
  faPaperPlane, faComment, faEyeSlash,
} from '@fortawesome/free-solid-svg-icons'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { NameMarks } from '@/components/brand/Verified'
import type { KobIcon } from '@/components/brand/Icon'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Confirm } from '@/components/ui/Confirm'
import { Volume } from '@/components/ui/Volume'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { Reactions } from '@/components/social/Reactions'
import { FlickTalk } from '@/components/flicks/FlickTalk'
import { ShareFlick } from '@/components/flicks/ShareFlick'
import { EditFlick } from '@/components/flicks/EditFlick'
import { useAuth } from '@/hooks/useAuth'
import { startSound } from '@/lib/sound'
import { profileLink } from '@/lib/links'
import { flickTag, contentTag } from '@/lib/kinds'
import { cn } from '@/lib/cn'
import {
  assetUrl, dropFlick, flickItemPoster, flickItemUrl, hideFlick, takeDown,
  type Flick,
} from '@/lib/api'

/**
 * One flick, filling the column.
 *
 * The furniture is Staw's, in his order: "on the side we have, in order:
 * reactions, comments, share ... then ontop of the thing you have audio
 * and more button".
 *
 * **Nothing here stops anybody saving a picture**, and the comment is
 * here so nobody reads the code and thinks it does. `user-select`, a
 * blocked right click, `draggable={false}` and `nodownload` are a
 * deterrent: they stop the accidental drag and the idle right click, and
 * they do nothing at all against a screenshot or the network tab. The
 * files are in a public bucket because a feed cannot work any other way.
 * Staw asked for the deterrent and this is the deterrent.
 */
export function FlickScreen({ one, loud, onVolume, onGone, onChanged }: {
  one: Flick
  /** 0 to 1, for the whole column. One switch, not one per flick. */
  loud: number
  onVolume: (next: number) => void
  onGone: () => void
  onChanged: () => void
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [at, setAt] = useState(0)
  const [reporting, setReporting] = useState(false)
  const [asking, setAsking] = useState(false)
  const [takingDown, setTakingDown] = useState(false)
  const [talking, setTalking] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [editing, setEditing] = useState(false)
  const [talk, setTalk] = useState(one.talk)
  const sound = useRef<HTMLAudioElement | null>(null)
  /* What the volume is right now, for the load effect to read without
     being re-run by it. The first trap in `CLAUDE.md` is a value
     captured before the thing that decides it exists; this is the
     opposite and the same discipline - ask at the moment of use. */
  const loudNow = useRef(loud)
  loudNow.current = loud

  const item = one.items[Math.min(at, one.items.length - 1)]
  const several = one.items.length > 1
  const tag = flickTag(one.content_id)

  /*
   * The track under a set of pictures.
   *
   * Silent at zero rather than torn down, so dragging the slider back up
   * does not start it from the beginning. The address is signed at the
   * moment of use: the asset bucket is private and `uploads_read` lets
   * anybody read an approved public one, so it exists but has to be
   * asked for.
   */
  useEffect(() => {
    if (!one.audio_path) return
    let live = true
    let stop: (() => void) | null = null

    void assetUrl(one.audio_path).then((url) => {
      if (!live || !url) return
      const audio = new Audio(url)
      audio.loop = true
      audio.volume = loudNow.current
      sound.current = audio
      /* `startSound` waits for the first press when the browser refuses,
         which it always does before anybody has touched the page. See
         `@/lib/sound`. */
      if (loudNow.current > 0) stop = startSound(audio)
    })

    return () => {
      live = false
      stop?.()
      sound.current?.pause()
      sound.current = null
    }
    /* Not `loud`: the track is loaded once and its loudness is set
       below. Reloading it on every nudge of the slider would start it
       from the beginning each time. */
  }, [one.audio_path])

  useEffect(() => {
    const audio = sound.current
    if (!audio) return
    audio.volume = loud
    if (loud > 0 && audio.paused) startSound(audio)
    if (loud === 0) audio.pause()
  }, [loud])

  if (!item) return null

  const mine = one.mine
  const boss = profile?.is_superadmin === true

  return (
    <section className="flex h-full snap-start flex-col gap-2.5 py-3">
      <div className="relative flex min-h-0 flex-1">
        <div
          /* The deterrent. See the note at the top of this file. */
          onContextMenu={(e) => e.preventDefault()}
          /* `z-10` and a solid fill: the rail is drawn behind this and
             tucked under its edge, which only works if the picture is
             opaque and on top. Same arrangement as `Pen`'s lid, turned
             on its side. */
          /*
           * This is the card now, not a panel inside one. It carries
           * the border and the fill the outer frame used to, because
           * the tab has to come out past an edge and a frame around
           * the pair is the one thing that stops it reading that way.
           *
           * `z-10` and a solid fill: the tab is drawn behind and tucked
           * deep under this edge. Same arrangement as `Pen`'s lid,
           * turned on its side, and the same reason the overlap is
           * sixteen pixels and not two.
           */
          className="relative z-10 min-w-0 flex-1 select-none overflow-hidden rounded-2xl border-2 border-ink-line bg-ink [-webkit-touch-callout:none]"
        >
          {item.kind === 'clip' ? (
            <video
              src={flickItemUrl(item)}
              poster={flickItemPoster(item) ?? undefined}
              controls
              controlsList="nodownload noplaybackrate"
              disablePictureInPicture
              muted={loud === 0}
              playsInline
              preload="metadata"
              onContextMenu={(e) => e.preventDefault()}
              className="h-full w-full object-contain"
            />
          ) : (
            <img
              src={flickItemUrl(item)}
              alt={one.caption ?? 'A picture from a World'}
              loading="lazy"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              className="pointer-events-none h-full w-full select-none object-contain"
            />
          )}

          {several && (
            <>
              <Step side="left" icon={faChevronLeft} off={at === 0}
                onPress={() => setAt((n) => Math.max(0, n - 1))} />
              <Step side="right" icon={faChevronRight} off={at >= one.items.length - 1}
                onPress={() => setAt((n) => Math.min(one.items.length - 1, n + 1))} />
              <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
                {one.items.map((_, n) => (
                  <span key={n} aria-hidden="true" className={cn(
                    'h-1.5 w-1.5 rounded-full transition-colors',
                    n === at ? 'bg-white' : 'bg-white/30',
                  )} />
                ))}
              </div>
            </>
          )}

          {/*
            * One row across the top: the sound on the left, the More
            * button on the right, and the World's name after the sound.
            *
            * Staw, twice: "ontop of the thing you have audio and more
            * button", then "i asked for the sound button to be on the
            * left duh". The first time I read "put it on the left side
            * of it" as the slider going left of the speaker; he meant
            * the control going left on the flick. The speaker leads,
            * which is also what the marketplace player does - "the one
            * we use for audios in the creator marketplace".
            */}
          <div className="absolute inset-x-2 top-2 flex items-center gap-2">
            {!!one.audio_path && (
              <Volume level={loud} onLevel={onVolume} className="rounded-lg bg-ink/80 px-1.5" />
            )}

            {!!item.world_name && (
              <span className="min-w-0 truncate rounded-lg bg-ink/80 px-2 py-1 text-xs font-bold">
                {item.world_name}
              </span>
            )}

            <span className="ml-auto flex items-center gap-1.5">
            <Menu
              label="More"
              align="right"
              trigger={
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink/80 text-sm transition-colors hover:bg-ink">
                  <MoreButton variant="ghost" size="sm" />
                </span>
              }
              items={[
                ...(mine
                  ? [
                      { label: 'Edit it', icon: faPen, onSelect: () => setEditing(true) },
                      { label: 'Take it down', icon: faTrash, danger: true, onSelect: () => setAsking(true) },
                    ]
                  : [
                      {
                        label: 'Not interested',
                        icon: faEyeSlash,
                        onSelect: () => void (async () => {
                          try {
                            await hideFlick(one.id)
                            toast('Right you are. You will not see that one again.', 'success')
                            onGone()
                          } catch (err) { toast((err as Error).message, 'error') }
                        })(),
                      },
                      { label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) },
                    ]),
                /* Staw: "take down (if superadmin only)". A moderator can
                   still act on a report in the console; this is the
                   button on the thing itself. */
                ...(boss && !mine
                  ? [{ label: 'Take it down', icon: faTrash, danger: true, onSelect: () => setTakingDown(true) }]
                  : []),
              ]}
            />
            </span>
          </div>
        </div>

        {/*
          * The rail, as a tab off the side of the flick.
          *
          * Staw drew it: a panel coming out of the right edge, the same
          * idea as `Pen`'s lid turned ninety degrees. The rules that
          * took four goes to get right there apply here unchanged -
          * **drawn behind, tucked deep under the edge, square where it
          * meets and round where it does not.** Two pixels of overlap
          * leave a notch at the corner; sixteen cannot, which is what
          * the negative margin and the padding that gives it back are
          * for.
          *
          * `ink-line` is the lid's fill on `Pen` and it is the fill
          * here, so the two read as the same piece of furniture.
          */}
        <div className="relative z-0 -ml-5 mb-12 mt-auto flex w-[4.25rem] shrink-0 flex-col items-center gap-3 rounded-r-2xl bg-ink-line py-3 pl-5 pr-2.5">
          <Reactions
            what={'flick' as 'post'}
            which={one.id}
            counts={one.faces ?? []}
            onChanged={onChanged}
            className="flex-col"
          />

          {/* Staw's own marks, not Font Awesome's: "i want u to get new
              buttons cuz they look ugly the actual ones". `chatbubble`
              and `send` are already in the kit and already mean these
              two things everywhere else. */}
          <Rail
            icon={faComment}
            ours="chatbubble"
            label="Comments"
            count={talk}
            onPress={() => setTalking(true)}
          />

          <Rail
            icon={faPaperPlane}
            ours="send"
            label="Send it"
            onPress={() => setSharing(true)}
          />
        </div>
      </div>

      {!!one.caption && <p className="text-note font-bold leading-snug">{one.caption}</p>}

      {/* "by [username][badges]", always. Staw asked for it by name. */}
      <p className="flex min-w-0 items-center gap-1.5 text-note text-muted">
        <span className="shrink-0">by</span>
        <Link
          to={profileLink({ username: one.owner_username })}
          className="flex min-w-0 items-center gap-1.5 hover:text-white"
        >
          <PersonAvatar
            person={{
              id: one.owner_id,
              display_name: one.owner_display_name || one.owner_username,
              avatar_url: one.owner_avatar_url,
            }}
            size="xs"
          />
          <span className="truncate font-bold text-white">
            {one.owner_display_name || one.owner_username}
          </span>
        </Link>
        <NameMarks id={one.owner_id} username={one.owner_username} className="text-mini" />
        <span className="ml-auto shrink-0 font-mono text-xs text-white/30">{tag}</span>
      </p>

      {/* The track, pressable: Staw asked that it lead to the item's page
          in the Creator Hub, which is where the person who made it is
          credited and where you go to use it yourself. */}
      {!!one.audio_name && (
        <Link
          to={`/create/${contentTag('audio', one.audio_content_id)}`}
          className="flex min-w-0 items-center gap-1.5 truncate text-xs text-muted hover:text-white"
        >
          <Glyph icon={faMusic} className="shrink-0" />
          <span className="truncate">
            {one.audio_name}
            {!!one.audio_maker && ` · ${one.audio_maker}`}
          </span>
        </Link>
      )}

      <FlickTalk
        open={talking}
        onClose={() => setTalking(false)}
        flick={one.id}
        ownerId={one.owner_id}
        onCount={setTalk}
      />

      <ShareFlick
        open={sharing}
        onClose={() => setSharing(false)}
        tag={tag}
        caption={one.caption}
      />

      <EditFlick
        open={editing}
        onClose={() => setEditing(false)}
        one={one}
        onSaved={onChanged}
      />

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="flick"
        targetId={one.id}
        targetName={one.caption ?? tag}
      />

      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title="Take it out of Flicks?"
        lead="Your pictures stay in your Library. Only the post goes."
        confirmText="Take it down"
        tone="danger"
        onConfirm={async () => {
          try {
            await dropFlick(one.id)
            toast('Gone!', 'success')
            onGone()
          } catch (err) { toast((err as Error).message, 'error') }
        }}
      />

      <Confirm
        open={takingDown}
        onClose={() => setTakingDown(false)}
        title="Take this flick down?"
        lead="Whoever posted it is told, and it leaves the feed for everybody."
        confirmText="Take it down"
        tone="danger"
        onConfirm={async () => {
          try {
            await takeDown('flick', one.id, 'Taken down from the feed.')
            toast('Down it comes.', 'success')
            onGone()
          } catch (err) { toast((err as Error).message, 'error') }
        }}
      />
    </section>
  )
}

/**
 * One button on the rail: the mark, and a number under it where there is
 * one.
 *
 * No disc behind it. The tab it sits on is already the shape; a filled
 * circle on top of a filled panel is two surfaces where there is one
 * thing, which is what made the first version look like buttons dropped
 * onto a card rather than part of it.
 */
function Rail({ icon, ours, label, count, onPress }: {
  icon: typeof faComment
  /** One of Staw's, which `Glyph` prefers over the stand-in. */
  ours?: KobIcon
  label: string
  count?: number
  onPress: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      title={label}
      aria-label={label}
      className="flex w-full flex-col items-center gap-0.5 text-white/60 transition-colors hover:text-white"
    >
      <Glyph icon={icon} name={ours} className="text-lg" />
      {typeof count === 'number' && (
        <span className="text-[0.65rem] font-black tabular-nums">{count}</span>
      )}
    </button>
  )
}

function Step({ side, icon, off, onPress }: {
  side: 'left' | 'right'
  icon: typeof faChevronLeft
  off: boolean
  onPress: () => void
}) {
  if (off) return null
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={side === 'left' ? 'The one before' : 'The next one'}
      className={cn(
        'absolute top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-ink/70 text-sm transition-colors hover:bg-ink',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Glyph icon={icon} />
    </button>
  )
}
