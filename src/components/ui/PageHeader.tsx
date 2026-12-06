import type { ReactNode } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { cn } from '@/lib/cn'

/**
 * The top of a page: what it is, a line about it, and whatever you do from
 * here.
 *
 * Every page had its own, which is why the title was a different size on
 * People than on Friends and the buttons sat somewhere else again. The size
 * changes with the weight of the page, not with who wrote it: `plain` for a
 * list you came to use, `panel` for a page that opens with a statement.
 */
export function PageHeader({
  title, lead, kicker, icon, actions, aside, tone = 'plain', className,
}: {
  title: ReactNode
  lead?: ReactNode
  /** Small words above the title, for a page inside something bigger. */
  kicker?: string
  icon?: IconDefinition
  actions?: ReactNode
  /** Something that belongs at the far end: a face, a balance, a number. */
  aside?: ReactNode
  /**
   * How much room the top of the page gets.
   *
   * `line` is one row: the mark, the name, the line about it and whatever
   * you do from here, all on the same baseline. Staw, on Polytoria: it is
   * "compact, its perfect", and the thing a signed-in page does not need
   * is a band announcing which page you are on to somebody who pressed the
   * link to get here. A page a stranger lands on still opens with a
   * statement; a page you use every day opens with the page.
   */
  tone?: 'plain' | 'panel' | 'line'
  className?: string
}) {
  if (tone === 'line') {
    return (
      <header className={cn('flex flex-wrap items-center gap-x-3 gap-y-2', className)}>
        {/* The mark, bare. Staw: "you dont have to put icons into
            circles/squares when its in a title btw" - a tile around it
            makes the mark a control sitting next to the name rather than
            part of it. */}
        <h1 className="flex min-w-0 items-center gap-2.5 font-display text-2xl font-extrabold leading-none sm:text-3xl">
          {icon && <Glyph icon={icon} className="shrink-0 text-brand-bright" />}
          {title}
        </h1>
        {/* The line about the page sits beside the name rather than under
            it, and goes first when the row has to wrap: on a phone a
            sentence between a title and the thing it titles is the band
            all over again. */}
        {lead && (
          <p className="hidden min-w-0 flex-1 truncate text-sm text-muted lg:block">{lead}</p>
        )}
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
          {actions}
          {aside}
        </div>
      </header>
    )
  }

  const inner = (
    <div className="relative flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {/*
         * The kicker is a tag pinned on, not a line of small caps.
         *
         * It is the same thing the At Kobblon panels wear - a pill that
         * leans a degree and a half - so a signed-in page and a page
         * about Kobblon are plainly the same website.
         */}
        {kicker && (
          <p
            className="inline-flex items-center gap-2 rounded-full border-2 border-ink-line bg-ink-raised px-3 py-1 font-display text-[0.7rem] font-extrabold uppercase tracking-[0.2em] text-muted"
            style={{ transform: 'rotate(-1.5deg)' }}
          >
            {icon && <Glyph icon={icon} className="text-brand-bright" />}
            {kicker}
          </p>
        )}
        <h1
          className={cn(
            'font-display font-extrabold leading-[0.95]',
            tone === 'panel' ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl',
            kicker && 'mt-2.5',
          )}
        >
          {title}
        </h1>
        {lead && (
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">{lead}</p>
        )}
        {actions && <div className="mt-3.5 flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {aside}
    </div>
  )

  if (tone === 'plain') return <header className={className}>{inner}</header>

  return (
    <header
      className={cn(
        'kob-face relative overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-card p-4 sm:p-8',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 -top-28 h-72 w-72 rounded-full bg-brand/20 blur-3xl"
      />
      {inner}
    </header>
  )
}
