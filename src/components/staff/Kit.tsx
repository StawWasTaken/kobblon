/*
 * The pieces every staff panel is built from.
 *
 * Staw, on the console: "you didnt redesign shit, you made it less worse".
 * He is right, and the reason is that each panel invented its own chrome -
 * its own heading, its own filter row, its own idea of a row - so tidying
 * one taught the next one nothing. These are the shapes, once. A panel is
 * a `Panel`, a filter row is a `Bar`, a list is `Rows`, a number is a
 * `Figure`, and nothing in a panel draws its own frame.
 *
 * Everything here is the site's own system: `Slab` for the box with its
 * name on it, `Select` for a dropdown, `Choices` for a short set, `Input`
 * for a field. No native select, no loose heading, no second kind of card.
 */
import type { ReactNode } from 'react'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { Slab } from '@/components/ui/Slab'
import { Icon } from '@/components/brand/Icon'
import type { KobIcon } from '@/components/brand/Icon'
import { cn } from '@/lib/cn'

/** A box with its name on it. The only frame a panel draws. */
export function Panel({
  title, icon, ours, aside, flush, children, className, bodyClassName,
}: {
  title?: ReactNode
  icon?: IconDefinition
  ours?: KobIcon
  aside?: ReactNode
  flush?: boolean
  children?: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <Slab
      title={title}
      icon={icon}
      ours={ours}
      aside={aside}
      flush={flush}
      className={className}
      bodyClassName={bodyClassName}
    >
      {children}
    </Slab>
  )
}

/** A row of controls inside a panel: a label, then the control. */
export function Bar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-2', className)}>
      {children}
    </div>
  )
}

/** The small caps word in front of a control. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="text-mini font-extrabold uppercase tracking-wide text-muted">
      {children}
    </span>
  )
}

/** A labelled control, stacked, for a form grid. */
export function Field({ label, children, className }: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <Tag>{label}</Tag>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

/** A list of rows inside a flush panel. Dividers, no inner frames. */
export function Rows({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('divide-y-2 divide-ink-line', className)}>{children}</div>
  )
}

/** One row. Clickable when it is given something to do. */
export function Row({ onClick, children, className, picked }: {
  onClick?: () => void
  children: ReactNode
  className?: string
  picked?: boolean
}) {
  const look = cn(
    'flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors',
    picked ? 'bg-brand/15' : onClick && 'hover:bg-ink-hover',
    className,
  )
  return onClick
    ? <button type="button" onClick={onClick} className={look}>{children}</button>
    : <div className={look}>{children}</div>
}

/** A strip of numbers across the top of a panel. */
export function Band({ children }: { children: ReactNode }) {
  return (
    <Slab flush bodyClassName="flex flex-wrap divide-y-2 divide-ink-line sm:divide-y-0">
      {children}
    </Slab>
  )
}

/** One number in a band. */
export function Figure({ label, value, note, tone, icon, ours }: {
  label: string
  value: ReactNode
  note?: ReactNode
  tone?: string
  icon?: IconDefinition
  ours?: KobIcon
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 border-ink-line px-3.5 py-2.5 sm:border-l-2 sm:first:border-l-0">
      {(icon || ours) && (
        <span className="grid size-8 shrink-0 place-items-center kob-cut border-2 border-ink-line bg-ink-raised text-sm text-brand-bright">
          {ours ? <Icon name={ours} className="w-4" /> : <FontAwesomeIcon icon={icon as IconDefinition} />}
        </span>
      )}
      <span className="min-w-0">
        <span className={cn('block truncate font-display text-base font-extrabold tabular-nums', tone)}>
          {value}
        </span>
        <span className="block truncate text-mini font-extrabold uppercase tracking-wide text-muted">
          {label}
        </span>
        {note && <span className="block truncate text-mini text-muted">{note}</span>}
      </span>
    </div>
  )
}

/** Nothing here, said in one line. */
export function Nothing({ children }: { children: ReactNode }) {
  return <p className="px-3 py-6 text-center text-sm text-muted">{children}</p>
}
