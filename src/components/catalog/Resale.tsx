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
import {
  resalePrices, resaleOffers, listResale, cancelResale, buyResale,
  resaleHistory, type ResalePoint,
} from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

export function Resale({
  itemId, original, owned, canTrade, cheapestId, onChanged, className,
}: {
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

  return (
    <Card className={cn('kob-face space-y-4 p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
          <Glyph icon={faArrowTrendUp} className="text-gem-bright" />
          The market
        </h2>
        <span className="text-xs font-bold text-muted">
          {formatCount(prices.data?.sold ?? 0)} sold
        </span>
      </div>

      {/*
        * How it has moved since Kobblon stopped selling it.
        *
        * Staw: "i want a graphic of the original price as the starter and
        * then the cheapest and most expensive it gets everytime someone
        * puts a resell". So the line begins at the house price and every
        * listing after it is a step.
        *
        * Not drawn for a market with nothing in it: two points, one of
        * them the starting price, is a chart that says less than the
        * sentence under it.
        */}
      {!history.loading && !!history.data?.length && (
        <MarketGraph points={history.data} original={original ?? null} />
      )}

      {/* What it is going for, as the same tiles the facts use. */}
      {prices.loading ? <Skeleton className="h-16" /> : (
        <FactGrid>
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

      {/* Yours to put up, or to take back. */}
      {owned && canTrade && (
        mine ? (
          <div className="flex flex-wrap items-center gap-2 kob-face kob-cut border-2 border-b-4 border-gem/40 bg-gem/[0.07] p-2.5 text-sm">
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

      {/* Everybody selling one, cheapest first. */}
      {offers.loading ? <Skeleton className="h-16" /> : !offers.data?.length ? (
        <p className="text-sm text-muted">Nobody is selling one right now.</p>
      ) : (
        <ul className="space-y-2">
          {offers.data.map((offer) => {
            const best = offer.id === cheapestId
            return (
              <li
                key={offer.id}
                className={cn(
                  'flex items-center gap-3 kob-face kob-cut border-2 border-b-4 bg-ink-raised px-3 py-2.5',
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
    </Card>
  )
}


/**
 * The market as a shape: where it started, and the band it has moved in.
 *
 * Drawn by hand rather than with the console's `LineGraph`, for one
 * reason: that one's y axis always includes zero, which is right for an
 * amount of money that moved and wrong for a price. A limited that has
 * wandered between 380 and 610 is a flat line against a zero floor, and
 * the whole point of this is the wandering.
 *
 * Two lines and the band between them: the cheapest anybody has asked,
 * and the dearest, each a running figure so a point says what was true
 * then. The house price is a dashed rule across it, because every one of
 * these numbers is somebody's opinion of that one.
 */
export function MarketGraph({ points, original }: { points: ResalePoint[]; original: number | null }) {
  const low = points.map((one) => one.cheapest)
  const high = points.map((one) => one.dearest)

  /* The starting price is a point on the line, not just a rule behind it:
     the market began there. */
  const cheap = original != null ? [original, ...low] : low
  const dear = original != null ? [original, ...high] : high

  const all = [...cheap, ...dear, ...(original != null ? [original] : [])]
  const top = Math.max(...all)
  const bottom = Math.min(...all)
  /* A tenth of the range above and below, so a line never runs along the
     edge of its own box, and a flat market still has somewhere to sit. */
  const pad = Math.max(1, (top - bottom) * 0.12)
  const hi = top + pad
  const lo = Math.max(0, bottom - pad)

  const W = 100
  const H = 38
  const x = (i: number, n: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W)
  const y = (v: number) => H - ((v - lo) / Math.max(1, hi - lo)) * H

  const path = (values: number[]) => values
    .map((v, i) => `${i ? 'L' : 'M'}${x(i, values.length).toFixed(2)} ${y(v).toFixed(2)}`)
    .join(' ')

  const band = [
    ...dear.map((v, i) => `${i ? 'L' : 'M'}${x(i, dear.length).toFixed(2)} ${y(v).toFixed(2)}`),
    ...cheap.map((_, i) => {
      const back = cheap.length - 1 - i
      return `L${x(back, cheap.length).toFixed(2)} ${y(cheap[back]).toFixed(2)}`
    }),
    'Z',
  ].join(' ')

  const when = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

  return (
    <div className="kob-face kob-cut border-2 border-b-4 border-ink-line bg-ink-raised p-3">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-mini font-bold">
        {original != null && (
          <span className="flex items-center gap-1.5 text-muted">
            <span aria-hidden className="inline-block h-px w-3 border-t-2 border-dashed border-white/40" />
            Kobblon asked <CurrencyMark />{formatCount(original)}
          </span>
        )}
        <span className="flex items-center gap-1.5 text-gem-bright">
          <span aria-hidden className="inline-block h-0.5 w-3 rounded bg-gem-bright" />
          Cheapest
        </span>
        <span className="flex items-center gap-1.5 text-gem/70">
          <span aria-hidden className="inline-block h-0.5 w-3 rounded bg-gem/70" />
          Dearest
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`The market: cheapest ${cheap[cheap.length - 1]}, dearest ${dear[dear.length - 1]}`}
        className="h-28 w-full overflow-visible"
      >
        <path d={band} className="fill-gem/10" />
        {original != null && (
          <line
            x1="0" x2={W} y1={y(original)} y2={y(original)}
            className="stroke-white/30"
            strokeWidth="0.4"
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
          />
        )}
        <path
          d={path(dear)}
          fill="none"
          className="stroke-gem/70"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={path(cheap)}
          fill="none"
          className="stroke-gem-bright"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="mt-1.5 flex items-center justify-between text-mini text-muted">
        <span>{original != null ? 'On sale' : when(points[0].at)}</span>
        <span>{when(points[points.length - 1].at)}</span>
      </div>
    </div>
  )
}
