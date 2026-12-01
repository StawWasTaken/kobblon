/*
 * The staff console's new shell: the Hub's rail down the side and the
 * Hub's page head beside it.
 *
 * The page itself needs an account and a database, and neither is here -
 * so this mounts the real `ConsoleRail` inside the real layout with
 * stubbed content behind it, which is the part the redesign changed.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUserShield, faArrowRight, faFlag } from '@fortawesome/free-solid-svg-icons'
import { ThemeProvider } from '@/hooks/useTheme'
import { ConsoleRail } from '@/pages/Admin'
import { HubTop, Stat, Head, Sheet } from '@/components/create/HubShapes'
import { Button } from '@/components/ui/Button'
import { faFlag as flag, faScaleBalanced, faLifeRing, faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import '@/index.css'

function Console() {
  const [at, setAt] = useState<Parameters<typeof ConsoleRail>[0]['value']>('Reports')
  const counts = { Reports: 4, Appeals: 1, Support: 12, Screening: 0 }

  return (
    <div className="min-h-dvh bg-ink text-white">
      <div className="flex min-h-dvh">
        <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col overflow-y-auto border-r border-ink-line px-3 pb-6 pt-4 kob-scroll lg:flex">
          <div className="mb-3 flex items-center gap-2.5 px-1">
            <span className="kob-face grid size-9 shrink-0 place-items-center rounded-xl border-2 border-b-4 border-brand-deep bg-brand text-on-art">
              <FontAwesomeIcon icon={faUserShield} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold leading-tight">Staff console</p>
              <p className="flex items-center gap-1.5 text-mini text-muted">
                <span className="rounded-full border-2 border-gem/50 bg-gem/15 px-1.5 text-mark font-extrabold uppercase tracking-wide text-gem-bright">
                  Superadmin
                </span>
                20 panels
              </p>
            </div>
          </div>

          <button
            type="button"
            className="mb-1 flex items-center gap-2 rounded-xl border-2 border-b-4 border-gem/50 bg-gem/15 px-3 py-2 text-left text-sm font-extrabold text-gem-bright"
          >
            <FontAwesomeIcon icon={faFlag} className="text-xs" />
            17 waiting on a person
          </button>

          <ConsoleRail rank="superadmin" value={at} onChange={setAt} counts={counts} />

          <div className="mt-auto pt-4">
            <Button to="/" size="sm" variant="ghost" icon={faArrowRight} className="w-full">
              Back to Kobblon
            </Button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1300px] space-y-6 px-4 py-6 sm:px-6 lg:py-8">
            <HubTop
              icon={flag}
              title={at}
              lead="What people have reported, and what was done"
              action={<span className="hidden text-xs text-muted lg:inline">Ctrl K jumps anywhere</span>}
            />

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat icon={flag} label="Reports" value="4" note="somebody said something is wrong" />
              <Stat icon={faScaleBalanced} label="Appeals" value="1" note="a decision being argued with" />
              <Stat icon={faLifeRing} label="Support" value="12" note="2 asked for a person" />
              <Stat icon={faCircleCheck} label="Screening" value="none" note="made, and waiting on a yes" />
            </div>

            <Sheet>
              <Head all="All of them">Waiting longest</Head>
              <div className="space-y-2 text-sm text-muted">
                <p>A row of work would be here.</p>
                <p>And another one under it.</p>
              </div>
            </Sheet>
          </div>
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <ThemeProvider><MemoryRouter><Console /></MemoryRouter></ThemeProvider>,
)
