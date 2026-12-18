/* Brixback, mounted bare with a fixture year. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const year = [{
  year: 2026, joined_at: '2026-02-03T00:00:00Z',
  days_on: 184, worlds_played: 23,
  top_world_id: 'w1', top_world_name: 'First Ground', top_world_content_id: 1042,
  top_world_emblem: null, top_world_days: 61,
  worlds_published: 2, flicks_posted: 14, media_kept: 96, stickers_drawn: 7,
  items_got: 38, badges_won: 5,
  friends_made: 12, wall_posts: 31, forum_posts: 9, reactions_given: 420,
  dailies_claimed: 150, brix_from_dailies: 4500,
}]

setSupabaseClient({
  rpc: async (name: string) => ({ data: name === 'brixback' ? year : [], error: null }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { AuthProvider } = await import('@/hooks/useAuth')
const { default: Brixback } = await import('@/pages/Brixback')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><Brixback /></AuthProvider></MemoryRouter>,
)
