import { useEffect, useRef, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import {
  faMagnifyingGlass, faPlay, faPause, faMusic, faCheck,
} from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { assetUrl, flickTracks, type FlickTrack } from '@/lib/api'
import { contentTag } from '@/lib/kinds'
import { cn } from '@/lib/cn'

/**
 * Choosing a track to put under a set of pictures.
 *
 * Staw: "u click add audio then a card opens up with all the audio
 * available from the creator marketplace but its as if u were just
 * choosing an audio in an audio library". So: a search box, a list, and
 * a play button on every row. Not a shop - nothing here buys anything,
 * because a public track in a flick is a reference and not a copy, and a
 * price tag on a row you are not paying for is a lie about the button.
 *
 * The credit is on the row and stays on the flick, which is the other
 * half of why it is a reference: the person who made the track gets
 * their name under every flick using it.
 */
export function TrackCard({ open, onClose, chosen, onChoose }: {
  open: boolean
  onClose: () => void
  chosen: FlickTrack | null
  onChoose: (one: FlickTrack | null) => void
}) {
  const [term, setTerm] = useState('')
  const [rows, setRows] = useState<FlickTrack[] | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  const sound = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    if (!open) return
    let live = true
    setRows(null)
    const timer = window.setTimeout(() => {
      void flickTracks(term).then((got) => { if (live) setRows(got) })
    }, 220)
    return () => { live = false; window.clearTimeout(timer) }
  }, [open, term])

  /* Nothing keeps playing after the card shuts. A track still going under
     a page somebody has left is the worst kind of bug to find. */
  useEffect(() => {
    if (open) return
    sound.current?.pause()
    sound.current = null
    setPlaying(null)
  }, [open])

  useEffect(() => () => { sound.current?.pause() }, [])

  const hear = async (one: FlickTrack) => {
    if (playing === one.id) {
      sound.current?.pause()
      setPlaying(null)
      return
    }
    sound.current?.pause()
    /* Signed at the moment of use. The asset bucket is private and
       `uploads_read` lets anybody read an approved public one, so the
       address exists but has to be asked for rather than held. */
    const url = await assetUrl(one.file_path)
    if (!url) return
    const audio = new Audio(url)
    audio.onended = () => setPlaying(null)
    sound.current = audio
    setPlaying(one.id)
    void audio.play().catch(() => setPlaying(null))
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Pick a track"
      description="Everything on the creator marketplace. Have a listen first!"
      size="md"
      footer={(
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={() => { onChoose(null); onClose() }}>
            No track
          </Button>
          <Button onClick={onClose} disabled={!chosen}>
            {chosen ? `Use ${chosen.name}` : 'Pick one'}
          </Button>
        </div>
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-lg border-2 border-ink-line bg-ink/40 px-2.5 py-2">
          <Glyph icon={faMagnifyingGlass} className="text-mini text-muted" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search tracks"
            aria-label="Search tracks"
            className="min-w-0 flex-1 bg-transparent text-note placeholder:text-muted focus:outline-none"
          />
        </div>

        <div className="max-h-72 space-y-1.5 overflow-y-auto kob-scroll">
          {!rows && <p className="py-8 text-center text-note text-muted">Looking…</p>}

          {rows && !rows.length && (
            <p className="py-8 text-center text-note text-muted">
              No tracks yet! Somebody has to upload the first one.
            </p>
          )}

          {rows?.map((one) => {
            const picked = chosen?.id === one.id
            return (
              <div
                key={one.id}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 transition-colors',
                  picked ? 'border-brand bg-brand/10' : 'border-ink-line hover:border-brand/50',
                )}
              >
                <button
                  type="button"
                  onClick={() => void hear(one)}
                  aria-label={playing === one.id ? `Stop ${one.name}` : `Play ${one.name}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink-raised text-sm transition-colors hover:bg-ink-hover"
                >
                  <Glyph icon={playing === one.id ? faPause : faPlay} />
                </button>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-note font-bold">{one.name}</p>
                  <p className="truncate text-xs text-muted">
                    {one.maker_display_name || one.maker_username}
                    {' · '}
                    {contentTag('audio', one.content_id)}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant={picked ? 'yes' : 'subtle'}
                  onClick={() => onChoose(picked ? null : one)}
                >
                  <Glyph icon={picked ? faCheck : faMusic} className="mr-1.5 text-mini" />
                  {picked ? 'Picked' : 'Use it'}
                </Button>
              </div>
            )
          })}
        </div>
      </div>
    </Dialog>
  )
}
