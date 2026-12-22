/*
 * The Catalog's front page: the shelves themselves.
 *
 * Staw, for the fourth time on this kind of page: "you still didnt
 * redesign the catalog page's layout". He was right, and the fault was
 * the same one as the Creator Hub. Restyling the blocks is not changing
 * what the page is.
 *
 * What it was: a hero, three panes of text rows, a strip of
 * recommendations, a shelf heading, five narrowing controls, and the
 * whole "Everything" grid, in one column. Six blocks and four different
 * ways of showing the same merchandise, stacked. You met the controls
 * before you met a single thing you could buy.
 *
 * What it is: rows of real things. One row per shelf, each with its name
 * and a way in. A shop shows you the shop.
 *
 * The rule it follows is the Hub's, and it is the one worth keeping:
 * **the front page is the doors, and the controls live inside the
 * room.** Narrowing by price, creator and kind is a thing you do once
 * you are looking at Shirts. On the way in it is six questions nobody
 * has yet.
 */
import { faAngleRight } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Skeleton } from '@/components/ui/States'
import { ShelfCard } from '@/components/catalog/CatalogShelf'
import type { AvatarItem } from '@/types/db'
import type { CatalogSale } from '@/lib/api'

export type FrontRow = { value: string; label: string; items: AvatarItem[] }

function Row({ row, onOpen, card }: {
  row: FrontRow
  onOpen: (shelf: string) => void
  card: (item: AvatarItem) => React.ReactNode
}) {
  return (
    <section>
      <button
        type="button"
        onClick={() => onOpen(row.value)}
        className="group mb-2.5 flex items-baseline gap-1.5 text-left"
      >
        <h2 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted transition-colors group-hover:text-white">
          {row.label}
        </h2>
        <Glyph
          icon={faAngleRight}
          className="text-xs text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-white"
        />
      </button>

      {/*
        * The same scroller the homepage uses for Worlds, so a row of
        * things to buy and a row of things to play are the one shape.
        * The negative margin lets the first and last card sit under the
        * page's own padding rather than inside a second gutter.
        */}
      <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1 kob-scroll">
        {row.items.map((item) => (
          <div key={item.id} className="w-[9.5rem] shrink-0 sm:w-[11rem]">
            {card(item)}
          </div>
        ))}
      </div>
    </section>
  )
}

export function CatalogFront({ rows, loading, empty, onOpen, canTake, basket, busy, sale, onTake }: {
  rows: FrontRow[]
  loading: boolean
  /*
   * What a shop with nothing in it says.
   *
   * Required, not optional. Every row dropping out is exactly the case
   * a brand-new Kobblon is in, and the first build of this returned
   * `null` there - so the whole panel came up blank, with no heading,
   * no drawing and nothing to press. The old grid at least said
   * "Nothing on this shelf yet!". A redesign that loses the empty
   * state has made the quietest day on the platform look broken.
   */
  empty: React.ReactNode
  onOpen: (shelf: string) => void
  canTake: boolean
  basket: { id: string }[]
  busy: string | null
  sale: CatalogSale | null
  onTake: (item: AvatarItem) => void
}) {
  if (loading) {
    return (
      <div className="space-y-7">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i}>
            <Skeleton className="mb-2.5 h-3 w-28 rounded" />
            <div className="flex gap-3 overflow-hidden">
              {Array.from({ length: 7 }, (_, j) => (
                <Skeleton key={j} className="aspect-[3/4] w-[9.5rem] shrink-0 rounded-xl sm:w-[11rem]" />
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  /* A shelf nobody has filled yet is left out rather than drawn empty.
     An empty row is a promise of something to look at, broken. */
  const full = rows.filter((row) => row.items.length > 0)
  if (!full.length) return <>{empty}</>

  return (
    <div className="space-y-7">
      {full.map((row) => (
        <Row
          key={row.value}
          row={row}
          onOpen={onOpen}
          card={(item) => (
            <ShelfCard
              item={item}
              busy={busy === item.id}
              canTake={canTake}
              inBasket={basket.some((one) => one.id === item.id)}
              onTake={() => onTake(item)}
              sale={sale}
            />
          )}
        />
      ))}
    </div>
  )
}
