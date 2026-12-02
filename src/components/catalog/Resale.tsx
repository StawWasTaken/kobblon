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
} from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

export function Resale({ itemId, owned, canTrade, cheapestId, onChanged, className }: {
  itemId: string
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
