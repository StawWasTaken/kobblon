import { useState, type ReactNode } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Pages } from '@/components/ui/Pages'
import { usePaged } from '@/hooks/usePaged'
import { cn } from '@/lib/cn'

/*
 * One thing in front of you, and the rest stacked behind it.
 *
 * This is the piece Staw described rather than a tab bar somebody
 * happened to build: "we could make it so that suff can stack up together
 * and that u click on one to be able to bring it infront of u and modify
 * it". Three things make it that and not tabs:
 *
 *  - **The stack is drawn.** Behind the panel sit two thin cards, offset,
 *    so the page says out loud that there is more than this one. A tab
 *    bar says nothing about what it is hiding.
 *  - **It settles, it does not slide.** The desk that comes forward
 *    rises a few pixels and fades up over 180ms. The first draft of this
 *    slid twenty-eight pixels sideways in the direction you moved, and
 *    Staw was right about it: "im not asking for a school slides
 *    presentation either but i want a website thats aesthetical and
 *    pleasurable to interact with". A big directional sweep is a
 *    slideshow. A short settle is a thing arriving.
 *  - **Nothing is hidden.** Every desk keeps its name and its mark on
 *    screen the whole time. Staw is not asking for a drawer nobody finds,
 *    he is asking for one thing at a time.
 *
 * It is in `@/components/ui` and not in the Creator Hub, because the
 * density pass applies to the whole site and the applications import from
 * here.
 */

export type Desk = {
  /** What this desk is called in state and in the strip. */
  key: string
  label: string
  icon?: IconDefinition
  /** One of Staw's drawings, where there is one. */
  ours?: KobIcon
  /** A count or a word on the end of the name: "3", "4 left". */
  tag?: ReactNode
  /** What is on the desk. Only the chosen one is built. */
  body: ReactNode
}

export function Desks({ desks, value, onChange, aside, className, label = 'What to look at' }: {
  desks: Desk[]
  /** Uncontrolled when left out: the first desk starts in front. */
  value?: string
  onChange?: (key: string) => void
  /** Anything that belongs at the end of the strip. */
  aside?: ReactNode
  className?: string
  label?: string
}) {
  const [own, setOwn] = useState(desks[0]?.key ?? '')
  const at = value ?? own
  const index = Math.max(0, desks.findIndex((one) => one.key === at))

  const go = (key: string) => {
    if (key === at) return
    setOwn(key)
    onChange?.(key)
  }

  const here = desks[index]

  return (
    <div className={cn('space-y-3', className)}>
      <nav aria-label={label} className="flex flex-wrap items-center gap-2">
        {desks.map((one) => {
          const on = one.key === at
          return (
            <button
              key={one.key}
              type="button"
              onClick={() => go(one.key)}
              aria-pressed={on}
              className={cn(
                'kob-press inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border-2 border-b-4 px-3',
                'text-xs font-extrabold transition-all duration-150',
                on
                  ? 'border-forge-deep bg-forge text-on-art'
                  : 'border-ink-line bg-ink-card text-white/70 hover:-translate-y-0.5 hover:border-forge/50 hover:text-white',
              )}
            >
              {(one.icon || one.ours) && (
                <span className={cn('text-tiny transition-transform duration-150', on && 'scale-110')}>
                  {one.ours && !one.icon
                    ? <Icon name={one.ours} className="w-3.5" />
                    : one.icon && <Glyph icon={one.icon} name={one.ours} />}
                </span>
              )}
              {one.label}
              {one.tag != null && (
                <span className={cn(
                  'rounded-md px-1.5 py-px text-mini tabular-nums',
                  on ? 'bg-white/20 text-white' : 'bg-ink-hover text-muted',
                )}>
                  {one.tag}
                </span>
              )}
            </button>
          )
        })}
        {aside && <span className="ml-auto shrink-0">{aside}</span>}
      </nav>

      {/* The stack. Two cards peeking out behind the one in front, so the
          page shows that there is more than what is on it. They are
          `aria-hidden` because they are a drawing of the other desks, not
          a second way to reach them. */}
      <div className="relative">
        {desks.length > 1 && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-3 -bottom-1.5 h-4 kob-cut border-2 border-ink-line bg-ink-card/70"
            />
            {desks.length > 2 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 -bottom-3 h-4 kob-cut border-2 border-ink-line bg-ink-card/40"
              />
            )}
          </>
        )}

        {/* Keyed on the desk, so React builds a new node and the
            animation runs on every move rather than only the first. */}
        <div key={at} className="relative animate-pop-in">
          {here?.body}
        </div>
      </div>
    </div>
  )
}

/**
 * One row of a list, arriving a beat after the one above it.
 *
 * The stagger is the whole point: a list that appears all at once looks
 * loaded, a list that is dealt looks alive. Capped, because eighty rows
 * each a beat later is a page that takes four seconds to finish and
 * somebody waiting for the last one.
 */
export function Dealt({ at, children, className }: {
  /** Which one this is in the list. */
  at: number
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('animate-row-in', className)}
      style={{ animationDelay: `${Math.min(at, 12) * 35}ms` }}
    >
      {children}
    </div>
  )
}

/**
 * A list, in pages, without the caller holding the page.
 *
 * `usePaged` is a hook, so paging a list inside a page that already has
 * early returns means hoisting state to the top of a component that does
 * not otherwise care. That is how a Staff console with eight queues ends
 * up with none of them paged. This holds its own page, so adding one is
 * a wrapper and nothing else moves:
 *
 * ```tsx
 * <Paged rows={reports.data} per={20} label="Pages of reports">
 *   {(slice) => <Rows>{slice.map(…)}</Rows>}
 * </Paged>
 * ```
 */
export function Paged<T>({ rows, per = 20, label = 'Pages', size = 'sm', children }: {
  rows: T[]
  per?: number
  label?: string
  size?: 'sm' | 'md'
  children: (slice: T[]) => ReactNode
}) {
  const paged = usePaged(rows, per)
  return (
    <>
      {children(paged.slice)}
      {paged.pages > 1 && (
        <div className="flex justify-center border-t-2 border-ink-line p-2.5">
          <Pages page={paged.page} pages={paged.pages} onGo={paged.go} size={size} label={label} />
        </div>
      )}
    </>
  )
}
