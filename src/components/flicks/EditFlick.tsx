import { useEffect, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faMusic, faXmark } from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { TrackCard } from '@/components/flicks/TrackCard'
import { editFlick, type Flick, type FlickTrack } from '@/lib/api'

/**
 * Fixing a flick you posted.
 *
 * The caption and the track, and **not what is in it**. Changing the
 * pictures after people have reacted and talked under it turns their
 * words into a reply to something they never saw - the same reason a
 * forum post keeps its attachments. Take it down and post the one you
 * meant. The card says so rather than leaving somebody hunting for the
 * control.
 */
export function EditFlick({ open, onClose, one, onSaved }: {
  open: boolean
  onClose: () => void
  one: Flick
  onSaved: () => void
}) {
  const toast = useToast()
  const [caption, setCaption] = useState(one.caption ?? '')
  const [track, setTrack] = useState<FlickTrack | null>(null)
  /** Whether the track it arrived with is still on. */
  const [keepTrack, setKeepTrack] = useState(!!one.audio_id)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setCaption(one.caption ?? '')
    setTrack(null)
    setKeepTrack(!!one.audio_id)
  }, [open, one.id, one.caption, one.audio_id])

  /* A clip carries its own sound, so there is no track to choose. The
     server refuses it as well; this is so nobody is offered it. */
  const pictures = one.items.some((item) => item.kind === 'shot')

  const save = async () => {
    if (busy) return
    setBusy(true)
    try {
      await editFlick(
        one.id,
        caption,
        /* A newly chosen one wins; otherwise the one it had, unless it
           was taken off. */
        track?.id ?? (keepTrack ? one.audio_id : null),
      )
      toast('Fixed!', 'success')
      onSaved()
      onClose()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const trackName = track?.name ?? (keepTrack ? one.audio_name : null)
  const trackMaker = track
    ? (track.maker_display_name || track.maker_username)
    : (keepTrack ? one.audio_maker : null)

  return (
    <>
      <Dialog
        open={open && !picking}
        onClose={onClose}
        title="Fix your flick"
        description="The caption and the track. The pictures stay as they are."
        size="sm"
        footer={(
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Leave it</Button>
            <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save it'}</Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <Input
            label="Say something (if you like)"
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 200))}
            placeholder="Took me four hours"
          />

          {pictures && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-ink-line p-2.5">
              <Glyph icon={faMusic} className="text-sm text-muted" />
              <div className="min-w-0 flex-1">
                {trackName ? (
                  <>
                    <p className="truncate text-note font-bold">{trackName}</p>
                    {!!trackMaker && (
                      <p className="truncate text-xs text-muted">{trackMaker}</p>
                    )}
                  </>
                ) : (
                  <p className="text-note text-muted">No track. Want one?</p>
                )}
              </div>
              {!!trackName && (
                <button
                  type="button"
                  onClick={() => { setTrack(null); setKeepTrack(false) }}
                  aria-label="Take the track off"
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-ink-hover hover:text-white"
                >
                  <Glyph icon={faXmark} />
                </button>
              )}
              <Button size="sm" variant="subtle" onClick={() => setPicking(true)}>
                {trackName ? 'Change' : 'Add audio'}
              </Button>
            </div>
          )}

          <p className="text-xs text-muted">
            Want different pictures? Take this one down and post a new one.
          </p>
        </div>
      </Dialog>

      <TrackCard
        open={picking}
        onClose={() => setPicking(false)}
        chosen={track}
        onChoose={(picked) => { setTrack(picked); setKeepTrack(!!picked) }}
      />
    </>
  )
}
