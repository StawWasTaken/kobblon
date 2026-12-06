import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * A card: a block with a thickness, not a rectangle with a hairline.
 *
 * Staw: "instead of thin strokes, we want thick strokes, and a more
 * gamification about stuff". Three things carry that here and they work
 * together, so changing one on its own looks like a mistake:
 *
 *   * **A stroke you can see.** `border-2` on a line colour that was lifted
 *     at the same time. The old one was a 1px hairline barely a shade off
 *     the card it bounded, which is why the page read as a dashboard.
 *   * **No front face.** The bottom stroke used to be 4px where the others
 *     are 2, so a card read as a block seen slightly from above. Staw took
 *     it off every surface: "i want to keep the 3d thing ONLY for buttons
 *     while frames and others keep thick strokes". When three hundred
 *     panels all sit slightly proud of the page, none of them reads as
 *     pressable and the one thing you can press looks like the panel it is
 *     in. The lip is a button's now, and it means something again.
 *   * **Corners a brick could have, and not four of the same.** Two
 *     opposite corners are cut round and two are nearly square, the way
 *     the At Kobblon panels are drawn. Staw: "everything feels too
 *     perfect and too geometrical i want more rounded stuff more fun
 *     shapes" - a card with four identical corners is a rectangle with
 *     the edges filed off, and a card with two is a shape. `shape`
 *     picks which diagonal is cut, so a column of cards is not the same
 *     cut nine times.
 *
 * It does not lift on hover, because most cards here are not buttons. A
 * card that is one adds `hover:-translate-y-0.5`, which is the block being
 * picked up rather than fading.
 */
/** The three cuts, in the order a list of cards should walk through them. */
export const CARD_SHAPE = ['kob-cut', 'kob-cut-flip', 'kob-cut-lg'] as const

export function Card({ shape = 0, className, ...props }: HTMLAttributes<HTMLDivElement> & {
  /** Which corners are cut. Walk a list through 0, 1, 2 to break the grid. */
  shape?: 0 | 1 | 2
}) {
  return (
    <div
      className={cn(
        'kob-face border-2 border-ink-line bg-ink-card',
        CARD_SHAPE[shape],
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-end justify-between gap-4 px-5 pt-5', className)}>
      <div className="min-w-0">
        <h2 className="truncate text-lg font-extrabold">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div className="min-w-0">
        {/* The same crayon stroke the row headings wear. */}
        <h2 className="relative inline-block font-display text-xl font-extrabold sm:text-2xl">
          {title}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 left-0 h-[3px] w-10 rounded-full bg-brand-bright/70"
            style={{ transform: 'rotate(-1.5deg)' }}
          />
        </h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
