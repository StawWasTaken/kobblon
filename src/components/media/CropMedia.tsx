import { useEffect, useRef, useState } from 'react'
import { faCropSimple, faRotateLeft } from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { cropMedia, mediaPoster, mediaUrl, type Crop, type Media } from '@/lib/api'

const WHOLE: Crop = { x: 0, y: 0, w: 1, h: 1 }
/** Small enough to be a crop, big enough to still be a picture. */
const LEAST = 0.08

/*
 * Only the nudge and the cursor here. Where each handle sits is an
 * inline percentage of the frame, and a `left-0` in this list would be
 * a second answer to the same question - the one CSS happens to prefer
 * is not the one the box is at.
 */
const corners = [
  { at: 'nw', css: '-translate-x-1/2 -translate-y-1/2 cursor-nwse-resize' },
  { at: 'ne', css: 'translate-x-1/2 -translate-y-1/2 cursor-nesw-resize' },
  { at: 'sw', css: '-translate-x-1/2 translate-y-1/2 cursor-nesw-resize' },
  { at: 'se', css: 'translate-x-1/2 translate-y-1/2 cursor-nwse-resize' },
] as const

/**
 * Framing one clip or one picture.
 *
 * The box is dragged over the whole frame and saved as four fractions.
 * Nothing is re-encoded and nothing is uploaded, which is what lets a
 * clip be cropped at all, and what lets "Whole thing" put it back.
 *
 * A clip is framed against its own poster rather than against the
 * playing video: a still holds while somebody drags a corner, and the
 * poster is the frame the Launcher and every tile already draw.
 */
export function CropMedia({ open, onClose, one, onSaved }: {
  open: boolean
  onClose: () => void
  one: Media
  onSaved?: () => void
}) {
  const toast = useToast()
  const frame = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<Crop>(one.crop ?? WHOLE)
  const [busy, setBusy] = useState(false)
  /** What is being dragged: the whole box, or one corner of it. */
  const grab = useRef<{ at: string; x: number; y: number; from: Crop } | null>(null)

  useEffect(() => { setBox(one.crop ?? WHOLE) }, [one.id, one.crop, open])

  useEffect(() => {
    if (!open) return
    const move = (e: PointerEvent) => {
      const held = grab.current
      const rect = frame.current?.getBoundingClientRect()
      if (!held || !rect) return
      const dx = (e.clientX - held.x) / rect.width
      const dy = (e.clientY - held.y) / rect.height
      const was = held.from
      const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high)

      if (held.at === 'move') {
        setBox({
          ...was,
          x: clamp(was.x + dx, 0, 1 - was.w),
          y: clamp(was.y + dy, 0, 1 - was.h),
        })
        return
      }

      const west = held.at.includes('w')
      const north = held.at.includes('n')
      const right = was.x + was.w
      const bottom = was.y + was.h
      const x = west ? clamp(was.x + dx, 0, right - LEAST) : was.x
      const y = north ? clamp(was.y + dy, 0, bottom - LEAST) : was.y
      const w = west ? right - x : clamp(was.w + dx, LEAST, 1 - was.x)
      const h = north ? bottom - y : clamp(was.h + dy, LEAST, 1 - was.y)
      setBox({ x, y, w, h })
    }
    const drop = () => { grab.current = null }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', drop)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', drop)
    }
  }, [open])

  const take = (at: string) => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    grab.current = { at, x: e.clientX, y: e.clientY, from: box }
  }

  const whole = box.w > 0.999 && box.h > 0.999
  const still = mediaPoster(one) ?? mediaUrl(one)

  const save = async () => {
    setBusy(true)
    try {
      await cropMedia(one.kind, one.id, whole ? null : box)
      toast(whole ? 'Back to the whole thing!' : 'Framed!', 'success')
      onSaved?.()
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
      title="Frame it"
      description="Drag the corners. It saves to your account, so the Launcher gets it too."
      footer={
        <div className="flex w-full items-center gap-2">
          <Button
            variant="ghost"
            icon={faRotateLeft}
            onClick={() => setBox(WHOLE)}
            className="mr-auto"
          >
            Whole thing
          </Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button icon={faCropSimple} loading={busy} onClick={save}>Save it</Button>
        </div>
      }
    >
      {/*
        * Two layers, because one cannot do both jobs.
        *
        * The dimming is a 9999px shadow spread off the kept box, so
        * something has to clip it - and whatever clips it also clips
        * the handles, which sit half outside the frame by design. The
        * first time round they were quarter circles nobody could grab:
        * the pointer landed on the dialog behind them. So the clipping
        * is its own layer and the handles are above it.
        */}
      <div ref={frame} className="relative aspect-video w-full select-none">
      <div className="absolute inset-0 overflow-hidden rounded-xl border-2 border-ink-line bg-ink">
        <img
          src={still}
          alt={one.title ?? 'The whole frame'}
          draggable={false}
          className="pointer-events-none h-full w-full object-contain opacity-40"
        />

        {/* The kept part, at full strength, with the rest dimmed behind. */}
        <div
          onPointerDown={take('move')}
          /* `outline`, not `border`. A border is part of the box, so the
             picture inside it was drawn four pixels smaller than the
             dimmed one underneath and the preview did not line up with
             what was being kept. An outline is drawn over the box and
             changes nothing. */
          className="absolute cursor-move overflow-hidden outline outline-2 outline-brand shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]"
          style={{
            outlineOffset: '-2px',
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.w * 100}%`,
            height: `${box.h * 100}%`,
          }}
        >
          <img
            src={still}
            alt=""
            draggable={false}
            className="pointer-events-none absolute object-contain"
            style={{
              left: `${(-box.x / box.w) * 100}%`,
              top: `${(-box.y / box.h) * 100}%`,
              width: `${100 / box.w}%`,
              height: `${100 / box.h}%`,
              maxWidth: 'none',
            }}
          />
        </div>

      </div>

        {corners.map((one) => (
          <span
            key={one.at}
            onPointerDown={take(one.at)}
            className={`absolute h-5 w-5 rounded-full border-2 border-ink bg-brand ${one.css}`}
            style={{
              left: one.at.includes('w') ? `${box.x * 100}%` : undefined,
              right: one.at.includes('e') ? `${(1 - box.x - box.w) * 100}%` : undefined,
              top: one.at.includes('n') ? `${box.y * 100}%` : undefined,
              bottom: one.at.includes('s') ? `${(1 - box.y - box.h) * 100}%` : undefined,
            }}
          />
        ))}
      </div>

      <p className="mt-3 text-note text-muted">
        {one.kind === 'clip'
          ? 'The clip keeps playing in full. Only the framing changes!'
          : 'The picture is kept whole. You can put it back any time!'}
      </p>
    </Dialog>
  )
}
