/*
 * The staff console's board and chrome, with nothing behind it.
 *
 * Every call the console makes on opening is an rpc, so one router over a
 * stubbed client is enough to draw the whole page at superadmin, which is
 * the only rank that shows every band.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import Staff from '@/pages/Staff'
import '@/index.css'

const answers: Record<string, unknown> = {
  my_staff_rank: 'superadmin',
  staff_overview: [{
    reports_open: 14, appeals_open: 3, tickets_open: 7, tickets_urgent: 2,
    screening: 21, people_total: 48210, joined_today: 162, people_online: 318,
    sanctions_week: 22,
  }],
  machine_pulse: [{
    is_on: true, beating: true, wired: true, net_ready: true,
    decided_today: 412, waiting: 9, oldest_minutes: 37,
  }],
  staff_record_kinds: [
    { action: 'warn', how_many: 41 },
    { action: 'suspend', how_many: 12 },
    { action: 'verify', how_many: 6 },
    { action: 'brix', how_many: 3 },
  ],
  staff_record: Array.from({ length: 9 }).map((_, i) => ({
    id: i + 1,
    action: ['warn', 'suspend', 'verify', 'brix'][i % 4],
    by_username: ['stawrer', 'moddy', null][i % 3],
    subject_label: ['troublemaker', 'builderkid', 'nova'][i % 3],
    detail: { rule: 'harassment', note: 'Told somebody to get lost in a World chat', days: 3 },
    created_at: new Date(Date.now() - i * 7.2e6).toISOString(),
  })),
  ai_work: Array.from({ length: 5 }).map((_, i) => ({
    subject: ['avatar_item', 'message', 'report', 'appeal', 'message'][i],
    kind: [null, 'message', null, null, 'voice'][i],
    name: ['Gold crown', 'you are so bad lol', 'Rude in a World', 'Says it was not them', 'nova (already masked)'][i],
    waiting_minutes: 4 + i * 23,
  })),
  kobby_question_log: Array.from({ length: 4 }).map((_, i) => ({
    id: i + 1,
    question: ['Can I sell my avatar items?', 'Why was my World taken down?', 'How do I get verified?', 'Is swearing allowed?'][i],
    answered: i % 2 === 0,
    created_at: new Date(Date.now() - i * 9e5).toISOString(),
  })),
  platform_events_all: [{
    id: 'e1', tag: 'Avatar contest', name: 'Halloween 2026',
    blurb: 'Put together the best Halloween avatar you can and post it!',
    link: '/forum/c/announcements', action: 'Enter the contest', theme: 'party',
    prizes: [{ place: '1st', brix: 10000 }, { place: '2nd', brix: 5000 }],
    until: '2026-12-31', showing: true, art_url: null, back_url: null,
    back_colour: null, note: '', action_look: 'blue', action_colour: null,
  }, {
    id: 'e2', tag: 'Update', name: 'Worlds got faster',
    blurb: 'Everything loads quicker now. Go and have a look!',
    link: '/forum', action: 'Read it', theme: 'build', prizes: [],
    until: null, showing: false, art_url: null, back_url: null,
    back_colour: null, note: '', action_look: 'green', action_colour: null,
  }],
  ai_recent: [
    { id: 1, decision: 'approved', subject: 'avatar_item', reason: 'Plain hat, nothing on it', created_at: new Date(Date.now() - 6e5).toISOString() },
    { id: 2, decision: 'rejected', subject: 'message', reason: 'Asked for a password', created_at: new Date(Date.now() - 12e5).toISOString() },
    { id: 3, decision: 'unsure', subject: 'profile_text', reason: 'Could be a real surname', created_at: new Date(Date.now() - 18e5).toISOString() },
    { id: 4, decision: 'warned', subject: 'message', reason: 'Swearing at somebody', created_at: new Date(Date.now() - 24e5).toISOString() },
    { id: 5, decision: 'staff', subject: 'message', reason: 'Staff are not screened by the machine.', created_at: new Date(Date.now() - 36e5).toISOString() },
  ],
}

/* One row per table the panels read directly. */
const tables: Record<string, unknown[]> = {
  ai_settings: [{
    is_on: true, mode: 'always', after_minutes: 30, when_over: 25,
    may_warn: true, may_suspend: true,
    model: 'llama-3.3-70b-versatile', vision_model: 'llama-4-scout-17b',
  }],
}

setSupabaseClient({
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  rpc: async (name: string) => ({ data: answers[name] ?? null, error: null }),
  from: (table: string) => {
    const rows = tables[table] ?? []
    const builder: Record<string, unknown> = {}
    const chain = new Proxy(builder, {
      get: (_t, key) => {
        if (key === 'then') {
          return (done: (r: unknown) => void) => done({ data: rows, error: null })
        }
        if (key === 'maybeSingle' || key === 'single') {
          return async () => ({ data: Array.isArray(rows) ? rows[0] ?? null : rows, error: null })
        }
        return () => chain
      },
    })
    return chain
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={[`/staff${window.location.hash.slice(1) || ''}`]}>
    <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="/staff" element={<Staff />} />
          <Route path="/staff/:panel" element={<Staff />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  </MemoryRouter>,
)
