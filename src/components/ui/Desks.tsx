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
    <div className={className}>
      {/*
        * The tab row, which is what Staw asked for by pointing at the
        * Worlds page: "soo all of these things - i want them to be like
        * in the last screenshot basically."
        *
        * It was a row of red pills that lifted on hover. These are
        * `Folder`'s tabs, the same geometry and the same colours: a
        * stroke on three sides, no stroke on the side facing the panel,
        * the panel's own fill, and `z-10` so the panel's edge runs
        * behind the open one and its fill paints over it.
        *
        * `items-end` so a tab that wraps still sits on the panel, and
        * the row scrolls rather than wrapping away from it.
        */}
      <nav aria-label={label} className="flex items-end gap-1 overflow-x-auto kob-scroll">
        {desks.map((one) => {
          const on = one.key === at
          return (
            <button
              key={one.key}
              type="button"
              onClick={() => go(one.key)}
              aria-pressed={on}
              className={cn(
                'relative z-10 inline-flex shrink-0 items-center gap-2 rounded-t-xl border-2 border-b-0 px-4 py-2',
                'text-sm font-bold transition-colors',
                on
                  ? 'border-ink-line bg-ink-card text-white'
                  : 'border-transparent text-white/45 hover:text-white',
              )}
            >
              {(one.icon || one.ours) && (
                <span className="text-xs">
                  {one.ours && !one.icon
                    ? <Icon name={one.ours} tone="currentColor" className="w-3.5" />
                    : one.icon && <Glyph icon={one.icon} name={one.ours} />}
                </span>
              )}
              {one.label}
              {one.tag != null && (
                <span className={cn(
                  'rounded-md px-1.5 text-xs tabular-nums',
                  on ? 'bg-brand/20 text-brand-bright' : 'text-white/35',
                )}>
                  {one.tag}
                </span>
              )}
            </button>
          )
        })}
        {aside && <span className="ml-auto shrink-0">{aside}</span>}
      </nav>

      {/*
        * The panel the tabs attach to.
        *
        * The fake stack that used to sit here - two cards peeking out
        * below, drawn to hint there was more than what was on screen -
        * is gone. The tabs name every desk outright, so the hint was
        * answering a question nobody still has, and two half-cards
        * under a real panel is just an edge that does not line up.
        *
        * `-mt-[2px]` and the flat top are what close the shape: the
        * panel keeps a full stroke and the open tab paints over the two
        * pixels of it that would otherwise cut across.
        */}
      {/*
        * `!` on the pull, and it is not decoration.
        *
        * Every one of these panels sits in a parent with `space-y-*`,
        * which sets `margin-top` on each child through a selector with
        * more weight than a plain utility - and `cn` here is a join
        * with no tailwind-merge, so nothing drops the loser. The panel
        * kept the parent's gap, the tab floated two to twelve pixels
        * above it, and Staw: "theres clearly a space between the frame
        * & the tabs".
        *
        * Braces. Without them this is not a comment at all: a bare
        * block comment among JSX children is text, and React printed
        * the whole paragraph across the top of the Create page.
        */}
      <div className="relative !-mt-[2px] kob-cut rounded-t-none border-2 border-ink-line bg-ink-card p-3.5">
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
