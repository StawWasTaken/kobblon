/* The badge and gamepass page, mounted bare with a fake client. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
/* Its providers: the page reads `useAuth`, which throws outside
   `AuthProvider`, and this harness had been showing nothing. */
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'

import '@/index.css'

const pass = {
  id: 'p1', content_id: 225189, name: 'Golden Rock',
  description: 'This golden rock is a permanent alternative to your feeble normal rock!\nIt deals double the hit points.',
  icon_url: null, price: 37, klub_price: 31, my_price: 37, is_for_sale: true, created_at: '2026-07-24T00:00:00Z',
  world_id: 'w1', world_tag: 1001, world_slug: 'survival-booga', world_name: 'Survival Booga',
  world_emblem: null, owner_id: 'o1', owner_username: 'mrray', owner_display_name: 'MrRay',
  sold: 212, holds: false, shown: true,
}

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'pass_page' ? [pass] : [], error: null,
  }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { default: ThingPage } = await import('@/pages/ThingPage')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/pass/225189']}>
    <ToastProvider>
      <AuthProvider>
        <div className="min-h-dvh bg-ink p-6">
          <Routes><Route path="/pass/:tag" element={<ThingPage />} /></Routes>
        </div>
      </AuthProvider>
    </ToastProvider>
  </MemoryRouter>,
)
