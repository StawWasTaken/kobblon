/*
 * One row of the Catalog's front page.
 *
 * Staw, scrapping the last two attempts: "the catalog page is a mess we
 * need to restart it from scratch we want an item of the day, a
 * completely mixed items (full catalog) and a part with free stuff and
 * a part with new stuff and a part with recommended and the categories
 * should be fixed cuz its a mess, i just hate it so much".
 *
 * So the page is five named parts in a fixed order and nothing else.
 * This is the piece that draws one of them: a heading you can press and
 * a line of real cards under it.
 */
import { cn } from '@/lib/cn'
import { faAngleRight } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Skeleton } from '@/components/ui/States'
import type { AvatarItem } from '@/types/db'

export function ShelfRow({ title, tabs, items, loading, onOpen, card, empty }: {
  title: string
  /**
   * Several shelves sharing one strip, instead of one strip each.
   *
   * Staw crossed out the stack of rows: "its taking too much space
   * while it could be shrunk", and the three were 316px each for what
   * is the same shape three times over. One heading row and one strip
   * says as much in a third of the page.
   *
   * The labels switch what the strip holds. `title` is still what the
   * open-in-full chevron acts on, so a tabbed strip behaves like the
   * plain one it replaced.
   */
  tabs?: { label: string; on: boolean; onClick: () => void }[]
  items: AvatarItem[]
  loading: boolean
  /** Where the heading goes. Left out for a part with nothing behind it. */
  onOpen?: () => void
  card: (item: AvatarItem) => React.ReactNode
  /** Said when the part is empty, instead of the part vanishing. */
  empty: string
}) {
  const head = (
    <>
      <h2 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted transition-colors group-hover:text-white">
        {title}
      </h2>
      {onOpen && (
        <Glyph
          icon={faAngleRight}
          className="text-xs text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-white"
        />
      )}
    </>
  )

  return (
    <section>
      {tabs && tabs.length ? (
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            {tabs.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={tab.onClick}
                aria-pressed={tab.on}
                className={cn(
                  'font-display text-tiny font-extrabold uppercase tracking-[0.16em] transition-colors',
                  tab.on ? 'text-white' : 'text-muted hover:text-white/70',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {onOpen && (
            <button
              type="button"
              onClick={onOpen}
              className="group flex shrink-0 items-baseline gap-1 text-tiny font-bold text-muted
                         transition-colors hover:text-white"
            >
              See all
              <Glyph
                icon={faAngleRight}
                className="text-xs transition-transform group-hover:translate-x-0.5"
              />
            </button>
          )}
        </div>
      ) : onOpen ? (
        <button type="button" onClick={onOpen} className="group mb-2.5 flex items-baseline gap-1.5 text-left">
          {head}
        </button>
      ) : (
        <div className="group mb-2.5 flex items-baseline gap-1.5">{head}</div>
      )}

      {loading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-[9.5rem] shrink-0 rounded-xl sm:w-[11rem]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        /*
         * A part that is empty says so rather than disappearing.
         *
         * The last build dropped empty rows, and on a shop with nothing
         * in it that left the whole page blank - which is exactly the
         * state a new Kobblon is in. A named part with one quiet line
         * under it is a shop that is open and empty. No part, and the
         * page looks broken.
         */
        <p className="py-3 text-sm text-muted">{empty}</p>
      ) : (
        /* The scroller the homepage uses for Worlds, so a row of things
           to buy and a row of things to play are one shape. */
        <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1 kob-scroll">
          {items.map((item) => (
            <div key={item.id} className="w-[9.5rem] shrink-0 sm:w-[11rem]">
              {card(item)}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
