/* The home header: the event band, and the news card when nothing is on. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const topics = [
  { id: 9, title: 'V3.5 Release', created_at: '2026-11-30T00:00:00Z', category: 'announcements' },
  { id: 8, title: 'Say hello to the new UX!', created_at: '2026-11-18T00:00:00Z', category: 'announcements' },
  { id: 7, title: 'A Letter to our Investors', created_at: '2026-11-16T00:00:00Z', category: 'announcements' },
]
setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'forum_topics_list' ? topics : name === 'event_showing' ? null : [],
    error: null,
  }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { EventBanner } = await import('@/components/home/EventBanner')
createRoot(document.getElementById('root')!).render(
  <MemoryRouter><div className="bg-ink-base p-6"><EventBanner /></div></MemoryRouter>,
)
