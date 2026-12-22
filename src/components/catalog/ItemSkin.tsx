/*
 * The skin every Catalog item page wears.
 *
 * Staw: "reskin these pages actually ... applies to every kinds of these
 * pages" - every page the Catalog gives one thing: an accessory, a shirt, a
 * hair, a body part, an outfit. They were the same layout as each other
 * already (one builds the thing, the other uses it), so the skin is built
 * here once and both the item page and the outfit page wear it, rather than
 * each drifting its own way.
 *
 * What the reskin is, kept to a change of surface and not of shape:
 *
 *  - **The kind is a tag**, brand-tinted and pinned above the name, instead
 *    of a line of grey small-caps. It is the one word that says what sort of
 *    thing you are looking at, so it is drawn like a label and not like a
 *    caption.
 *  - **The price is its own block**, not the last row of a table. What a
 *    shop leads with is what it costs and the button to get it; burying the
 *    number under five facts read as a spec sheet with a price footnote.
 *  - **The facts are tiles**, two across, each a little pressed panel, rather
 *    than a divided list. The same facts, drawn as the moulded surfaces the
 *    rest of the platform is made of.
 *
 * Everything here is `kob-face` - the inset top light and faint wash that
 * turns a flat rectangle into something pressed out of plastic - because
 * that is the one thing the old panel did not have and the thing that makes
 * a reskin read as a reskin rather than a reshuffle.
 */
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faUsers } from '@fortawesome/free-solid-svg-icons'
import { CurrencyMark } from '@/components/brand/Currency'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/** The classes the viewer card on the left wears, shared so the two agree. */
export const viewerFrame = 'relative kob-face kob-cut-lg border-2 border-ink-line bg-ink-card'

/** The kind of thing, as a tag pinned above its name. */
export function KindTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center kob-cut border-2 border-b-[3px] border-brand/45 bg-brand/15 px-2.5 py-0.5 font-display text-tiny font-extrabold uppercase tracking-[0.14em] text-brand-bright">
      {children}
    </span>
  )
}

/** "By somebody", the one line of credit, drawn the same on every page. */
export function MakerLine({ to, name, community, children, className }: {
  to: string
  name: React.ReactNode
  /** A Community shop rather than a person: a different mark, same line. */
  community?: boolean
  /** The maker's marks, which each page reads its own way. */
  children?: React.ReactNode
  className?: string
}) {
  return (
    <Link
      to={to}
      className={cn('group inline-flex max-w-full items-center gap-2 text-sm text-white/75 transition-colors hover:text-white', className)}
    >
      <span className="text-muted">By</span>
      {community && <Glyph icon={faUsers} className="text-xs text-white/60" />}
      <span className="truncate font-semibold text-white/90 group-hover:text-brand-bright">{name}</span>
      {children}
    </Link>
  )
}

/**
 * The price, and the thing you do about it, as one block.
 *
 * The buttons come in as children because each page builds its own - a basket
 * beside the buy on an item, nothing beside it on an outfit, a "Closed" where
 * a limited has ended - and the block only owns the number and the word.
 */
export function PriceHero({
  now, was, free, notForSale, worth, original, resale, children,
}: {
  /** What it costs now, after any sale (or the cheapest reseller, on a resale). */
  now?: number
  /** The price before a sale, struck through when it is lower now. */
  was?: number
  /** On sale, for nothing. */
  free?: boolean
  /** Not on sale at all - an unlisted thing has no price, only a zero. */
  notForSale?: boolean
  /** What it has been going for - shown beside the buyable price on a resale. */
  worth?: number
  /**
   * What Kobblon charged while it was on sale, shown beside a resale
   * price. Staw: "we need the original price (set by kobblon) next to the
   * one in golden". A gold number on its own says nothing about whether
   * the thing has gone up or down, and that is the only question anybody
   * has about a closed limited.
   */
  original?: number | null
  /**
   * A closed limited, bought from a reseller rather than the shop. The block
   * goes gold, the label says so, and the price is the cheapest standing
   * offer rather than a price of the house's.
   */
  resale?: boolean
  children: React.ReactNode
}) {
  /*
   * The price is the first row of the facts table, not a box above it.
   *
   * Staw wanted this page nearer the shop he showed: a label down the
   * left, the value down the right, and the buy buttons directly under
   * the number in the same column - so the price reads as one of the
   * things known about the item rather than as a panel bolted over
   * them. The number keeps its size and the button keeps its green,
   * which is the Kobblon he asked to hold on to.
   *
   * A resale still recolours, but as the text rather than as a tinted
   * block: there is no block left to tint.
   */
  return (
    /*
     * The price on one line, the buttons on the next, both across the
     * whole frame.
     *
     * Staw: "the buttons wrongly placed". The price was a fact row -
     * a label down the left and a value column - so the buy button
     * started a third of the way in and ended wherever its words
     * stopped, floating in the middle of the panel. It is the thing
     * you press, so it gets the full width and the panel's own left
     * edge, like every other button on the site.
     */
    <div className="space-y-3 pb-3.5 sm:col-span-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className={cn(
          'shrink-0 text-xs',
          resale ? 'font-bold text-gem-bright' : 'text-muted',
        )}>
          {resale ? 'Resale' : 'Price'}
        </span>
      <div className="flex items-end gap-3">
        {notForSale ? (
          <span className="font-display text-lg font-extrabold text-white/70">Not for sale</span>
        ) : free ? (
          <span className="font-display text-xl font-extrabold text-space-bright">Free</span>
        ) : (
          <span className="flex items-baseline gap-2">
            {/* What it has been going for, quiet beside what you would pay. */}
            {original != null && (
              <span className="text-xs font-bold text-muted">
                was <CurrencyMark />{formatCount(original)}
              </span>
            )}
            {worth != null && (
              <span className="text-xs font-bold text-muted">
                worth <CurrencyMark />{formatCount(worth)}
              </span>
            )}
            {was != null && was > (now ?? 0) && (
              <span className="text-sm font-bold text-muted line-through">
                <CurrencyMark />{formatCount(was)}
              </span>
            )}
            <span className={cn(
              'inline-flex items-baseline gap-1 font-display text-2xl font-extrabold leading-none',
              resale ? 'text-gem-bright' : 'text-white',
            )}>
              <CurrencyMark />{formatCount(now ?? 0)}
            </span>
          </span>
        )}
      </div>
      </div>
      {/* The buttons, across the frame. */}
      {children}
    </div>
  )
}

/*
 * The facts, four across.
 *
 * Staw, holding a Catalog item next to a Creator Hub one: "id like to
 * make it more similar to the creator hub item page (cuz its simpler)
 * but keep all of the infos of catalog items".
 *
 * The difference between the two pages was never the information. It
 * was that every fact here wore a box - a cut corner, a two pixel edge
 * and a pressed face each - so five short facts drew five cards under a
 * price card, and the page read as a stack of containers with words in
 * them. The Hub page says the same things as a label and a value, four
 * to a line, with nothing round them.
 *
 * A box earns its edge by being a thing you can act on. "Type: Face" is
 * not, so it does not get one.
 *
 * Every fact is kept. Nothing was dropped to make this quieter, and
 * `wide` still exists for the long ones.
 */
export function FactGrid({ children, one }: {
  children: React.ReactNode
  /**
   * One column, for a narrow place.
   *
   * Two across is right beside the picture and wrong inside the
   * Market tab, which is a column of a column. `sm:` is the viewport,
   * not this box, so the grid had no way to know: "Cheapest now" and
   * "Worth, on average" went side by side in 280 pixels and spilled
   * out of the card. Staw: "wtf is this for the catalog item page".
   */
  one?: boolean
}) {
  /*
   * Two across, and tight.
   *
   * Staw: "the infos are taking too much space". One fact to a
   * full-width row meant five short answers - a code, a word, a date,
   * a number - each taking the whole width of the column and 44
   * pixels of height. None of them is long enough to want a line of
   * its own.
   *
   * The price keeps its own full-width row, because it is the one
   * that is acted on rather than read.
   */
  return (
    <dl className={cn(
      'grid grid-cols-1 gap-x-5 border-b-2 border-ink-line',
      !one && 'sm:grid-cols-2',
    )}>
      {children}
    </dl>
  )
}

/**
 * One fact: what it is called on the left, what it says on the right.
 *
 * `wide` works again. The grid is two across, so a fact with a long
 * answer can take the pair.
 */
export function FactTile({ label, value, children, wide }: {
  label: string
  value?: React.ReactNode
  /** Anything that belongs in the value column under the value: the buy
      buttons on the price row, and nothing else so far. */
  children?: React.ReactNode
  wide?: boolean
}) {
  return (
    <div className={cn(
      'flex items-baseline justify-between gap-3 border-t border-ink-line/60 py-1.5',
      wide && 'sm:col-span-2',
    )}>
      <dt className="shrink-0 text-xs text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-bold">
        {value}
        {children}
      </dd>
    </div>
  )
}
