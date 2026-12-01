/*
 * The staff console's shell: the bar, the banded rail, and a panel head.
 *
 * The page itself needs an account and a database, and neither is here -
 * so this mounts the real rail inside the real layout with a stubbed
 * panel behind it, which is the part the redesign changed.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUserShield, faArrowRight, faFlag } from '@fortawesome/free-solid-svg-icons'
import { ThemeProvider } from '@/hooks/useTheme'
import { ConsoleRail } from '@/pages/Admin'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/brand/Icon'
import '@/index.css'

function Console() {
  const [at, setAt] = useState<Parameters<typeof ConsoleRail>[0]['value']>('Reports')

  return (
    <div className="min-h-dvh bg-ink text-white">
      <header className="sticky top-0 z-30 border-b-2 border-ink-line bg-ink/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-4 px-4 py-4 sm:px-6">
          <span className="kob-face grid size-10 shrink-0 place-items-center rounded-xl border-2 border-b-4 border-brand-deep bg-brand text-on-art">
            <FontAwesomeIcon icon={faUserShield} />
          </span>
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 font-display text-lg leading-tight">
              Staff console
              <span className="rounded-full border-2 border-gem/50 bg-gem/15 px-2 py-0.5 text-tiny font-extrabold uppercase tracking-wide text-gem-bright">
                Superadmin
              </span>
            </h1>
            <p className="text-xs text-muted">20 of 20 panels are yours.</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              className="kob-face hidden items-center gap-2 rounded-xl border-2 border-b-4 border-gem/50 bg-gem/15 px-3 py-1.5 text-sm font-extrabold text-gem-bright sm:inline-flex"
            >
              <FontAwesomeIcon icon={faFlag} className="text-xs" />
              17 waiting
            </button>
            <Button to="/" size="sm" variant="ghost" icon={faArrowRight}>Back to Kobblon</Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] grid-cols-[minmax(0,1fr)] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ConsoleRail
            rank="superadmin"
            value={at}
            onChange={setAt}
            counts={{ Reports: 4, Appeals: 1, Support: 12, Screening: 0 }}
          />
        </div>

        <div className="min-w-0 space-y-6">
          <div className="kob-face flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 border-b-4 border-ink-line bg-ink-card px-4 py-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border-2 border-ink-line bg-ink-raised">
              <Icon name="report" className="w-5 shrink-0 text-brand-bright" />
            </span>
            <h2 className="kob-stroke font-display text-lg font-extrabold">{at}</h2>
            <p className="min-w-0 basis-full text-sm text-muted sm:basis-auto sm:truncate">
              What people have reported, and what was done
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[['Reports', 4], ['Appeals', 1], ['Support', 12], ['Screening', 0]].map(([name, count]) => (
              <div
                key={name as string}
                className={`kob-face kob-cut-lg border-2 border-b-4 p-4 ${
                  count === 0 ? 'border-ink-line bg-ink-card'
                    : (count as number) > 10 ? 'border-danger/40 bg-danger-soft' : 'border-brand/40 bg-brand/10'
                }`}
              >
                <span className="block font-display text-4xl leading-none">{count === 0 ? 'none' : count}</span>
                <span className="mt-3 block font-display text-sm uppercase tracking-wide">{name}</span>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
            <Card className="p-4"><p className="font-display">Kobby is awake</p>
              <p className="mt-1 text-xs text-muted">Swept every minute, 120 decided in the last day.</p>
            </Card>
            <Card className="p-4">
              <p className="mb-3 font-display text-sm font-extrabold uppercase tracking-wide text-white/40">The house</p>
              <p className="text-sm text-muted">1,204 accounts · 14 joined today · 32 here now</p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <ThemeProvider><MemoryRouter><Console /></MemoryRouter></ThemeProvider>,
)
