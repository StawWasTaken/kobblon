import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faCamera, faCircleMinus, faEye, faEyeSlash, faGlobe, faLock, faPen, faTrash,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { NameMarks } from '@/components/brand/Verified'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Confirm } from '@/components/ui/Confirm'
import { Lightbox } from '@/components/forum/Lightbox'
import { useToast } from '@/components/ui/Toast'
import { formatCount, timeAgo } from '@/lib/format'
import { profileLink } from '@/lib/links'
import { overlayChip } from '@/lib/overlay'
import { cn } from '@/lib/cn'
import {
  captionScreenshot, publishScreenshot, removeScreenshot, sawScreenshot,
  screenshotOffWorld, screenshotUrl, type Screenshot,
} from '@/lib/api'

/**
 * A wall of pictures somebody took in a World.
 *
 * Staw asked for the grid plainly: the pictures and nothing else. No
 * avatar under each one, no byline on every tile, no title where there is
 * usually no title - a screenshot has no name and twelve cards each
 * carrying the same World's name is twelve copies of a fact the page has
 * already said. Whose it is belongs in the viewer, where there is one
 * picture to be about.
 *
 * Opening one is the forum's own `Lightbox`, which is the viewer this
 * platform already has: same arrows, same escape, same no-new-tab rule.
 * What is added under it is the line Staw drew - by whom, with their marks.
 *
 * It takes rows and draws them. `pictureOf` is the only thing that reaches
 * outside, and it has a default, so a window with no Supabase to ask can
 * hand its own.
 */
export function ScreenshotGallery({
  shots, mine, onWorld, onChanged, pictureOf, className,
}: {
  shots: Screenshot[]
  /** Yours: publish, caption, delete. */
  mine?: boolean
  /** You keep the World they came out of: take one off your page. */
  onWorld?: boolean
  onChanged?: () => void
  pictureOf?: (shot: Screenshot) => string
  className?: string
}) {
  const [at, setAt] = useState<number | null>(null)
  const address = pictureOf ?? ((one: Screenshot) => screenshotUrl(one.path))

  if (!shots.length) return null

  return (
    <>
      <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4', className)}>
        {shots.map((one, i) => (
          <button
            key={one.id}
            type="button"
            onClick={() => setAt(i)}
            aria-label={one.caption || `Picture ${i + 1}`}
            className="group relative block aspect-video w-full overflow-hidden rounded-xl border-2 border-b-4 border-ink-line bg-ink-raised transition-colors hover:border-brand/60"
          >
            <img
              src={address(one)}
              alt={one.caption ?? ''}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />

            {/*
              * Said only where it is worth saying. On a World's page every
              * picture there is published by definition, so the chip would
              * be the same word under all twelve.
              */}
            {mine && (
              <span className={cn(overlayChip, 'absolute left-1.5 top-1.5 flex items-center gap-1')}>
                <Glyph icon={one.is_public ? faGlobe : faLock} className="text-tiny" />
                {one.is_public ? 'Out there' : 'Yours'}
              </span>
            )}

            {/* The one state a thumbnail cannot otherwise explain: published,
                and still not on the World it came out of. */}
            {mine && one.is_public && one.off_world && (
              <span className={cn(overlayChip, 'absolute right-1.5 top-1.5 flex items-center gap-1')}>
                <Glyph icon={faCircleMinus} className="text-tiny" />
                Off that World
              </span>
            )}
          </button>
        ))}
      </div>

      <Lightbox
        paths={shots.map((one) => one.path)}
        at={at}
        onMove={setAt}
        onClose={() => setAt(null)}
        label="A picture taken in a World"
        urlOf={(path) => {
          const one = shots.find((row) => row.path === path)
          return one ? address(one) : path
        }}
        under={(i) => (
          <Underneath
            shot={shots[i]}
            mine={mine}
            onWorld={onWorld}
            onChanged={onChanged}
            onGone={() => setAt(null)}
          />
        )}
      />
    </>
  )
}

/**
 * The line under the picture: by whom, and what can be done about it.
 *
 * Staw: "with a by [username][badges] like usual". So the marks come from
 * `NameMarks`, which asks about the person rather than reading what a row
 * claims they wear - the same rule every other name on this platform
 * follows.
 */
function Underneath({ shot, mine, onWorld, onChanged, onGone }: {
  shot: Screenshot
  mine?: boolean
  onWorld?: boolean
  onChanged?: () => void
  onGone: () => void
}) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [naming, setNaming] = useState(false)
  const [words, setWords] = useState(shot.caption ?? '')
  const [binning, setBinning] = useState(false)

  /* Counted when it is actually looked at, not when the grid is drawn - a
     wall of twelve is not twelve views. */
  useEffect(() => {
    if (shot.is_public) void sawScreenshot(shot.id)
  }, [shot.id, shot.is_public])

  useEffect(() => { setWords(shot.caption ?? '') }, [shot.caption, shot.id])

  const run = async (what: () => Promise<void>, said: string) => {
    setBusy(true)
    try {
      await what()
      toast(said, 'success')
      onChanged?.()
    } catch (err) {
      toast((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      {shot.caption && (
        <p className="max-w-2xl text-center text-sm font-bold text-white/90">{shot.caption}</p>
      )}

      <p className="flex items-center gap-1.5 text-sm text-white/55">
        by
        <Link
          to={profileLink({ username: shot.owner_username })}
          className="flex items-center gap-1.5 font-bold text-white transition-colors hover:text-link"
        >
          {shot.owner_display_name ?? shot.owner_username}
          <NameMarks id={shot.owner_id} username={shot.owner_username} className="text-tiny" />
        </Link>
        {shot.is_public && (
          <span className="ml-1 flex items-center gap-1 text-xs text-white/35">
            <Glyph icon={faEye} className="text-tiny" />
            {formatCount(shot.view_count)}
          </span>
        )}
        <span className="text-xs text-white/35">· {timeAgo(shot.published_at ?? shot.created_at)}</span>
      </p>

      {(mine || onWorld) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {mine && (
            <>
              <Button
                size="sm"
                variant={shot.is_public ? 'subtle' : 'yes'}
                icon={shot.is_public ? faEyeSlash : faGlobe}
                disabled={busy}
                onClick={() => run(
                  () => publishScreenshot(shot.id, !shot.is_public),
                  shot.is_public ? 'Taken back. Only you can see it now.' : 'Published.',
                )}
              >
                {shot.is_public ? 'Take it back' : 'Publish it'}
              </Button>
              <Button
                size="sm" variant="subtle" icon={faPen} disabled={busy}
                onClick={() => setNaming(true)}
              >
                Caption
              </Button>
              <Button
                size="sm" variant="subtle" icon={faTrash} disabled={busy}
                onClick={() => setBinning(true)}
              >
                Delete
              </Button>
            </>
          )}

          {onWorld && (
            <Button
              size="sm" variant="subtle" icon={faCircleMinus} disabled={busy}
              onClick={() => run(
                () => screenshotOffWorld(shot.id, true),
                'Off your World page. It is still theirs.',
              )}
            >
              Not on my World
            </Button>
          )}
        </div>
      )}

      {/* The one thing the owner of this picture has to be told, because
          nothing else would explain why it is missing from a World it is
          plainly published to. */}
      {mine && shot.off_world && (
        <p className="max-w-md text-center text-xs leading-relaxed text-white/40">
          The owner of that World took this off their page. It is still yours
          and still published everywhere else.
        </p>
      )}

      <Dialog
        open={naming}
        onClose={() => setNaming(false)}
        title="Say something about it"
        description="A line under the picture. Leave it empty for none."
        footer={
          <>
            <Button variant="ghost" onClick={() => setNaming(false)}>Never mind</Button>
            <Button
              disabled={busy}
              onClick={async () => {
                await run(() => captionScreenshot(shot.id, words), 'Said.')
                setNaming(false)
              }}
            >
              Save it
            </Button>
          </>
        }
      >
        <Input
          label="Caption"
          value={words}
          maxLength={160}
          placeholder="The jump that worked"
          onChange={(e) => setWords(e.target.value)}
        />
      </Dialog>

      <Confirm
        open={binning}
        onClose={() => setBinning(false)}
        title="Delete this picture?"
        lead="It goes from your Library and from any World page it is on."
        confirmText="Delete it"
        onConfirm={async () => {
          await run(() => removeScreenshot(shot.id), 'Gone.')
          setBinning(false)
          onGone()
        }}
      />
    </div>
  )
}

/**
 * The gallery with its own empty state, for a place that has a tab for
 * pictures whether or not there are any.
 *
 * Staw: "it appears even if theres none". A tab that vanishes when it is
 * empty is a tab somebody looks for and decides is broken.
 */
export function ScreenshotWall({
  shots, loading, mine, onWorld, onChanged, pictureOf, empty,
}: {
  shots: Screenshot[]
  loading?: boolean
  mine?: boolean
  onWorld?: boolean
  onChanged?: () => void
  pictureOf?: (shot: Screenshot) => string
  empty: { title: string; body: string }
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-video animate-pulse rounded-xl bg-ink-raised" />
        ))}
      </div>
    )
  }

  if (!shots.length) {
    return (
      <div className="grid place-items-center rounded-2xl border-2 border-dashed border-ink-line px-6 py-12 text-center">
        <Glyph icon={faCamera} className="text-2xl text-white/15" />
        <p className="mt-3 font-display text-base font-extrabold">{empty.title}</p>
        <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{empty.body}</p>
      </div>
    )
  }

  return (
    <ScreenshotGallery
      shots={shots}
      mine={mine}
      onWorld={onWorld}
      onChanged={onChanged}
      pictureOf={pictureOf}
    />
  )
}
