/*
 * The market in a limited: what it is going for, who is selling one, and the
 * way to put yours up.
 *
 * Staw: "people who own limited items can resell them and affect the average
 * price too". Only a limited has a market, and that is the point of one - a
 * thing you can still buy from its maker has a price, and the shop never runs
 * out. A limited closes, and from then on the only way to get one is from
 * somebody who has one, which is where a price that moves comes from.
 *
 * The copy moves when it sells - you give up yours and the buyer gets it, so
 * the supply stays what Kobblon minted and the average stays worth reading.
 * Every number here is the database's; the average is of sales, not of hopes.
 *
 * Drawn the way the rest of the item page is now: a card with pressed tiles
 * and the house's gold on the market, since gold is where a closed limited is
 * bought.
 */
import { useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faArrowTrendUp, faTag } from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Avatar } from '@/components/ui/Avatar'
import { NameMarks } from '@/components/brand/Verified'
import { Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAsync } from '@/hooks/useAsync'
import { CurrencyMark } from '@/components/brand/Currency'
import { BuyButton } from '@/components/money/BuyButton'
import { FactGrid, FactTile } from '@/components/catalog/ItemSkin'
import { LineGraph } from '@/components/ui/Graph'
import {
  resalePrices, resaleOffers, listResale, cancelResale, buyResale,
  resaleHistory, type ResalePoint,
} from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

export function Resale({
  itemId, original, owned, canTrade, cheapestId, onChanged, className, bare,
}: {
  /** Inside a folder, which already draws the panel and names the tab. */
  bare?: boolean
  itemId: string
  /**
   * What Kobblon charged for it while it was on sale. The market's line
   * starts here - it is where every one of these prices came from, and
   * without it a chart of resales has no idea whether the thing has gone
   * up or down.
   */
  original?: number | null
  /** Whether this person has one to sell. */
  owned: boolean
  /** Signed in and not a guest; the server decides for real. */
  canTrade: boolean
  /** The offer the page's gold Buy button takes - marked here to match. */
  cheapestId?: string
  onChanged: () => void
  className?: string
}) {
  const say = useToast()
  const prices = useAsync(async () => resalePrices(itemId), [itemId])
  const offers = useAsync(async () => resaleOffers(itemId), [itemId])
  const history = useAsync(async () => resaleHistory(itemId), [itemId])

  const [asking, setAsking] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const mine = (offers.data ?? []).find((one) => one.mine)

  const run = async (what: string, doIt: () => Promise<unknown>, said: string) => {
    setBusy(what)
    try {
      await doIt()
      say(said, 'success')
      prices.reload()
      offers.reload()
      history.reload()
      onChanged()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const gold = (value: number) => (
    <span className="inline-flex items-baseline gap-1 text-gem-bright">
      <CurrencyMark />{formatCount(value)}
    </span>
  )

  const Shell = bare
    ? ({ children }: { children: React.ReactNode }) =>
      <div className={cn('space-y-4', className)}>{children}</div>
    : ({ children }: { children: React.ReactNode }) =>
      <Card className={cn('kob-face space-y-4 p-4', className)}>{children}</Card>

  return (
    <Shell>
      <div className="flex items-center justify-between gap-2">
        {/* The tab already says "Market", so the heading would be the
            word twice, six pixels apart. */}
        {!bare && (
          <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
            <Glyph icon={faArrowTrendUp} className="text-gem-bright" />
            The market
          </h2>
        )}
        <span className="text-xs font-bold text-muted">
          {formatCount(prices.data?.sold ?? 0)} sold
        </span>
      </div>

      {/*
       * Two halves, side by side: what the market has done on the left,
       * who is actually selling one on the right.
       *
       * Staw: "i want it to be separated in two like one on each side is
       * graph/ resellers". They answer different questions - the left is
       * whether this is a good moment, the right is who you would be
       * buying from - and stacked in one column the shape of the market
       * pushed the only buyable thing on the card below the fold.
       */}
      {/*
        * Side by side on its own page, stacked inside the item card.
        *
        * `bare` means this is a tab in the column beside the picture,
        * which is about 576 pixels, so two of these are 280 each: a
        * price chart and a sell form crushed into a phone's width on a
        * desktop. The two-sides split is right where there is a page
        * to split.
        */}
      <div className={cn('grid gap-4', !bare && 'lg:grid-cols-2 lg:gap-5')}>
        <div className={cn('space-y-4', !bare && 'lg:border-r-2 lg:border-ink-line lg:pr-5')}>
          {/*
            * How it has moved since Kobblon stopped selling it.
            *
            * Staw: "i want a graphic of the original price as the starter
            * and then the cheapest and most expensive it gets everytime
            * someone puts a resell", and then: the console's own chart,
            * the one the staff centre's economy page uses. So it is
            * `LineGraph` rather than a second chart of this project's own
            * - three lines over the same days, the house price among them
            * so every number is read against what Kobblon charged.
            *
            * That chart's y axis always includes zero, which flattens a
            * market that has wandered between 380 and 610. It is the price
            * of one chart instead of two, and one chart is what was asked
            * for.
            *
            * Not drawn for a market with nothing in it: two points, one of
            * them the starting price, is a chart that says less than the
            * sentence under it.
            */}
          {history.loading ? <Skeleton className="h-48" /> : history.data?.length ? (
            <MarketGraph points={history.data} original={original ?? null} />
          ) : (
            <p className="kob-face kob-cut border-2 border-ink-line bg-ink-raised px-3 py-4 text-center text-sm text-muted">
              No market yet! Put one up and draw the first line.
            </p>
          )}

          {/* What it is going for, as the same tiles the facts use. */}
          {prices.loading ? <Skeleton className="h-16" /> : (
            <FactGrid one={bare}>
              <FactTile
                label="Cheapest now"
                value={prices.data?.cheapest ? gold(prices.data.cheapest) : 'Nobody selling'}
              />
              <FactTile
                label="Worth, on average"
                value={prices.data?.average
                  ? <span className="inline-flex items-baseline gap-1"><CurrencyMark />{formatCount(prices.data.average)}</span>
                  : 'None sold yet'}
              />
            </FactGrid>
          )}
        </div>

        <div className="space-y-4">
          {/* Yours to put up, or to take back. */}
          {owned && canTrade && (
            mine ? (
              <div className="flex flex-wrap items-center gap-2 kob-face kob-cut border-2 border-gem/40 bg-gem/[0.07] p-2.5 text-sm">
                <Glyph icon={faTag} className="text-gem-bright" />
                <span>Yours is up for {gold(mine.price)}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  loading={busy === 'cancel'}
                  onClick={() => void run('cancel', () => cancelResale(mine.id), 'Taken back.')}
                >
                  Take it back
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-2">
                <Input
                  label="Sell yours for"
                  type="number"
                  min={1}
                  value={asking}
                  onChange={(e) => setAsking(e.target.value)}
                  className="w-36"
                />
                <Button
                  variant="gem"
                  icon={faTag}
                  loading={busy === 'list'}
                  disabled={!asking || Number(asking) < 1}
                  onClick={() => void run('list', async () => {
                    await listResale(itemId, Math.round(Number(asking)))
                    setAsking('')
                  }, 'It is up for sale.')}
                >
                  Sell it
                </Button>
              </div>
            )
          )}

          <p className="text-mini font-extrabold uppercase tracking-wide text-muted">
            Who is selling one
          </p>

          {/* Everybody selling one, cheapest first. */}
          {offers.loading ? <Skeleton className="h-16" /> : !offers.data?.length ? (
            <p className="text-sm text-muted">
              Nobody is selling one! First to list it names the price.
            </p>
          ) : (
            <ul className="space-y-2">
              {offers.data.map((offer) => {
                const best = offer.id === cheapestId
                return (
                  <li
                    key={offer.id}
                    className={cn(
                      'flex items-center gap-3 kob-face kob-cut border-2 bg-ink-raised px-3 py-2.5',
                      best ? 'border-gem/50' : 'border-ink-line',
                    )}
                  >
                    <Avatar personId={offer.seller_id} name={offer.seller_display_name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold">
                          {offer.mine ? 'You' : offer.seller_display_name}
                        </span>
                        {!offer.mine && (
                          <NameMarks id={offer.seller_id} username={offer.seller_username} className="text-mini" />
                        )}
                        {best && (
                          <span className="shrink-0 rounded-md bg-gem/20 px-1.5 text-mini font-extrabold uppercase tracking-wide text-gem-bright">
                            Cheapest
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-muted">{gold(offer.price)}</span>
                    </span>
                    {offer.mine ? (
                      <span className="shrink-0 text-xs font-bold text-muted">Yours</span>
                    ) : (
                      <BuyButton
                        size="sm"
                        variant={best ? 'gem' : 'subtle'}
                        price={offer.price}
                        loading={busy === offer.id}
                        disabled={!canTrade || owned}
                        onClick={() => void run(offer.id, () => buyResale(offer.id), 'It is yours.')}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

    </Shell>
  )
}

/**
 * The market as a shape, drawn by the console's own chart.
 *
 * Staw: "for the graph i want it to be the same design used in the economy
 * page on the staff center". So this is `LineGraph` with three series
 * rather than a second charting style living in the Catalog: the same
 * grid, the same gradient under each line, the same hover rule and the
 * same readout under it.
 *
 * The three lines, and why each is one:
 *
 *  - **Cheapest** and **Dearest** are running figures - the lowest and
 *    highest anybody had asked by that point - so reading a day tells you
 *    what was true then rather than what happened to be listed that
 *    morning.
 *  - **Kobblon asked** is flat, and that is the point. Every number on
 *    this chart is somebody's opinion of that one, and a line is easier to
 *    read a price against than a legend is.
 *
 * The market starts at the house price: that is where every copy came
 * from, so it is the first point of all three lines rather than only a
 * rule behind them.
 */
export function MarketGraph({ points, original }: { points: ResalePoint[]; original: number | null }) {
  const started = original != null
  const cheap = started ? [original, ...points.map((one) => one.cheapest)] : points.map((one) => one.cheapest)
  const dear = started ? [original, ...points.map((one) => one.dearest)] : points.map((one) => one.dearest)

  const when = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  const labels = [
    ...(started ? ['On sale'] : []),
    ...points.map((one) => when(one.at)),
  ]

  return (
    <LineGraph
      labels={labels}
      height={160}
      series={[
        /* First, so the gold is drawn over it rather than under: this is
           the line the other two are read against, not a third reading.
           And no wash under it, which would put a grey sheet over the
           market it exists to be compared with. */
        ...(started
          ? [{
              label: 'Kobblon asked',
              values: cheap.map(() => original),
              tone: 'text-white/45',
              summary: 'last' as const,
              fill: false,
            }]
          : []),
        /* `summary: 'last'` on all of them: these are prices, and adding
           up thirty days of the same asking price gives a number that
           means nothing - the same reason the console's balances use it. */
        { label: 'Cheapest', values: cheap, tone: 'text-gem-bright', summary: 'last' as const },
        { label: 'Dearest', values: dear, tone: 'text-gem/70', summary: 'last' as const },
      ]}
    />
  )
}
