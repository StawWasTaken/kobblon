/*
 * Placing an accessory: a nudge, a turn and a resize.
 *
 * It was three sliders behind a mode switch, and Staw: "the accessories
 * placement on rig popup card cuz its awful to use right now, i hate
 * it". He is right, and the mode switch was the whole of it. To move a
 * hat down and tilt it you picked Move, dragged a slider a pixel and a
 * half tall, switched to Turn, dragged three more, and never once saw
 * the position and the angle together. A slider is also the wrong
 * control for this: the useful nudge is a twentieth of a ston and the
 * useful range is twenty, so every worthwhile adjustment lived inside
 * two pixels of travel.
 *
 * Now everything is on screen at once and every number is a box you can
 * type into, with a minus and a plus either side for the nudge. Arrow
 * keys work because it is a real number input. Each group puts itself
 * back on its own, so fixing the angle does not throw away the move.
 *
 * X is the red square, Y the green triangle, Z the blue circle - our own
 * shapes and our own colours, the ones the engine already uses for an axis.
 *
 * It adjusts the automatic fit rather than replacing it, which is why every
 * number starts at zero and the resize starts at one: an accessory nobody
 * has touched sits exactly where the measuring put it, and `Reset` is
 * therefore a real answer rather than a guess at a previous state.
 *
 * It owns no data. The page holds the value and decides when to save, so
 * this can be mounted in a dialog, on a card, or in the Workspace.
 */
import type { ReactNode } from 'react'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Glyph } from '@/components/brand/Glyph'
import {
  faArrowsUpDownLeftRight, faRotate, faUpRightAndDownLeftFromCenter,
  faMinus, faPlus, faRotateLeft,
} from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import type { WornFit } from '@/engine'
import { Choices, type Choice } from '@/components/ui/Choices'
import { cn } from '@/lib/cn'

/**
 * Nothing adjusted: where everything starts and what Reset gives back.
 *
 * `meets` is carried through rather than edited here. It says how a hat
 * meets the hair under it, which is a fact about the thing and not a
 * nudge somebody drags, and Reset must not quietly turn a hat that
 * sits on hair into one that ignores it.
 */
export const PLAIN_FIT: Required<WornFit> = {
  p: [0, 0, 0], r: [0, 0, 0], s: 1, meets: 'ignores',
}

export const asFit = (fit?: WornFit | null): Required<WornFit> => ({
  p: fit?.p ?? PLAIN_FIT.p,
  r: fit?.r ?? PLAIN_FIT.r,
  s: fit?.s ?? PLAIN_FIT.s,
  meets: fit?.meets ?? PLAIN_FIT.meets,
})

/**
 * Whether anything has actually been set, so a page can skip a save.
 *
 * `meets` counts. It is not a nudge, but it is a thing somebody chose, and
 * leaving it out of this test means a hat set to sit on hair and otherwise
 * untouched reads as untouched and never gets saved.
 */
export const fitIsPlain = (fit: Required<WornFit>) =>
  fit.p.every((n) => n === 0) && fit.r.every((n) => n === 0) && fit.s === 1
  && (fit.meets ?? 'ignores') === 'ignores'

type Mode = 'move' | 'turn' | 'size'

/*
 * The axis marks. Our shapes, in the engine's own axis colours - and the
 * shape carries the meaning as well as the colour does, so the control still
 * reads for somebody who cannot tell the red from the green.
 */
const AXES = [
  { key: 0, label: 'X', tint: '#f97070', shape: 'square' },
  { key: 1, label: 'Y', tint: '#5ce67e', shape: 'triangle' },
  { key: 2, label: 'Z', tint: '#5cc8f5', shape: 'circle' },
] as const

function AxisMark({ tint, shape }: { tint: string; shape: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block h-3.5 w-3.5 shrink-0',
        shape === 'circle' && 'rounded-full',
        shape === 'square' && 'rounded-[3px]',
      )}
      style={shape === 'triangle'
        ? {
          backgroundColor: tint,
          clipPath: 'polygon(50% 4%, 96% 92%, 4% 92%)',
          borderRadius: 2,
        }
        : { backgroundColor: tint }}
    />
  )
}

const LIMITS: Record<Mode, { least: number; most: number; step: number; unit: string }> = {
  // Short units: "0.00 stons" wrapped onto two lines in the column beside
  // the slider and made every row twice as tall as it needed to be.
  // Ten stons each way and six times the size, matching `sane_fit`. The two
  // have to move together: a slider that offers a reach the server refuses
  // is a control that fails on save, which is worse than one that stops
  // where the rule stops. It went from five to ten for hair, which is
  // pulled down over the head rather than nudged.
  move: { least: -10, most: 10, step: 0.05, unit: ' st' },
  turn: { least: -180, most: 180, step: 5, unit: '°' },
  size: { least: 0.1, most: 6, step: 0.05, unit: '×' },
}

/**
 * One number, with a nudge either side of it.
 *
 * A number input rather than a slider, because a fifth of a degree of
 * travel is not a control. Typing works, the arrow keys work because
 * the browser gives them to a number input for free, and the two
 * buttons are for the nudge that is most of this job.
 */
function Dial({ label, mark, value, limit, onChange }: {
  label: string
  mark?: ReactNode
  value: number
  limit: { least: number; most: number; step: number; unit: string }
  onChange: (to: number) => void
}) {
  const hold = (by: number) =>
    onChange(Math.min(limit.most, Math.max(limit.least,
      // Back onto the step, so eleven nudges do not leave 0.30000000000004.
      Math.round((value + by) / limit.step) * limit.step)))

  return (
    <label className="flex items-center gap-1.5">
      <span className="flex w-5 shrink-0 justify-center">{mark}</span>
      <span className="sr-only">{label}</span>
      <span className="flex min-w-0 flex-1 items-stretch kob-cut border-2 border-ink-line bg-ink">
        <button
          type="button"
          aria-label={`${label} down`}
          onClick={() => hold(-limit.step)}
          className="grid w-7 shrink-0 place-items-center text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
        >
          <Glyph icon={faMinus} className="h-2.5 w-2.5" />
        </button>
        <input
          type="number"
          value={Number(value.toFixed(3))}
          min={limit.least}
          max={limit.most}
          step={limit.step}
          onChange={(e) => {
            const to = Number(e.target.value)
            if (Number.isFinite(to)) {
              onChange(Math.min(limit.most, Math.max(limit.least, to)))
            }
          }}
          className="min-w-0 flex-1 bg-transparent py-1 text-center font-mono text-xs tabular-nums text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span className="grid w-6 shrink-0 place-items-center pr-0.5 text-mini text-white/35">
          {limit.unit.trim()}
        </span>
        <button
          type="button"
          aria-label={`${label} up`}
          onClick={() => hold(limit.step)}
          className="grid w-7 shrink-0 place-items-center text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
        >
          <Glyph icon={faPlus} className="h-2.5 w-2.5" />
        </button>
      </span>
    </label>
  )
}

/** A named group of dials, with its own way back. */
function Bank({ icon, title, plain, onReset, children }: {
  icon: IconDefinition
  title: string
  plain: boolean
  onReset: () => void
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Glyph icon={icon} className="h-3 w-3 shrink-0 text-white/40" />
        <span className="text-xs font-bold uppercase tracking-wide text-muted">{title}</span>
        {!plain && (
          <button
            type="button"
            onClick={onReset}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-mini font-bold text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
          >
            <Glyph icon={faRotateLeft} className="h-2.5 w-2.5" />
            Undo
          </button>
        )}
      </div>
      {children}
    </div>
  )
}

/**
 * How a hat meets the hair under it.
 *
 * Worded as what happens to the person wearing it, not as what the
 * engine does to the mesh. Somebody uploading a cap knows whether it
 * goes on top of hair; they do not know what a bounding box is.
 */
const MEETS: Choice<'sits' | 'swallows' | 'ignores'>[] = [
  { value: 'ignores', label: 'Stay put' },
  { value: 'sits', label: 'Sit on the hair' },
  { value: 'swallows', label: 'Cover the hair' },
]

export function FitEditor({ value, onChange, onReset, slot, className }: {
  value: Required<WornFit>
  onChange: (next: Required<WornFit>) => void
  /** Offered only when a caller has something to put back. */
  onReset?: () => void
  /**
   * Which slot this is being fitted for. Only the hat slot is asked how
   * it meets hair, because nothing else can land on top of any.
   */
  slot?: string | null
  className?: string
}) {
  const set = (which: 'p' | 'r', axis: number, to: number) => {
    const next = [...value[which]] as [number, number, number]
    next[axis] = to
    onChange({ ...value, [which]: next })
  }

  const moved = value.p.some((n) => n !== 0)
  const turned = value.r.some((n) => n !== 0)

  return (
    <div className={cn('space-y-4 kob-cut border-2 border-ink-line bg-ink-raised p-3', className)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Bank
          icon={faArrowsUpDownLeftRight}
          title="Move"
          plain={!moved}
          onReset={() => onChange({ ...value, p: [0, 0, 0] })}
        >
          {AXES.map((axis) => (
            <Dial
              key={axis.key}
              label={`${axis.label} position`}
              mark={<AxisMark tint={axis.tint} shape={axis.shape} />}
              value={value.p[axis.key]}
              limit={LIMITS.move}
              onChange={(to) => set('p', axis.key, to)}
            />
          ))}
        </Bank>

        <Bank
          icon={faRotate}
          title="Turn"
          plain={!turned}
          onReset={() => onChange({ ...value, r: [0, 0, 0] })}
        >
          {AXES.map((axis) => (
            <Dial
              key={axis.key}
              label={`${axis.label} rotation`}
              mark={<AxisMark tint={axis.tint} shape={axis.shape} />}
              value={value.r[axis.key]}
              limit={LIMITS.turn}
              onChange={(to) => set('r', axis.key, to)}
            />
          ))}
        </Bank>
      </div>

      {/*
        * Size is one number, not three. Offering X, Y and Z for it would let
        * somebody squash a hat flat, which is not a thing anybody wants and
        * is a thing somebody would do by accident.
        */}
      <Bank
        icon={faUpRightAndDownLeftFromCenter}
        title="Size"
        plain={value.s === 1}
        onReset={() => onChange({ ...value, s: 1 })}
      >
        <div className="sm:w-1/2 sm:pr-2">
          <Dial
            label="Size"
            mark={<Glyph
              icon={faUpRightAndDownLeftFromCenter}
              className="h-3 w-3 text-white/45"
            />}
            value={value.s}
            limit={LIMITS.size}
            onChange={(to) => onChange({ ...value, s: to })}
          />
        </div>
      </Bank>

      {slot === 'hat' && (
        <div className="space-y-1.5">
          <p className="font-display text-sm font-extrabold text-white">
            Wearing it over hair
          </p>
          <Choices
            size="sm"
            label="What this does when there is hair underneath"
            value={value.meets}
            options={MEETS}
            onChange={(meets) => onChange({ ...value, meets })}
          />
          <p className="text-mini text-muted">
            Sit on the hair lifts it so big hair does not burst through!
          </p>
        </div>
      )}

      {onReset && (
        <Button size="sm" variant="ghost" block onClick={onReset}>
          Put it all back
        </Button>
      )}
    </div>
  )
}
