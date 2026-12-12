import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faFlag, faTrash, faPen, faMusic, faChevronLeft, faChevronRight,
  faVolumeHigh, faVolumeLow, faVolumeXmark, faShareNodes, faComment,
  faEyeSlash,
} from '@fortawesome/free-solid-svg-icons'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { NameMarks } from '@/components/brand/Verified'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Confirm } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { Reactions } from '@/components/social/Reactions'
import { FlickTalk } from '@/components/flicks/FlickTalk'
import { ShareFlick } from '@/components/flicks/ShareFlick'
import { EditFlick } from '@/components/flicks/EditFlick'
import { useAuth } from '@/hooks/useAuth'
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
    void assetUrl(one.audio_path).then((url) => {
      if (!live || !url) return
      const audio = new Audio(url)
      audio.loop = true
      audio.volume = loud
      sound.current = audio
      if (loud > 0) void audio.play().catch(() => {})
    })
    return () => {
      live = false
      sound.current?.pause()
      sound.current = null
    }
  }, [one.audio_path])

  useEffect(() => {
    const audio = sound.current
    if (!audio) return
    audio.volume = loud
    if (loud > 0 && audio.paused) void audio.play().catch(() => {})
    if (loud === 0) audio.pause()
  }, [loud])

  if (!item) return null

  const mine = one.mine
  const boss = profile?.is_superadmin === true

  return (
    <section className="flex h-full snap-start flex-col gap-2.5 p-4">
      <div className="relative flex min-h-0 flex-1 gap-2">
        <div
          /* The deterrent. See the note at the top of this file. */
          onContextMenu={(e) => e.preventDefault()}
          className="relative min-w-0 flex-1 select-none overflow-hidden rounded-xl bg-ink [-webkit-touch-callout:none]"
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

          {!!item.world_name && (
            <span className="absolute left-2 top-2 rounded-lg bg-ink/80 px-2 py-1 text-xs font-bold">
              {item.world_name}
            </span>
          )}

          {/* Audio and More sit over the picture, top right, which is
              where Staw put them: "ontop of the thing you have audio and
              more button". */}
          <div className="absolute right-2 top-2 flex items-center gap-1.5">
            {!!one.audio_path && (
              <Volume loud={loud} onVolume={onVolume} />
            )}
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
          </div>
        </div>

        {/* The rail. Staw's order: reactions, comments, share. */}
        <div className="flex w-12 shrink-0 flex-col items-center justify-end gap-3 pb-2">
          <Reactions
            what={'flick' as 'post'}
            which={one.id}
            counts={one.faces ?? []}
            onChanged={onChanged}
            className="flex-col"
          />

          <Rail
            icon={faComment}
            label="Comments"
            count={talk}
            onPress={() => setTalking(true)}
          />

          <Rail
            icon={faShareNodes}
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

/** One button on the rail: a mark, and a number under it where there is one. */
function Rail({ icon, label, count, onPress }: {
  icon: typeof faComment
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
      className="flex w-full flex-col items-center gap-1 text-muted transition-colors hover:text-white"
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-card text-base">
        <Glyph icon={icon} />
      </span>
      {typeof count === 'number' && (
        <span className="text-[0.65rem] font-black tabular-nums">{count}</span>
      )}
    </button>
  )
}

/**
 * The sound, as a slider that appears when you reach for it.
 *
 * Staw: "audio can just lower ur audio & mute it". A mute button alone
 * would be half of that, and a slider always open is a slider in the way
 * of the picture, so the mark is the button and the slider slides out
 * beside it.
 */
function Volume({ loud, onVolume }: { loud: number; onVolume: (next: number) => void }) {
  const [open, setOpen] = useState(false)

  return (
    <div
      className="flex items-center gap-1.5 rounded-lg bg-ink/80 px-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {open && (
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(loud * 100)}
          onChange={(e) => onVolume(Number(e.target.value) / 100)}
          aria-label="How loud"
          className="h-1 w-20 cursor-pointer accent-brand"
        />
      )}
      <button
        type="button"
        onClick={() => onVolume(loud > 0 ? 0 : 0.7)}
        aria-label={loud > 0 ? 'Mute' : 'Sound on'}
        title={loud > 0 ? 'Mute' : 'Sound on'}
        className="grid h-8 w-8 place-items-center text-sm"
      >
        <Glyph icon={loud === 0 ? faVolumeXmark : loud < 0.5 ? faVolumeLow : faVolumeHigh} />
      </button>
    </div>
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
