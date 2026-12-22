import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { faBolt, faClock, faGift, faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { WornPicture } from '@/components/catalog/WornPicture'
import { CurrencyMark } from '@/components/brand/Currency'
import { BuyButton } from '@/components/money/BuyButton'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/States'
import { formatCount } from '@/lib/format'
import { avatarTag } from '@/lib/kinds'
import type { AvatarItem } from '@/types/db'
import type { DailyItem } from '@/lib/api'
import { cn } from '@/lib/cn'

/** What is left of today, as a clock. */
function useCountdown(until: string) {
  const [left, setLeft] = useState(() => Math.max(0, +new Date(until) - Date.now()))

  /*
   * Re-armed on `until` rather than started once. The deal rolls over at
   * midnight, and a timer holding yesterday's end time counts down past
   * zero for ever - the trap this project keeps falling into, in its
   * smallest possible form.
   */
  useEffect(() => {
    setLeft(Math.max(0, +new Date(until) - Date.now()))
    const tick = window.setInterval(() => {
      setLeft(Math.max(0, +new Date(until) - Date.now()))
    }, 1000)
    return () => window.clearInterval(tick)
  }, [until])

  const s = Math.floor(left / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
}

/**
 * One pane of the window.
 *
 * All three are the same block with the same head, so the band reads as one
 * thing with three compartments rather than three cards that happen to be
 * in a row. The first is taller on a wide screen because it is the one with
 * something to do in it.
 */
function Pane({ icon, title, tone = 'plain', children, className }: {
  icon: typeof faBolt
  title: string
  tone?: 'plain' | 'ours'
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn(
      'flex min-w-0 flex-col kob-face kob-cut-lg border-2 p-3.5',
      tone === 'ours' ? 'border-brand/50 bg-brand/[0.09]' : 'border-ink-line bg-ink-card',
      className,
    )}>
      <p className={cn(
        'mb-3 flex items-center gap-2 font-display text-tiny font-extrabold uppercase tracking-[0.16em]',
        tone === 'ours' ? 'text-brand-bright' : 'text-muted',
      )}>
        <Glyph icon={icon} className="text-mini" />
        {title}
      </p>
      {children}
    </section>
  )
}

/** One thing in a list down the side of the window. */
function Row({ item }: { item: AvatarItem }) {
  return (
    <Link
      to={`/catalog/${avatarTag(item.kind, item.content_id)}`}
      className="group flex items-center gap-2.5 kob-cut border-2 border-ink-line bg-ink-raised p-1.5 transition-colors hover:border-brand/60"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden kob-cut bg-ink-card">
        <WornPicture item={item} className="h-full w-full" alt="" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold group-hover:text-brand-bright">
          {item.name}
        </span>
        <span className="flex items-baseline gap-1 text-xs font-bold text-muted">
          {item.price ? (
            <><CurrencyMark />{formatCount(item.price)}</>
          ) : (
            <span className="text-space-bright">Free!</span>
          )}
        </span>
      </span>
    </Link>
  )
}

function Rows({ items, loading, empty }: {
  items: AvatarItem[]
  loading?: boolean
  empty: string
}) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
      </div>
    )
  }
  if (!items.length) {
    return <p className="my-auto py-4 text-center text-sm text-muted">{empty}</p>
  }
  return <div className="space-y-2">{items.map((one) => <Row key={one.id} item={one} />)}</div>
}

/**
 * The shop window: the top of the Catalog, and Kobblon's own shape for it.
 *
 * Staw looked at Polytoria's and Roblox's and wanted neither. What both of
 * those do is a wide banner across the top with one thing shouting in it,
 * and what was wrong with ours was the same thing: a gold bar bolted over a
 * grid.
 *
 * This is a window instead. Three panes of the same moulded block, side by
 * side, each answering one of the three reasons anybody opens a shop:
 * what is cheap today, what is new, and what costs nothing. The deal is the
 * wide one because it is the one with a clock on it and a button in it;
 * the other two are lists, because a list of three is a glance and a grid
 * of three is a gap.
 *
 * On a phone they stack, and the deal is still first.
 */
export function CatalogWindow({
  deal, dealBusy, fresh, free, loading, canTake, onTake, className,
}: {
  deal: DailyItem | null
  dealBusy?: boolean
  fresh: AvatarItem[]
  free: AvatarItem[]
  loading?: boolean
  canTake?: boolean
  onTake: (item: DailyItem) => void
  className?: string
}) {
  /*
   * Nothing to show is not three boxes saying so.
   *
   * On a quiet day this drew "No deal on today", "Nothing new today"
   * and "Nothing free right now" in three bordered panes, above the
   * shop, every time. Three empty frames before a single item is the
   * crowding Staw keeps pointing at, and they cost the shop its first
   * screen to say that nothing happened.
   *
   * Still drawn while it is loading, so the row does not appear a
   * moment after the page settles.
   */
  if (!loading && !deal && !fresh.length && !free.length) return null

  return (
    <div className={cn('grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]', className)}>
      {deal ? <Deal item={deal} busy={dealBusy} canTake={canTake} onTake={onTake} /> : (
        <Pane icon={faBolt} title="Item of the day" tone="ours">
          {loading
            ? <Skeleton className="h-40 rounded-xl" />
            : (
              <p className="my-auto py-4 text-center text-sm text-muted">
                No deal on today. Have a look tomorrow!
              </p>
            )}
        </Pane>
      )}

      <Pane icon={faWandMagicSparkles} title="Just landed">
        <Rows items={fresh} loading={loading} empty="Nothing new today!" />
      </Pane>

      <Pane icon={faGift} title="Free to grab">
        <Rows items={free} loading={loading} empty="Nothing free right now!" />
      </Pane>
    </div>
  )
}

/**
 * The deal itself.
 *
 * The cut is real: `buy_avatar_item` charges `price_today`, so the struck
 * price is a price somebody used to pay and the gold one is what comes off
 * them. A badge over a price nobody is charged less for is the one thing
 * this platform will not build.
 */
function Deal({ item, busy, canTake, onTake }: {
  item: DailyItem
  busy?: boolean
  canTake?: boolean
  onTake: (item: DailyItem) => void
}) {
  const clock = useCountdown(item.ends_at)
  const to = `/catalog/${avatarTag(item.kind, item.content_id)}`

  return (
    <Pane icon={faBolt} title="Item of the day" tone="ours">
      <div className="flex min-w-0 flex-1 gap-3.5">
        <Link
          to={to}
          className="grid aspect-square w-28 shrink-0 self-start place-items-center overflow-hidden kob-cut border-2 border-brand/45 bg-ink-card sm:w-32"
        >
          <WornPicture item={item} className="h-full w-full" alt={item.name} />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col">
          <Link to={to} className="min-w-0">
            <h2 className="truncate font-display text-lg font-extrabold leading-tight hover:text-brand-bright sm:text-xl">
              {item.name}
            </h2>
          </Link>

          <p className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <span className="inline-flex items-baseline gap-1 font-display text-2xl font-extrabold leading-none text-brand-bright">
              <CurrencyMark />{formatCount(item.now_price)}
            </span>
            <span className="inline-flex items-baseline gap-1 text-sm font-bold text-muted line-through">
              <CurrencyMark />{formatCount(item.price)}
            </span>
          </p>

          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <span className="kob-cut border-2 border-space/45 bg-space/15 px-1.5 text-tiny font-extrabold uppercase tracking-wide text-space-bright">
              {item.cut_percent}% off
            </span>
            <span className="flex items-center gap-1 text-muted">
              <Glyph icon={faClock} className="text-mini text-brand-bright" />
              <span className="tabular-nums">{clock}</span>
              left!
            </span>
          </p>

          <div className="pt-3.5">
            {item.owned ? (
              <Button size="sm" variant="subtle" to="/avatar">Got it already!</Button>
            ) : (
              <BuyButton
                price={item.now_price}
                loading={busy}
                disabled={!canTake}
                onClick={() => onTake(item)}
              />
            )}
          </div>
        </div>
      </div>
    </Pane>
  )
}
