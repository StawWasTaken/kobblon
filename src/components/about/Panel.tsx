import { Icon } from '@/components/brand/Icon'
import { FACE_COLOUR } from '@/components/social/Reactions'
import { cn } from '@/lib/cn'

/**
 * The block every At Kobblon page is built out of.
 *
 * Staw, about the version before this: "everything feels too perfect and
 * too geometrical", and the thing he kept pointing at was a page made of
 * equal rounded rectangles with a bold line at the top of each. So a
 * panel here is deliberately not that:
 *
 *  - its name sits on a pill that leans and hangs over the top edge,
 *    rather than on a ruled bar inside it;
 *  - its four corners have four different radii, from `ROUND`, so no two
 *    panels on a page are cut the same way;
 *  - the pill's colour is what tells one block from another, the way the
 *    old sites coloured a panel's title strip.
 *
 * The surfaces, the stroke and the lip under it are the house ones. The
 * buttons inside are the house `Button` and are not restyled here; this
 * draws the box and nothing that goes in it.
 */
/*
 * Five pills, all colours the system already owns: brand blue, Space
 * green, the gem gold, the craft violet and the red.
 *
 * The red was kept out of here on purpose for a long time, because the
 * only red on Kobbleston was `danger` and a block wearing the colour
 * that means something has gone wrong is the kind of thing that is
 * invisible for a year and then obvious. It is in now because the
 * Workspace and the Creator Hub have been rebranded red, so red on this
 * side means "build", not "broken". Staw: "the kobblon workspace & the
 * creator hub, on the website, have been rebranded to a more friendlier
 * red & kobblue theme". Use it for those and nothing else.
 */
const TAB = {
  brand: 'bg-brand border-brand-deep',
  green: 'bg-space border-space-deep',
  gold: 'bg-gem border-gem-deep',
  violet: 'bg-craft border-craft-deep',
  red: 'bg-danger border-danger-deep',
} as const

/** Three cuts, so a column of panels is never the same shape twice. */
const ROUND = [
  'rounded-[2.2rem_1.4rem_2rem_1.6rem]',
  'rounded-[1.5rem_2.4rem_1.5rem_2.2rem]',
  'rounded-[2rem_2rem_1.4rem_2.4rem]',
]

export function Panel({ name, tone = 'brand', lean = -1.5, shape = 0, fill, className, children }: {
  /** What the block is called. It goes on the pill, not inside the box. */
  name: string
  tone?: keyof typeof TAB
  /** Degrees the pill leans. The panel itself stays straight, so nothing
   *  anybody has to read is on a slope. */
  lean?: number
  shape?: 0 | 1 | 2
  /**
   * Let the contents have the panel's whole height.
   *
   * For a panel that is stretched to match the one beside it and holds
   * something that can use the room - a shelf that scrolls, a list that
   * runs on. Without it the contents sit at their natural height and the
   * rest of the panel is air, which is the thing `items-start` was
   * added to avoid in the first place.
   */
  fill?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn(
      'kob-face relative border-2 border-ink-line bg-ink-card',
      fill && 'flex flex-col',
      ROUND[shape],
      className,
    )}>
      <span
        className={cn(
          'absolute -top-4 left-5 z-10 inline-block select-none rounded-full border-2 px-4 py-1.5',
          'font-display text-sm font-extrabold uppercase tracking-wide text-on-art shadow-lg',
          TAB[tone],
        )}
        style={{ transform: `rotate(${lean}deg)` }}
      >
        {name}
      </span>
      <div className={cn('px-5 pb-5 pt-8 sm:px-6 sm:pb-6', fill && 'flex min-h-0 flex-1 flex-col')}>
        {children}
      </div>
    </section>
  )
}

/**
 * A wobbly line where a border would be.
 *
 * Drawn rather than ruled: a 1px `border-t` between two blocks is the
 * most geometric thing a page can own, and these pages are trying not to
 * be that.
 */
export function Squiggle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 14"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn('h-3 w-full text-ink-line', className)}
    >
      <path
        d="M0 7 C 40 0, 80 14, 120 7 S 200 0, 240 7 S 320 14, 360 7 S 440 0, 480 7 S 560 14, 600 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * One of our reaction faces, stuck on at an angle.
 *
 * The positioning goes on a span of our own rather than on `Icon`.
 * `Icon` paints a mask and stacks more than one span for the faces with
 * something inside them, so classes handed to it land on the paint and
 * not on the box - every face piled into the corner of the page the
 * first time this was written the other way.
 */
export function StuckFace({ face, className, turn, size = 'h-14 w-14' }: {
  face: keyof typeof FACE_COLOUR
  className?: string
  turn: number
  size?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('pointer-events-none absolute z-20 select-none', className)}
      style={{ transform: `rotate(${turn}deg)` }}
    >
      <Icon name={`reaction-${face}` as 'reaction-smile'} tone={FACE_COLOUR[face]} className={size} />
    </span>
  )
}
