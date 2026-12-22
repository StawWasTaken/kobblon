import type { ReactNode } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import { cn } from '@/lib/cn'

/**
 * A titled box: a header strip inside the border, then the thing.
 *
 * Staw, on Polytoria: *"i love their layout while ours feel a bit too much
 * like roblox, while theirs truly feel unique, original & compact"*. This
 * is the piece that difference is mostly made of, and it is worth naming
 * exactly what it is rather than calling it "compact".
 *
 * Ours is a page of sections: a heading floating in the gap above a card,
 * then the card. Theirs is a page of **boxes with their names on them** -
 * the title lives inside the border, in small caps, on its own strip, with
 * the tabs and the one control that belongs to that box beside it. A
 * section heading in the gap needs that gap to read as a heading, so every
 * one costs a block of air; a header strip costs twenty-eight pixels and
 * reads harder.
 *
 * That is the whole trick, and it is not a Polytoria invention - it is how
 * a control panel has looked since before any of us - but it is the
 * opposite of the big-air-and-floating-headings layout that reads as
 * Roblox, which is what Staw is reacting to.
 *
 * This is deliberately not `Card`. A `Card` is a surface and knows nothing
 * about what is in it; a `Slab` is a surface *with a name*, and a page made
 * of them is the layout. Both exist, and a plain surface is still a `Card`.
 */
export function Slab({
  title, icon, ours, aside, tabs, flush, spill, children, className, bodyClassName,
}: {
  /** The name, drawn in small caps inside the border. */
  title?: ReactNode
  icon?: IconDefinition
  /** One of Staw's, where there is one for what this box holds. */
  ours?: KobIcon
  /** The one control that belongs to this box, at the far end of its strip. */
  aside?: ReactNode
  /** A switcher in the strip, which is where a box's own tabs belong. */
  tabs?: ReactNode
  /** No padding on the body, for a box that holds a list of rows. */
  flush?: boolean
  /*
   * Lets something inside hang outside the box.
   *
   * A box clips its children so the corners stay round, which also eats a
   * hover card that pops out above a row of faces. Staw found it on the
   * friends row: "the hover thing for people in homepage doesnt show tho".
   * With this on, the strip rounds its own top corners instead.
   */
  spill?: boolean
  children?: ReactNode
  className?: string
  bodyClassName?: string
}) {
  const strip = title || tabs || aside

  return (
    <section
      className={cn(
        'kob-cut border-2 border-ink-line bg-ink-card',
        spill ? 'overflow-visible' : 'overflow-hidden',
        className,
      )}
    >
      {strip && (
        <header className={cn(
          'flex items-center gap-2.5 border-b-2 border-ink-line bg-ink-raised/60 px-3 py-2',
          spill && 'rounded-t-[0.85rem]',
        )}>
          {title && (
            <h2 className="flex min-w-0 items-center gap-2 font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
              {/* Ours on its own is drawn as ours: `Glyph` finds a match by
                  reading the Font Awesome name, and with no icon there is
                  nothing to read. */}
              {ours && !icon && <Icon name={ours} tone="currentColor" className="w-3.5 opacity-60" />}
              {icon && (
                <Glyph icon={icon} name={ours} className="text-mini text-white/40" />
              )}
              <span className="truncate">{title}</span>
            </h2>
          )}
          {tabs}
          {/* Pushed to the end rather than the header being a three-column
              grid: a box with a title and nothing else should not reserve
              room for a control it does not have. */}
          {aside && <div className="ml-auto flex shrink-0 items-center gap-1.5">{aside}</div>}
        </header>
      )}

      <div className={cn(!flush && 'p-3.5', bodyClassName)}>{children}</div>
    </section>
  )
}

/**
 * A row inside a flush Slab.
 *
 * The other half of the compact feeling: a list of things is a list of
 * rows, not a grid of cards. Twelve cards each with a picture, a name, a
 * line of meta and a button is twelve blocks of air; twelve rows is a list
 * somebody can read down.
 *
 * Divided by a line rather than spaced apart, because a gap between rows is
 * the same air a card has and the divider is a pixel.
 */
export function SlabRow({ children, onPress, className }: {
  children: ReactNode
  /** Makes the whole row pressable, which most lists of things want. */
  onPress?: () => void
  className?: string
}) {
  const look = cn(
    'flex w-full items-center gap-3 px-3 py-2.5 text-left',
    'border-b-2 border-ink-line/60 last:border-b-0',
    onPress && 'transition-colors hover:bg-ink-hover',
    className,
  )

  if (!onPress) return <div className={look}>{children}</div>
  return <button type="button" onClick={onPress} className={look}>{children}</button>
}
