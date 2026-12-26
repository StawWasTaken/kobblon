/*
 * Does a superadmin see the superadmin controls?
 *
 * The bug this proves gone: PersonRow reads the rank from a context
 * that the live console never provided, so it always read 'moderator'
 * and every `rank === 'superadmin'` control was hidden. Nothing threw.
 *
 * So the check is not "is the rank right". It is "put a real provider
 * above the real row and see the buttons". Both halves are drawn: the
 * same row under 'moderator' must NOT show them, or a fix that simply
 * showed everything to everybody would pass too.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { RankContext } from '@/components/staff/rank'
import { PersonRow } from '@/pages/Admin'
import type { StaffRank } from '@/lib/api'
import '@/index.css'

const person = {
  id: '00000000-0000-0000-0000-0000000000aa',
  content_id: 42,
  username: 'plunk',
  display_name: 'Plunk',
  pixels: 1200,
  is_verified: false,
  is_moderator: false,
  is_admin: false,
  is_suspended: false,
  created_at: '2026-01-01T00:00:00Z',
} as never

function Under({ rank }: { rank: StaffRank }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
        As a {rank}
      </p>
      <div className="kob-cut border-2 border-ink-line bg-ink-raised p-3">
        <RankContext.Provider value={rank}>
          <PersonRow person={person} onChanged={() => {}} />
        </RankContext.Provider>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <ToastProvider>
      <div className="min-h-screen space-y-6 bg-ink p-6">
        <Under rank="superadmin" />
        <Under rank="moderator" />
      </div>
    </ToastProvider>
  </MemoryRouter>,
)
