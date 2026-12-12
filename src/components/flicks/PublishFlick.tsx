import { useEffect, useMemo, useRef, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import {
  faMusic, faXmark, faFilm, faImages, faCheck, faUpload,
} from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { TrackCard } from '@/components/flicks/TrackCard'
import {
  amKobblon, kobblonUpload, myMedia, mediaPoster, publishFlick,
  type Media, type FlickTrack,
} from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/cn'

/**
 * How long a video is, read off the file.
 *
 * The row carries the length and something has to tell it. Guessing
 * would put a number on screen that is not the clip's, which is worse
 * than zero - and zero is what comes back when the browser will not
 * read it, because "we do not know" is a thing the column can say.
 */
function lengthOf(file: File): Promise<number> {
  return new Promise((done) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    const finish = (seconds: number) => {
      URL.revokeObjectURL(url)
      done(Number.isFinite(seconds) ? Math.round(seconds) : 0)
    }
    video.onloadedmetadata = () => finish(video.duration)
    video.onerror = () => finish(0)
    video.src = url
  })
}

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
  const { profile } = useAuth()
  const [sort, setSort] = useState<'shots' | 'clip'>('shots')
  const [picked, setPicked] = useState<string[]>([])
  const [caption, setCaption] = useState('')
  const [track, setTrack] = useState<FlickTrack | null>(null)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [mine, setMine] = useState<Media[] | null>(null)
  /*
   * Kobblon's own account may upload a picture or a video straight in.
   * Staw: "only kobblon (the account 'kobblon') can actually upload
   * images & videos alongside being able to take clips & screenshots
   * from its gallery".
   *
   * Asked of the database rather than compared here, and the answer only
   * decides whether the button is drawn. The refusal is the server's -
   * `kobblon_upload` says no to everybody else by name, whoever calls
   * it. Staw's standing rule: a client-side permission check is a
   * courtesy to the person, never the thing that stops anybody.
   */
  const [official, setOfficial] = useState(false)
  const [sending, setSending] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    let live = true
    void myMedia(96).then((all) => { if (live) setMine(all) })
    void amKobblon().then((yes) => { if (live) setOfficial(yes) })
    return () => { live = false }
  }, [open])

  /** A file Kobblon chose, up and into the Library, then picked. */
  const upload = async (chosen: File) => {
    if (!profile || sending) return
    setSending(true)
    try {
      const video = chosen.type.startsWith('video/')
      /* A video's length, read off the file rather than guessed, so the
         row says what it actually is. */
      const seconds = video ? await lengthOf(chosen) : 0
      await kobblonUpload(profile.id, { file: chosen, seconds })

      /* Back from the Library so the new one is in the grid, then
         picked: uploading it and then having to find it is two steps
         for one intention. */
      const all = await myMedia(96)
      setMine(all)
      /* `my_media` is newest first, so the one that just landed is the
         first of its kind. Picked straight away: uploading a thing and
         then having to go and find it is two steps for one intention. */
      const landed = all.find((one) => (video ? one.kind === 'clip' : one.kind === 'shot'))
      if (landed) {
        setSort(video ? 'clip' : 'shots')
        setPicked((had) => (
          video ? [landed.id]
            : had.includes(landed.id) ? had
              : had.length >= 10 ? had : [...had, landed.id]
        ))
      }
      toast('Up it goes!', 'success')
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setSending(false)
    }
  }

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

          {/* Kobblon's own, and only Kobblon's. Everybody else posts
              what the Launcher took, which is what the feed is. */}
          {official && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-dashed border-ink-line p-2.5">
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0]
                  e.target.value = ''
                  if (chosen) void upload(chosen)
                }}
              />
              <Glyph icon={faUpload} className="text-sm text-muted" />
              <p className="min-w-0 flex-1 text-note text-muted">
                Kobblon can upload a picture or a video.
              </p>
              <Button
                size="sm"
                variant="subtle"
                disabled={sending}
                onClick={() => file.current?.click()}
              >
                {sending ? 'Uploading…' : 'Upload'}
              </Button>
            </div>
          )}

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
