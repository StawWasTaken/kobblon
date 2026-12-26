/*
 * The Behaviour section of Account standing, on its own.
 *
 * The page needs a session and the standing call, so what is checked here
 * is the thing that can be wrong without either: that the bar and the rows
 * under it are one frame rather than two boxes stacked on each other, and
 * that the bar still reads as a picture and not as another row.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '@/index.css'
import { faClock, faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import { Panel, Group, Line } from '@/components/settings/Panel'
import { BehaviourBar } from '@/components/social/standing'

function Section() {
  return (
    <Panel title="Behaviour" note="A better bar means gentler penalties. It climbs back on its own.">
      <Group>
        <div className="space-y-5 p-4">
          <div className="flex items-end justify-between gap-4">
            <h3 className="font-display text-2xl font-extrabold text-shine sm:text-3xl">Good</h3>
            <p className="shrink-0 font-display text-3xl font-extrabold tabular-nums text-shine sm:text-4xl">
              82<span className="text-lg text-muted">/100</span>
            </p>
          </div>
          <BehaviourBar score={82} band="good" tall />
          <p className="text-sm leading-relaxed text-white/70">
            A couple of things have counted against this account.
          </p>
        </div>
        <Line label="A chat suspension today" note="The bar climbs again in 6 days." icon={faClock} value="10 minutes" />
        <Line label="Nothing is pressing on your bar" note="Nothing is counting against this account." icon={faCircleCheck} />
      </Group>
    </Panel>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="min-h-dvh bg-ink p-8 text-white">
      <div className="mx-auto max-w-2xl"><Section /></div>
    </div>
  </MemoryRouter>,
)
