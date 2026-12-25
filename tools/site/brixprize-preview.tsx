/**
 * The two new pieces of the Brixback hat, on their own.
 *
 * Both need a signed-in person and real data where they live, so they
 * are mounted here with nothing around them: the banner that appears on
 * the last Brixback screen, and the Catalog button that goes to
 * Brixback instead of selling.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { faGift } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'
import '@/index.css'

function Both() {
  return (
    <div className="min-h-screen bg-ink p-8 space-y-10">
      <div>
        <p className="mb-3 text-xs font-extrabold uppercase tracking-wide text-muted">
          On the last Brixback screen
        </p>
        <div className="relative h-40 overflow-hidden rounded-2xl bg-[#1a1038]">
          <div className="absolute inset-x-0 bottom-6 flex justify-center px-5">
            <Link
              to="/my/avatar"
              className={cn(
                'flex items-center gap-3 rounded-2xl border-2 border-white/25 px-4 py-2.5',
                'bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20',
              )}
            >
              <Glyph icon={faGift} className="text-xl" />
              <span className="text-sm font-extrabold">
                You won the Brixback hat! Go and put it on.
              </span>
            </Link>
          </div>
        </div>
      </div>

      <div>
        <p className="mb-3 text-xs font-extrabold uppercase tracking-wide text-muted">
          On the Catalog page, when you do not own it
        </p>
        <div className="w-80 rounded-2xl border-2 border-ink-line bg-ink-card p-4">
          <p className="font-display text-lg font-extrabold">Brixback Hat</p>
          <p className="mb-3 text-sm text-muted">An accessory worn on your head.</p>
          <Button className="w-full" variant="shine" icon={faGift}>
            Win it in Brixback
          </Button>
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><Both /></MemoryRouter>,
)
