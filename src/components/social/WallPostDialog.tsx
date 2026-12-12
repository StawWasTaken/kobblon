import { useEffect, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { postToWall, mediaPoster, type Media } from '@/lib/api'

/**
 * Putting a media on your own wall, from the media itself.
 *
 * Staw, on what a media is for: "the publish button publishes it as a
 * wall post on ur profile ... but you can also choose to use one as an
 * attachment into a profile wall post". The wall composer could already
 * attach one; this is the other direction, from the thing you are
 * looking at, which is where somebody actually is when they decide.
 *
 * It writes an ordinary wall post with the media attached - the same
 * row the composer writes - so nothing new exists and everything that
 * reads a wall already understands it.
 */
export function WallPostDialog({ open, onClose, media }: {
  open: boolean
  onClose: () => void
  media: Media
}) {
  const toast = useToast()
  const [saying, setSaying] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (!open) { setSaying(''); setBusy(false) } }, [open])

  const still = mediaPoster(media)

  const send = async () => {
    if (busy) return
    setBusy(true)
    try {
      await postToWall({
        wall: media.owner_id,
        body: saying.trim(),
        media: { kind: media.kind, id: media.id },
      })
      toast('Up on your wall!', 'success')
      onClose()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Post it on your wall"
      description="It goes up as a wall post, with whatever you want to say."
      size="sm"
      footer={(
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Not now</Button>
          <Button onClick={send} disabled={busy}>{busy ? 'Posting…' : 'Post it'}</Button>
        </div>
      )}
    >
      <div className="space-y-3">
        {!!still && (
          <img
            src={still}
            alt={media.title ?? ''}
            className="max-h-44 w-full rounded-xl border-2 border-ink-line bg-ink object-contain"
          />
        )}

        <textarea
          value={saying}
          onChange={(e) => setSaying(e.target.value.slice(0, 1000))}
          rows={3}
          placeholder="Say something..."
          aria-label="Say something"
          className="w-full resize-y rounded-xl border-2 border-ink-line bg-ink/40 px-3 py-2 text-sm placeholder:text-white/30 focus:border-brand focus:outline-none"
        />

        {/* The body may be empty when something is attached - 0388 - so
            there is nothing to warn about and no button to grey out. */}
        <p className="text-xs text-muted">
          {media.world_name ? `Taken in ${media.world_name}.` : 'From your Library.'}
        </p>
      </div>
    </Dialog>
  )
}
