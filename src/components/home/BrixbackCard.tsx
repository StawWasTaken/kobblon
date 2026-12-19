import { Link } from 'react-router-dom'
import { buttonLook } from '@/components/ui/Button'
import { brixback as art } from '@/lib/brixback'
import { cn } from '@/lib/cn'

/**
 * The way in to Brixback, on the page everybody opens.
 *
 * Staw: "now make it so we're able to access brixback26". The page was
 * routed and nothing pointed at it, which is a page nobody has.
 *
 * It is drawn out of the year's own art rather than out of the theme:
 * the particle cloud behind it, the wordmark across it, a Brix in the
 * corner. Everything on a picture is `on-art` and not `white`, the same
 * rule the event band follows, because `white` goes near-black in
 * daylight while the art behind it does not move.
 *
 * The whole card is the link and the button says so, so it is one
 * anchor with a span inside it. Nested links are illegal.
 */
export function BrixbackCard({ className }: { className?: string }) {
  return (
    <Link
      to="/brixback"
      aria-label={`See your Brixback ${art.year}`}
      className={cn(
        'group relative block overflow-hidden kob-cut-lg border-2 border-ink-line',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
        className,
      )}
    >
      <img
        src={art.background}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="kob-drift pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/25"
      />

      <span className="relative block p-4">
        <span className="flex items-center justify-between gap-3">
          <span className="kob-cut bg-on-art px-2 py-1 text-tiny font-extrabold uppercase tracking-wider text-ink">
            {art.year}
          </span>
          <img
            src={art.brix}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="h-9 w-9 select-none object-contain drop-shadow"
          />
        </span>

        <img
          src={art.wordmark}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="mt-3 block h-7 select-none object-contain object-left"
        />
        <span className="mt-1 block font-display text-2xl font-extrabold leading-none text-on-art">
          Brixback
        </span>
        <span className="mt-1.5 block text-sm leading-snug text-on-art/80">
          Your whole year on Kobblon. Go and see it!
        </span>

        {/* A span wearing the button, because the card is already the
            anchor and an anchor inside an anchor is not allowed. */}
        <span className={cn(buttonLook('shine', 'sm'), 'mt-3.5')}>Start it</span>
      </span>
    </Link>
  )
}
