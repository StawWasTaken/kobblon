/* One home shelf as its own page, mounted bare. */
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

const { default: HomeAll } = await import('@/pages/HomeAll')
createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/home/all/played']}>
    <Routes><Route path="/home/all/:what" element={<HomeAll />} /></Routes>
  </MemoryRouter>,
)
