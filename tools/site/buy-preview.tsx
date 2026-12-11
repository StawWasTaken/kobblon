/* The Brix shelf and one buy screen, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

setSupabaseClient({
  rpc: async () => ({ data: [], error: null }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { default: BrixShop } = await import('@/pages/BrixShop')
const where = new URLSearchParams(location.search).get('at') ?? '/brix/buy'

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={[where]}>
    <Routes>
      <Route path="/brix/buy" element={<BrixShop />} />
      <Route path="/brix/buy/:pack" element={<BrixShop />} />
    </Routes>
  </MemoryRouter>,
)
