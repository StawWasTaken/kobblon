/*
 * The staff panel's pieces, drawn against stubbed answers.
 *
 * Not a second implementation: it imports the page's own sections. The point
 * is to see the four of them without an admin account and without a
 * database, because the alternative is finding out a panel is unreadable by
 * using it on somebody's real account.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { useState } from 'react'
import { PersonRow, AnnounceSection, WordsSection, ScreenRow, MachineSection, ConsoleRail } from '@/pages/Admin'
import { WorldMap } from '@/components/staff/WorldMap'
import { Note } from '@/components/ui/Note'
import { Switch } from '@/components/ui/Switch'
import { Tickbox } from '@/components/ui/Tickbox'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { NoticeBar } from '@/components/layout/NoticeBar'
import type { StaffPerson } from '@/lib/api'

/*
 * Four accounts covering every shape the row has to take, because the
 * differences are the whole design: staff show no Suspend and no Delete, a
 * suspended account offers to lift it rather than apply it again, and a
 * guest is marked so nobody wonders why a notification went nowhere.
 */
const people: StaffPerson[] = [
  { id: '1', username: 'stawrer', display_name: 'Staw', avatar_url: null, content_id: 1001,
    pixels: 128400, is_verified: true, is_moderator: true, is_suspended: false,
    is_admin: true, has_staff_badge: true, is_guest: false,
    created_at: '2026-01-04T00:00:00Z',
    is_banned: false, suspended_until: null, past_sanctions: 0 },
  { id: '2', username: 'previewer', display_name: 'A Normal Person', avatar_url: null,
    content_id: 1042, pixels: 250, is_verified: false, is_moderator: false,
    is_suspended: false, is_admin: false, has_staff_badge: false, is_guest: false,
    created_at: '2026-08-01T00:00:00Z',
    is_banned: false, suspended_until: null, past_sanctions: 0 },
  { id: '3', username: 'troublemaker', display_name: 'Trouble', avatar_url: null,
    content_id: 1099, pixels: 0, is_verified: false, is_moderator: false,
    is_suspended: true, is_admin: false, has_staff_badge: false, is_guest: false,
    created_at: '2026-09-20T00:00:00Z',
    is_banned: false, suspended_until: '2026-10-22T00:00:00Z', past_sanctions: 3 },
  /* Closed for good: the row has to offer opening it again and nothing else. */
  { id: '5', username: 'gonefornow', display_name: 'Closed', avatar_url: null,
    content_id: 1102, pixels: 0, is_verified: false, is_moderator: false,
    is_suspended: true, is_admin: false, has_staff_badge: false, is_guest: false,
    created_at: '2026-07-11T00:00:00Z',
    is_banned: true, suspended_until: null, past_sanctions: 5 },
  { id: '4', username: 'guest-8812', display_name: null, avatar_url: null,
    content_id: 1127, pixels: 10, is_verified: false, is_moderator: false,
    is_suspended: false, is_admin: false, has_staff_badge: false, is_guest: true,
    created_at: '2026-09-26T00:00:00Z',
    is_banned: false, suspended_until: null, past_sanctions: 0 },
]
import '@/index.css'

function Bits() {
  const [warn, setWarn] = useState(true)
  const [tick, setTick] = useState(false)
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Switch on={warn} onChange={setWarn} label="Warn somebody" />
      <Switch
        on={false}
        disabled
        onChange={() => {}}
        label="Close an account"
        note="There is no door for this, here or in the database."
      />
      <Tickbox on={tick} onChange={setTick} label="Have a person read this one" />
    </div>
  )
}

function Lit({ dots }: { dots: Parameters<typeof WorldMap>[0]['dots'] }) {
  const [over, setOver] = useState<string | null>('Europe/Paris')
  return <WorldMap dots={dots} active={over} onHover={setOver} />
}

function Rail({ rank }: { rank: 'moderator' | 'admin' | 'superadmin' }) {
  const [at, setAt] = useState<Parameters<typeof ConsoleRail>[0]['value']>('Reports')
  return (
    <div className="space-y-2">
      <p className="text-xs font-extrabold uppercase tracking-wide text-muted">{rank}</p>
      <ConsoleRail
        rank={rank}
        value={at}
        onChange={setAt}
        counts={{ Reports: 4, Appeals: 1, Support: 12, Screening: 0 }}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <ToastProvider>
      <div className="min-h-screen space-y-10 bg-ink p-8 text-white">
        {/*
          * The rail at all three ranks, side by side. The difference between
          * them is the design: a moderator is shown four panels, an admin
          * nine, and the one power that stops at the top is marked.
          */}
        <section className="space-y-3">
          <h2 className="font-display text-lg">The rail, at each rank</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            {(['moderator', 'admin', 'superadmin'] as const).map((rank) => (
              <Rail key={rank} rank={rank} />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg">People</h2>
          {people.map((person) => (
            <PersonRow key={person.id} person={person} onChanged={() => {}} />
          ))}
        </section>
        {/*
          * Screening, which is the one panel that cannot be seen by opening
          * the console: it is empty until somebody uploads something the
          * screener could not decide. Two rows, one of each kind, with the
          * reason box open on the second - because the reason box is the
          * part that has to fit.
          */}
        {/* Roughly where people are, with dots made up here: the shape of
            the map is the thing that can be wrong, and it does not need a
            database to be looked at. */}
        {/* The machine's panel. Without a database it shows its empty
            state, which is the half that has to read right when somebody
            opens it for the first time and nothing has happened yet. */}
        <section className="space-y-3">
          <h2 className="font-display text-lg">Machine</h2>
          <MachineSection />
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg">The shared bits</h2>
          <Note>One line of information, which is all an information box gets.</Note>
          <Note tone="yes">The same box when the news is good.</Note>
          <Bits />
          <Card className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm">
            <Badge>brix</Badge>
            <span className="font-bold">@troublemaker</span>
            <span className="text-xs text-muted">by @stawrer</span>
            <span className="min-w-0 flex-1 truncate text-xs text-muted">amount: 250</span>
            <span className="shrink-0 text-xs text-muted">2 hours ago</span>
          </Card>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg">Map</h2>
          <Lit dots={[
              { zone: 'Europe/Paris', country: 'FR', how_many: 42 },
              { zone: 'America/New_York', country: 'US', how_many: 61 },
              { zone: 'America/Sao_Paulo', country: 'BR', how_many: 18 },
              { zone: 'Asia/Tokyo', country: 'JP', how_many: 9 },
              { zone: 'Africa/Lagos', country: 'NG', how_many: 7 },
              { zone: 'Australia/Sydney', country: 'AU', how_many: 4 },
              { zone: 'Asia/Kolkata', country: 'IN', how_many: 23 },
            ]}
          />
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg">Screening</h2>
          <ScreenRow
            picture={null}
            name="Bone Chiller"
            kind="Face"
            description="A face for the spooky season."
            maker="previewer"
            makerLink="/u/previewer"
            when="2026-10-02T10:00:00Z"
            onDecide={async () => {}}
          />
          <ScreenRow
            picture={null}
            name="official looking decal"
            kind="Decal"
            description={'Visit my site\nwww.example.com'}
            maker="troublemaker"
            makerLink="/u/troublemaker"
            when="2026-10-01T09:00:00Z"
            onDecide={async () => {}}
          />
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-lg">Announce</h2>
          <AnnounceSection />
        </section>
        <section className="space-y-3">
          <h2 className="font-display text-lg">Words</h2>
          <WordsSection />
        </section>

      </div>
    </ToastProvider>
  </MemoryRouter>,
)
