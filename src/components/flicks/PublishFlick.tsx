import { useEffect, useMemo, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import {
  faMusic, faXmark, faFilm, faImages, faCheck,
} from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { TrackCard } from '@/components/flicks/TrackCard'
import {
  myMedia, mediaPoster, publishFlick, type Media, type FlickTrack,
} from '@/lib/api'
import { cn } from '@/lib/cn'

/**
 * Putting something from your Library into the feed.
 *
 * Staw: "people could also choose to publish their screenshots & clips
 * (taken on kobblon, through library) to kobblon to that sort of feed
 * thing", and "for screenshots (u can put multiple ones) u can choose an
 * audio from the creator marketplace".
 *
 * The two tabs are the two shapes a flick comes in, and they are tabs
 * rather than one mixed grid because the rules differ: a clip is one and
 * brings its own sound, pictures are up to ten and may take a track. A
 * single grid would have to explain that after somebody had already
 * picked wrong.
 *
 * Nothing is copied. The flick points at the Library rows, so this is
 * publishing rather than uploading - which is why there is no progress
 * bar and why taking it down later puts the pictures back to private.
 */
export function PublishFlick({ open, onClose, onPublished, start }: {
  open: boolean
  onClose: () => void
  onPublished: (id: string) => void
  /** Opened from a particular thing in the Library, already chosen. */
  start?: Media | null
}) {
  const toast = useToast()
  const [sort, setSort] = useState<'shots' | 'clip'>('shots')
  const [picked, setPicked] = useState<string[]>([])
  const [caption, setCaption] = useState('')
  const [track, setTrack] = useState<FlickTrack | null>(null)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [mine, setMine] = useState<Media[] | null>(null)

  useEffect(() => {
    if (!open) return
    let live = true
    void myMedia(96).then((all) => { if (live) setMine(all) })
    return () => { live = false }
  }, [open])

  /* Back to empty when it shuts, or the next one opens holding the last
     one's pictures. */
  useEffect(() => {
    if (open) {
      setSort(start?.kind === 'clip' ? 'clip' : 'shots')
      setPicked(start ? [start.id] : [])
      setCaption('')
      setTrack(null)
      return
    }
    setPicked([]); setCaption(''); setTrack(null); setBusy(false)
  }, [open, start?.id, start?.kind])

  const offered = useMemo(
    () => (mine ?? []).filter((one) => (sort === 'clip' ? one.kind === 'clip' : one.kind === 'shot')),
    [mine, sort],
  )

  const take = (one: Media) => {
    if (sort === 'clip') { setPicked([one.id]); return }
    setPicked((had) => (
      had.includes(one.id)
        ? had.filter((id) => id !== one.id)
        : had.length >= 10 ? had : [...had, one.id]
    ))
  }

  const ready = picked.length > 0

  const send = async () => {
    if (!ready || busy) return
    setBusy(true)
    try {
      const id = await publishFlick({
        caption,
        audioId: sort === 'shots' ? track?.id ?? null : null,
        clipId: sort === 'clip' ? picked[0] : null,
        shotIds: sort === 'shots' ? picked : undefined,
      })
      toast('Up it goes! Have a look at the feed.', 'success')
      onPublished(id)
      onClose()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog
        open={open && !picking}
        onClose={onClose}
        title="Put it in Flicks"
        description="Pictures and clips you took in a World, for everybody to scroll."
        size="lg"
        footer={(
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Not now</Button>
            <Button onClick={send} disabled={!ready || busy}>
              {busy ? 'Posting…' : 'Post it'}
            </Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <Tabs
            label="What to post"
            options={[
              { value: 'shots', label: 'Pictures', icon: faImages },
              { value: 'clip', label: 'A clip', icon: faFilm },
            ]}
            value={sort}
            onChange={(next) => { setSort(next); setPicked([]) }}
          />

          <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2 overflow-y-auto kob-scroll">
            {!mine && <p className="col-span-full py-8 text-center text-note text-muted">Looking…</p>}

            {mine && !offered.length && (
              <p className="col-span-full py-8 text-center text-note text-muted">
                {sort === 'clip'
                  ? 'No clips yet! Record one in a World.'
                  : 'No pictures yet! Take one in a World.'}
              </p>
            )}

            {offered.map((one) => {
              const at = picked.indexOf(one.id)
              const face = mediaPoster(one)
              return (
                <button
                  key={one.id}
                  type="button"
                  onClick={() => take(one)}
                  title={one.title || one.world_name || 'From your Library'}
                  className={cn(
                    'relative grid aspect-square place-items-center overflow-hidden rounded-lg border-2 bg-ink/40 transition-colors',
                    at >= 0 ? 'border-brand' : 'border-ink-line hover:border-brand/50',
                  )}
                >
                  {face
                    ? <img src={face} alt="" loading="lazy" className="h-full w-full object-cover" />
                    : <Glyph icon={faFilm} className="text-base text-muted" />}

                  {/* The number, because the order they are picked in is
                      the order they are shown in. A tick would say they
                      are in and say nothing about where. */}
                  {at >= 0 && (
                    <span className="absolute right-1 top-1 grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-brand px-1 text-[0.65rem] font-black text-onbrand">
                      {sort === 'clip' ? <Glyph icon={faCheck} /> : at + 1}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <Input
            label="Say something (if you like)"
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 200))}
            placeholder="Took me four hours"
          />

          {/* Only on a set of pictures: a clip brings its own sound, and
              the server refuses the other combination anyway. */}
          {sort === 'shots' && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-ink-line p-2.5">
              <Glyph icon={faMusic} className="text-sm text-muted" />
              <div className="min-w-0 flex-1">
                {track ? (
                  <>
                    <p className="truncate text-note font-bold">{track.name}</p>
                    <p className="truncate text-xs text-muted">
                      {track.maker_display_name || track.maker_username}
                    </p>
                  </>
                ) : (
                  <p className="text-note text-muted">No track. Want one?</p>
                )}
              </div>
              {track && (
                <button
                  type="button"
                  onClick={() => setTrack(null)}
                  aria-label="Take the track off"
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-ink-hover hover:text-white"
                >
                  <Glyph icon={faXmark} />
                </button>
              )}
              <Button size="sm" variant="subtle" onClick={() => setPicking(true)}>
                {track ? 'Change' : 'Add audio'}
              </Button>
            </div>
          )}

          {sort === 'shots' && picked.length >= 10 && (
            <p className="text-xs text-muted">Ten is the most in one flick!</p>
          )}
        </div>
      </Dialog>

      <TrackCard
        open={picking}
        onClose={() => setPicking(false)}
        chosen={track}
        onChoose={setTrack}
      />
    </>
  )
}
