/*
 * The staff console, both of its states.
 *
 * The page itself needs an account and a database. What can be drawn
 * without either is the shape Staw asked twice for: a board of panels
 * with their own marks and counts, and a panel open with one way back.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowRight, faChevronLeft, faFlag, faScaleBalanced, faLifeRing, faCircleCheck,
  faComments, faGlobe, faRobot, faCodeBranch, faScrewdriverWrench, faHandHoldingDollar,
  faBullhorn, faBell, faTrophy, faFilter, faUserCheck, faScroll, faPeopleGroup, faUserShield,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { ThemeProvider } from '@/hooks/useTheme'
import { HubTop, Stat } from '@/components/create/HubShapes'
import { Button } from '@/components/ui/Button'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import { cn } from '@/lib/cn'
import '@/index.css'

type Panel = { name: string; icon: IconDefinition; art?: KobIcon; blurb: string; needs?: string; count?: number }

const BANDS: { name: string; panels: Panel[] }[] = [
  {
    name: 'Waiting on you',
    panels: [
      { name: 'Reports', icon: faFlag, art: 'report', count: 4, blurb: 'What people have reported, and what was done' },
      { name: 'Appeals', icon: faScaleBalanced, art: 'voice-user', count: 1, blurb: 'People disagreeing with a decision, and the answer' },
      { name: 'Support', icon: faLifeRing, art: 'chatbubble', count: 12, blurb: 'What people have written in about, urgent first' },
      { name: 'Forum', icon: faComments, blurb: 'Every topic, the taken-down ones included' },
      { name: 'Screening', icon: faCircleCheck, art: 'checkmark', blurb: 'What people have made, waiting on a decision' },
    ],
  },
  {
    name: 'People and places',
    panels: [
      { name: 'People', icon: faUserShield, art: 'people', blurb: 'Behaviour, the record, and what each rank may change' },
      { name: 'Communities', icon: faPeopleGroup, art: 'users', needs: 'Admin', blurb: 'Flag one, verify one, close one, or hand it on' },
      { name: 'Record', icon: faScroll, art: 'admin', blurb: 'What staff have done' },
      { name: 'Map', icon: faGlobe, needs: 'Admin', blurb: 'Roughly where people are' },
    ],
  },
  {
    name: 'The platform',
    panels: [
      { name: 'Economy', icon: faHandHoldingDollar, art: 'brix', needs: 'Super', blurb: 'The Brix in circulation, the limiteds and the handouts' },
      { name: 'Words', icon: faFilter, art: 'mute-microphone', needs: 'Super', blurb: 'What the moderation system catches' },
      { name: 'Machine', icon: faRobot, needs: 'Super', blurb: 'What Kobby screens, and what it is allowed to do' },
      { name: 'Version', icon: faCodeBranch, needs: 'Super', blurb: 'What all three products call this' },
      { name: 'Portraits', icon: faUserCheck, art: 'avatar', needs: 'Super', blurb: 'Draw every profile picture again' },
      { name: 'Shutters', icon: faScrewdriverWrench, needs: 'Super', blurb: 'Put the website behind a maintenance notice' },
    ],
  },
  {
    name: 'Saying something',
    panels: [
      { name: 'Event', icon: faTrophy, art: 'laurel-quest', needs: 'Super', blurb: 'The band across the top of Home' },
      { name: 'Notice', icon: faBullhorn, art: 'announcement', needs: 'Super', blurb: 'A line across the top of the site' },
      { name: 'Announce', icon: faBell, art: 'notification', needs: 'Super', blurb: 'A word from Kobblon, to one person or everybody' },
    ],
  },
]

function Card({ one, onGo }: { one: Panel; onGo: () => void }) {
  const count = one.count ?? 0
  const heavy = count > 10
  return (
    <button
      type="button"
      onClick={onGo}
      className={cn(
        'kob-face group flex items-start gap-3 rounded-2xl border-2 border-b-4 p-4 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5',
        count === 0 ? 'border-ink-line bg-ink-card hover:border-white/20'
          : heavy ? 'border-danger/40 bg-danger-soft hover:border-danger'
            : 'border-gem/40 bg-gem/10 hover:border-gem',
      )}
    >
      <span className={cn(
        'grid size-10 shrink-0 place-items-center rounded-xl border-2 border-ink-line bg-ink-raised',
        count === 0 ? 'text-brand-bright' : 'text-gem-bright',
      )}>
        {one.art ? <Icon name={one.art} className="w-5" /> : <FontAwesomeIcon icon={one.icon} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-display text-base font-extrabold">{one.name}</span>
          {one.needs && (
            <span className="rounded-lg border-2 border-ink-line px-1 text-mark font-extrabold uppercase tracking-wide text-muted">
              {one.needs}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-muted">{one.blurb}</span>
      </span>
      {count > 0 && (
        <span className={cn('shrink-0 font-display text-2xl font-extrabold tabular-nums',
          heavy ? 'text-danger-bright' : 'text-gem-bright')}>
          {count}
        </span>
      )}
    </button>
  )
}

function Console() {
  const [open, setOpen] = useState<string | null>(null)
  const all = BANDS.flatMap((band) => band.panels)
  const here = all.find((one) => one.name === open)

  return (
    <div className="min-h-dvh bg-ink text-white">
      <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-6 lg:py-8">
        <header className="mb-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setOpen(null)} className="flex items-center gap-2.5 text-left">
            <span className="kob-face grid size-10 shrink-0 place-items-center rounded-xl border-2 border-b-4 border-brand-deep bg-brand text-on-art">
              <Icon name="admin" tone="rgb(var(--on-art))" className="w-5" />
            </span>
            <span>
              <span className="block font-display text-base font-extrabold leading-tight">Staff console</span>
              <span className="flex items-center gap-1.5 text-mini text-muted">
                <span className="rounded-full border-2 border-gem/50 bg-gem/15 px-1.5 text-mark font-extrabold uppercase tracking-wide text-gem-bright">
                  Superadmin
                </span>
                18 panels
              </span>
            </span>
          </button>

          <button
            type="button"
            className="kob-face inline-flex items-center gap-2 rounded-xl border-2 border-b-4 border-gem/50 bg-gem/15 px-3 py-1.5 text-sm font-extrabold text-gem-bright"
          >
            <FontAwesomeIcon icon={faFlag} className="text-xs" />
            17 waiting
          </button>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">Ctrl K jumps anywhere</span>
            <Button to="/" size="sm" variant="ghost" icon={faArrowRight}>Back to Kobblon</Button>
          </div>
        </header>

        {here ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="kob-press inline-flex items-center gap-2 rounded-xl border-2 border-b-4 border-ink-line bg-ink-card px-3 py-1.5 text-sm font-bold"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="text-xs" />
                The board
              </button>
            </div>
            <HubTop icon={here.icon} art={here.art} title={here.name} lead={here.blurb} />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat icon={faFlag} label="Open" value="4" note="waiting on a person" />
              <Stat icon={faCircleCheck} label="Settled today" value="19" />
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat icon={faFlag} label="Reports" value="4" note="somebody said something is wrong" />
              <Stat icon={faScaleBalanced} label="Appeals" value="1" note="a decision being argued with" />
              <Stat icon={faLifeRing} label="Support" value="12" note="2 asked for a person" />
              <Stat icon={faCircleCheck} label="Screening" value="none" note="made, and waiting on a yes" />
            </div>

            {BANDS.map((band) => (
              <section key={band.name}>
                <h2 className="kob-stroke mb-4 w-fit font-display text-lg font-extrabold">{band.name}</h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {band.panels.map((one) => (
                    <Card key={one.name} one={one} onGo={() => setOpen(one.name)} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <ThemeProvider><MemoryRouter><Console /></MemoryRouter></ThemeProvider>,
)
