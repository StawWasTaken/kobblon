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

setSupabaseClient({
  rpc: async (name: string) => ({ data: name === 'my_transactions' ? rows : [], error: null }),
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

const which = location.hash === '#codes' ? <BrixCodes /> : <Brix />

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider><Boundary>{which}</Boundary></ToastProvider></AuthProvider></MemoryRouter>,
)
