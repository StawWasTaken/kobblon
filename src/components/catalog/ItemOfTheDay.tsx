import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { faBolt, faClock } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Picture } from '@/components/brand/Picture'
import { CurrencyMark } from '@/components/brand/Currency'
import { BuyButton } from '@/components/money/BuyButton'
import { Button } from '@/components/ui/Button'
import { formatCount } from '@/lib/format'
import { avatarTag } from '@/lib/kinds'
import { cardFor } from '@/lib/api'
import type { DailyItem } from '@/lib/api'
import { cn } from '@/lib/cn'

/** What is left of today, as a clock. */
function useCountdown(until: string) {
  const [left, setLeft] = useState(() => Math.max(0, +new Date(until) - Date.now()))

  /*
   * Re-armed on `until` rather than started once, which is the trap this
   * project keeps falling into: the deal rolls over at midnight and a timer
   * holding the old end time counts down past zero for ever.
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
 * One thing, cheaper, until midnight.
 *
 * Staw asked for it off a screenshot of somebody else's shop. The part
 * worth copying is the shape: one thing, said loudly, with a clock on it.
 *
 * The cut is real. `buy_avatar_item` charges `price_today`, so the number
 * on this card is the number taken off somebody, and a strike through the
 * old price is not decoration. That matters because a badge saying "deal"
 * over a price nobody is charged less for is the one thing this platform
 * will not build.
 *
 * Kobblon's own things only, decided in the database: a daily deal takes a
 * third off what a maker earns from every copy sold that day, and nobody
 * asked them.
 */
export function ItemOfTheDay({ item, busy, canTake, onTake, className }: {
  item: DailyItem
  busy?: boolean
  canTake?: boolean
  onTake: () => void
  className?: string
}) {
  const clock = useCountdown(item.ends_at)
  const to = `/catalog/${avatarTag(item.kind, item.content_id)}`

  return (
    <section
      className={cn(
        'relative overflow-hidden kob-cut-lg border-2 border-b-4 border-gem/45 bg-gem/[0.08]',
        className,
      )}
    >
      {/* A wash across it, so the one loud card on the page reads as the
          loud one without a photograph behind the words. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-gem/20 via-transparent to-transparent"
      />

      <div className="relative flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
        <Link
          to={to}
          className="block w-full shrink-0 overflow-hidden kob-cut border-2 border-b-4 border-gem/40 bg-ink-card sm:w-40"
        >
          <Picture
            src={cardFor(item)}
            alt={item.name}
            className="aspect-square w-full"
            pictureClassName="transition-transform duration-200 hover:scale-105"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-display text-tiny font-extrabold uppercase tracking-[0.18em] text-gem-bright">
            <Glyph icon={faBolt} className="text-mini" />
            Item of the day
          </p>

          <Link to={to} className="mt-1 block">
            <h2 className="truncate font-display text-xl font-extrabold leading-tight hover:text-gem-bright sm:text-2xl">
              {item.name}
            </h2>
          </Link>

          <p className="mt-2 flex flex-wrap items-baseline gap-2.5">
            <span className="inline-flex items-baseline gap-1 font-display text-2xl font-extrabold leading-none text-gem-bright">
              <CurrencyMark />{formatCount(item.now_price)}
            </span>
            <span className="inline-flex items-baseline gap-1 text-sm font-bold text-muted line-through">
              <CurrencyMark />{formatCount(item.price)}
            </span>
            <span className="kob-cut border-2 border-space/45 bg-space/15 px-1.5 text-tiny font-extrabold uppercase tracking-wide text-space-bright">
              {item.cut_percent}% off
            </span>
          </p>

          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-muted">
            <Glyph icon={faClock} className="text-mini text-gem-bright" />
            <span className="tabular-nums">{clock}</span>
            left!
          </p>
        </div>

        <div className="shrink-0">
          {item.owned ? (
            <Button variant="subtle" to="/avatar">Got it already!</Button>
          ) : (
            <BuyButton
              variant="gem"
              price={item.now_price}
              loading={busy}
              disabled={!canTake}
              onClick={onTake}
            />
          )}
        </div>
      </div>
    </section>
  )
}
