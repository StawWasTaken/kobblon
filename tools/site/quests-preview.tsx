/* The homepage quests shelf, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const board = [
  {
    id: 'q1', counted: 'worlds_played', title: 'Rogue Survivor',
    lead: 'Get kills and survive rounds', goal: 512, reward: 40,
    world_name: 'Rogue Murderer', world_content_id: 12, world_id: 'w1',
    ends_at: new Date(Date.now() + 5 * 3600_000).toISOString(),
    done: 120, started: null, claimed_at: null,
  },
  {
    id: 'q2', counted: 'worlds_played', title: 'On The Podium',
    lead: 'Be on the podium 3 times in a multiplayer match', goal: 3, reward: 40,
    world_name: 'Poly Racers!', world_content_id: 13, world_id: 'w2',
    ends_at: new Date(Date.now() + 5 * 3600_000).toISOString(),
    done: 3, started: null, claimed_at: null,
  },
  {
    id: 'q3', counted: 'worlds_played', title: 'Royal Triumph',
    lead: 'Win a round as a king', goal: 1, reward: 100,
    world_name: 'Assassin Game', world_content_id: 14, world_id: 'w3',
    ends_at: null, done: 0, started: null, claimed_at: null,
  },
]

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'quest_board' ? board : name === 'daily_waiting' ? true : [],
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

const { AuthProvider } = await import('@/hooks/useAuth')
const { QuestsShelf } = await import('@/components/quests/QuestsShelf')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider>
    <div className="min-h-[100dvh] bg-ink-deep p-8">
      <div className="w-[23rem]"><QuestsShelf /></div>
    </div>
  </AuthProvider></MemoryRouter>,
)
