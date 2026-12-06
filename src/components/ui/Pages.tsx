import { Glyph } from '@/components/brand/Glyph'
import {
  faAngleDoubleLeft, faAngleDoubleRight, faChevronLeft, faChevronRight,
} from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'

/**
 * Which page of how many, as a row you can press.
 *
 * Staw asked for it as a design system piece - "one design that u can use
 * whenever you need it" - rather than as a thing on one page. So it lives
 * here with the rest of the kit, takes a number and hands one back, and
 * knows nothing about addresses, routers or what is being paged. The caller
 * owns the URL; this owns the row.
 *
 * It is the tray every other row of small controls on this site is: one
 * moulded block with cells inside it and the current one in Kobblon blue.
 * That is the same shape as the reference Staw sent and the same shape as
 * `Tabs`, which matters more - a second idea of what a row of buttons looks
 * like is how a design system stops being one.
 *
 * **A total is optional and the row is honest about not having one.** Some
 * things on this platform know how many pages there are and some only know
 * whether another one exists, because counting is a second query. With a
 * total it draws numbers, the ends, and the gaps. Without, it draws the
 * page you are on between two arrows and no last button, because there is
 * no last to go to. A greyed-out button that would work if we had bothered
 * to count is a lie about the page.
 */
export function Pages({
  page, pages, more, onGo, label = 'Pages', size = 'md', className,
}: {
  /** Which page, counted from zero, because every caller's array is. */
  page: number
  /** How many there are. Left out when nothing has counted them. */
  pages?: number | null
  /**
   * Whether a further page exists. Only read when `pages` is not given -
   * with a total, having a next page is arithmetic.
   */
  more?: boolean
  onGo: (page: number) => void
  /** What this row pages, for anybody not looking at it. */
  label?: string
  size?: 'sm' | 'md'
  className?: string
}) {
  const known = typeof pages === 'number' && pages > 0
  const last = known ? pages - 1 : null
  const canBack = page > 0
  const canOn = known ? page < pages - 1 : !!more

  /* Nothing to page. One page is not a pager, it is a row of one button
     saying "1", which tells nobody anything. */
  if (!canBack && !canOn) return null

  const cell = size === 'sm' ? 'h-7 min-w-[1.75rem] text-xs' : 'h-9 min-w-[2.25rem] text-sm'

  return (
    <nav
      aria-label={label}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-xl border-2 border-b-4 border-ink-line bg-ink-card p-1',
        className,
      )}
    >
      {known && (
        <Step
          icon={faAngleDoubleLeft}
          label="First page"
          cell={cell}
          off={!canBack}
          onPress={() => onGo(0)}
        />
      )}
      <Step
        icon={faChevronLeft}
        label="Previous page"
        cell={cell}
        off={!canBack}
        onPress={() => onGo(page - 1)}
      />

      {known
        ? windowOf(page, pages as number).map((which, i) => (
            which === null ? (
              /* A gap, not a button. Pressing "…" is a guess about which
                 page somebody wanted. */
              <span
                key={`gap-${i}`}
                aria-hidden="true"
                className={cn('grid place-items-center px-1 font-bold text-white/25', cell)}
              >
                …
              </span>
            ) : (
              <button
                key={which}
                type="button"
                aria-label={`Page ${which + 1}`}
                aria-current={which === page ? 'page' : undefined}
                onClick={() => onGo(which)}
                className={cn(
                  'grid place-items-center rounded-lg px-2 font-bold tabular-nums transition-colors',
                  cell,
                  which === page
                    ? 'bg-brand text-onbrand'
                    : 'text-white/60 hover:bg-ink-hover hover:text-white',
                )}
              >
                {which + 1}
              </button>
            )
          ))
        : (
          /* No total, so the one number anybody can be told is this one. */
          <span
            aria-current="page"
            className={cn(
              'grid place-items-center rounded-lg bg-brand px-2 font-bold tabular-nums text-onbrand',
              cell,
            )}
          >
            {page + 1}
          </span>
        )}

      <Step
        icon={faChevronRight}
        label="Next page"
        cell={cell}
        off={!canOn}
        onPress={() => onGo(page + 1)}
      />
      {known && (
        <Step
          icon={faAngleDoubleRight}
          label="Last page"
          cell={cell}
          off={!canOn}
          onPress={() => onGo(last as number)}
        />
      )}
    </nav>
  )
}

/** One arrow. Disabled rather than hidden, so the row never changes width. */
function Step({ icon, label, cell, off, onPress }: {
  icon: typeof faChevronLeft
  label: string
  cell: string
  off: boolean
  onPress: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={off}
      onClick={onPress}
      className={cn(
        'grid place-items-center rounded-lg px-2 transition-colors',
        cell,
        off
          ? 'cursor-not-allowed text-white/15'
          : 'text-white/60 hover:bg-ink-hover hover:text-white',
      )}
    >
      <Glyph icon={icon} className="text-xs" />
    </button>
  )
}

/**
 * Which numbers to draw, and where the gaps go.
 *
 * Seven cells at most: the first, the last, the three around where you are,
 * and a gap on either side where pages have been left out. A row that grows
 * with the number of pages is a row that is fine at nine and unusable at
 * ninety, which is the whole reason this is a function rather than a loop
 * from one to `pages`.
 *
 * `null` is a gap. It is returned rather than worked out by the caller so
 * that the rule lives in one place and can be read.
 */
export function windowOf(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i)

  const near = [page - 1, page, page + 1].filter((i) => i > 0 && i < pages - 1)
  /* Pinned to five numbers at the ends, so the row does not shrink when you
     are on page one and grow in the middle. */
  const shown = new Set<number>([0, pages - 1, ...near])
  if (page <= 2) [1, 2, 3].forEach((i) => shown.add(i))
  if (page >= pages - 3) [pages - 2, pages - 3, pages - 4].forEach((i) => shown.add(i))

  const sorted = [...shown].filter((i) => i >= 0 && i < pages).sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((which, i) => {
    const gap = i ? which - sorted[i - 1] : 1
    /* A gap of exactly one page is drawn as that page. An ellipsis
       standing in for a single number is a cell that hides less than it
       costs, and "1 … 3" asks somebody to work out that the missing one
       is 2. */
    if (gap === 2) out.push(which - 1)
    else if (gap > 2) out.push(null)
    out.push(which)
  })
  return out
}
