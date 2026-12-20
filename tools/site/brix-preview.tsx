/* Transactions and Redeem a code, mounted bare, with made-up money. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const kinds = ['quest', 'sale', 'code', 'purchase', 'ad_spend', 'payout']
const rows = Array.from({ length: 26 }, (_, i) => ({
  id: String(i),
  amount: (i % 3 === 0 ? -1 : 1) * (120 + ((i * 377) % 4200)),
  kind: kinds[i % kinds.length],
  note: 'A line of the thing',
  created_at: new Date(Date.now() - i * 2.4 * 86_400_000).toISOString(),
}))

const names = ['Staw', 'imCooki3', 'Blokfather', 'Nina', 'Pix', 'Harold', 'Tess', 'Rowan', 'Mo', 'Yuki', 'Dex', 'Pat']
const board = names.map((name, i) => ({
  place: i + 1,
  kind: 'player' as const,
  subject_id: String(i),
  content_id: 1000 + i,
  name,
  handle: name.toLowerCase(),
  image_url: null,
  is_verified: i % 4 === 0,
  amount: 90_000 - i * 7_300,
}))
const places = [{ board: 'brix', amount: 48_200, place: 7, of_how_many: 4_120 }]

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'my_transactions' ? rows
      : name === 'leaderboard' ? board
      : name === 'person_places' ? places
      : [],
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
const { ToastProvider } = await import('@/components/ui/Toast')
const { Boundary } = await import('@/components/layout/Boundary')
const { default: Brix } = await import('@/pages/Brix')
const { default: BrixCodes } = await import('@/pages/BrixCodes')
const { default: Leaderboards } = await import('@/pages/Leaderboards')

const which = location.hash === '#codes' ? <BrixCodes />
  : location.hash === '#boards' ? <Leaderboards />
  : <Brix />

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider><Boundary>{which}</Boundary></ToastProvider></AuthProvider></MemoryRouter>,
)
