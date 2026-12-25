/*
 * The body, flat, as a thing you click on.
 *
 * Staw's shape: a row of named buttons is a list of words about a body, and
 * what somebody wants is to point at the leg they mean. So the parts are
 * drawn in the proportions the rig actually uses - read from `BODY`, not
 * drawn by eye, so a change to the rig moves this with it - and each one is
 * painted the colour it currently is. That makes the picker its own legend:
 * what you see here is what the avatar beside it looks like.
 *
 * More than one can be chosen at once, because "both arms and both legs the
 * same" is most of what anybody does and six trips through a swatch list to
 * say it is six trips too many.
 */
import { BODY, type BodyPart } from '@/engine'
import { K6_SILHOUETTE, K6_SILHOUETTE_BOX } from '@/components/avatar/k6silhouette'
import { cn } from '@/lib/cn'

/*
 * The order they are drawn in, back to front. Arms last so a shoulder
 * sits over the torso the way it does on the rig.
 */
const ORDER: BodyPart[] = ['Head', 'Torso', 'LeftLeg', 'RightLeg', 'LeftArm', 'RightArm']

/*
 * In the silhouette's own units. The ring is drawn as a fat stroke of the
 * same path underneath the part, not as a bigger shape around it, so
 * choosing a limb never changes the size of the limb you are looking at.
 */
const EDGE = 9
const RING = 36

export const BODY_LABELS: Record<BodyPart, string> = {
  Head: 'Head', Torso: 'Torso', LeftArm: 'Left arm',
  RightArm: 'Right arm', LeftLeg: 'Left leg', RightLeg: 'Right leg',
}

export function BodyPicker({ colours, chosen, onChoose, className }: {
  /** What each part is now, so the picker shows the body rather than a key. */
  colours: Record<string, string>
  chosen: readonly BodyPart[]
  /** Called with the part pressed; the page decides what choosing means. */
  onChoose: (part: BodyPart) => void
  className?: string
}) {
  return (
    <svg
      viewBox={K6_SILHOUETTE_BOX}
      className={cn('w-full select-none overflow-visible', className)}
      role="group"
      aria-label="The parts of your body"
    >
      {ORDER.map((part) => {
        const on = chosen.includes(part)
        const d = K6_SILHOUETTE[part]
        return (
          <g key={part}>
            {/*
              * A ring that arrives when the part is taken, and goes when it
              * is let go. The same outline, fattened, under the part rather
              * than around it: the body stays the body and the choice sits
              * around it.
              */}
            {on && (
              <path
                d={d}
                fill="none"
                stroke="#3a50ff"
                strokeWidth={RING}
                strokeLinejoin="round"
                className="origin-center animate-pop-in"
                style={{ transformBox: 'fill-box' }}
              />
            )}
            <path
              d={d}
              fill={colours[part] ?? '#8d95a6'}
              /*
                * One mark for being chosen, not two. The part kept its own
                * brand-blue outline as well as the ring around it, which
                * read as two selections stacked on one limb.
                */
              stroke="rgba(10,12,20,0.85)"
              strokeWidth={EDGE}
              strokeLinejoin="round"
              className="cursor-pointer transition-all duration-200 hover:brightness-110"
              onClick={() => onChoose(part)}
              role="checkbox"
              aria-checked={on}
              aria-label={BODY_LABELS[part]}
            >
              <title>{BODY_LABELS[part]}</title>
            </path>
          </g>
        )
      })}
    </svg>
  )
}

/**
 * Whether a body would read as nobody wearing anything.
 *
 * Staw's rule, and his reason: Kobblon is less strict than the places it
 * grew up beside, and that is not the same as letting somebody walk around
 * as a single flat colour from head to foot. One colour everywhere is the
 * one shape that reads as bare skin whatever the colour is.
 *
 * Said here and said again in the database. This one only saves somebody the
 * round trip - the rule lives in `set_body_colours`, because a rule a page
 * keeps is a rule anybody with a console does not have.
 */
export function readsAsBare(colours: Record<string, string>): boolean {
  const all = (Object.keys(BODY) as BodyPart[]).map(
    (part) => (colours[part] ?? '').toLowerCase(),
  )
  return all.every((one) => one && one === all[0])
}
