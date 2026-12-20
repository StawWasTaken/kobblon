import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faChevronLeft } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'

/**
 * The way out of a page that sits inside something else: an event belongs to
 * a Community, a Space's settings belong to the Space. It names where it
 * goes rather than saying "back", so it is obvious before you click it.
 */
export function BackLink({
  to, children, className,
}: {
  to: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group inline-flex items-center gap-2.5 text-sm font-extrabold text-white/70 transition-colors hover:text-white',
        className,
      )}
    >
      <span className="grid size-7 place-items-center kob-cut border-2 border-ink-line bg-ink-raised text-mini transition-colors group-hover:border-brand/60">
        <Glyph icon={faChevronLeft} />
      </span>
      {children}
    </Link>
  )
}
