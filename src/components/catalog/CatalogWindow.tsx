import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { faBolt, faClock } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { WornPicture } from '@/components/catalog/WornPicture'
import { CurrencyMark } from '@/components/brand/Currency'
import { BuyButton } from '@/components/money/BuyButton'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/States'
import { formatCount } from '@/lib/format'
import { avatarTag } from '@/lib/kinds'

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


/**
 * The shop window: the top of the Catalog, and Kobblon's own shape for it.
 *
 * Staw looked at Polytoria's and Roblox's and wanted neither. What both of
 * those do is a wide banner across the top with one thing shouting in it,
 * and what was wrong with ours was the same thing: a gold bar bolted over a
 * grid.
 *
 * This is a window instead, and it is one pane now rather than three.
 * It was three - the deal, what is new, what is free - and the front page
 * opens the last two as rows of real cards, so keeping them here named the
 * same items twice on one screen in two different shapes.
 *
 * The deal is what is left, because nothing else on the page does its job:
 * one item, cheaper today than tomorrow, with a clock on it and a button
 * in it.
 */
export function CatalogWindow({
  deal, dealBusy, loading, canTake, onTake, className,
}: {
  deal: DailyItem | null
  dealBusy?: boolean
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
  if (!loading && !deal) return null

  /*
   * The deal, and only the deal.
   *
   * "Just landed" and "Free to grab" were two panes of text lines here,
   * and the front page now opens both as rows of real cards. Keeping
   * these as well meant naming the same items twice on one screen, in
   * two different shapes, which is the crowding Staw keeps pointing at
   * rather than a second chance to see them.
   *
   * The deal stays because nothing else does its job: it is one item,
   * it is cheaper today than tomorrow, and it has a clock on it.
   */
  return (
    <div className={cn('grid gap-3', className)}>
      {deal
        ? <Deal item={deal} busy={dealBusy} canTake={canTake} onTake={onTake} />
        : <Skeleton className="h-40 rounded-xl" />}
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
      {/*
        * One line, not a stack.
        *
        * Staw crossed the whole top of the Catalog out: "lots of
        * infos, lots of buttons, icons, stuff" and "its taking too
        * much space while it could be shrunk". This was 202px for a
        * single item, because the picture was 128px square and the
        * name, both prices, the badge, the clock and the button were
        * stacked beside it.
        *
        * Everything still here. The picture is smaller, and the rest
        * reads left to right the way a row of facts should.
        */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-2">
        <Link
          to={to}
          className="grid aspect-square w-16 shrink-0 place-items-center overflow-hidden kob-cut border-2 border-brand/45 bg-ink-card"
        >
          <WornPicture item={item} className="h-full w-full" alt={item.name} wholeBundle />
        </Link>

        <Link to={to} className="min-w-0 shrink">
          <h2 className="truncate font-display text-base font-extrabold leading-tight hover:text-brand-bright">
            {item.name}
          </h2>
        </Link>

        <span className="inline-flex items-baseline gap-1 font-display text-xl font-extrabold leading-none text-brand-bright">
          <CurrencyMark />{formatCount(item.now_price)}
        </span>
        <span className="inline-flex items-baseline gap-1 text-xs font-bold text-muted line-through">
          <CurrencyMark />{formatCount(item.price)}
        </span>

        <span className="kob-cut border-2 border-space/45 bg-space/15 px-1.5 text-tiny font-extrabold uppercase tracking-wide text-space-bright">
          {item.cut_percent}% off
        </span>
        <span className="flex items-center gap-1 text-xs font-bold text-muted">
          <Glyph icon={faClock} className="text-mini text-brand-bright" />
          <span className="tabular-nums">{clock}</span>
          left!
        </span>

        {/* Pushed to the end, so the press is always in the same place. */}
        <span className="ml-auto shrink-0">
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
        </span>
      </div>
    </Pane>
  )
}
