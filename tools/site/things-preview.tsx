/* The badge and gamepass editor, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
/* Its providers: the page reads `useAuth`, which throws outside
   `AuthProvider`, and this harness had been showing nothing. */
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'

import '@/index.css'

const passes = [
  { id: 'p1', content_id: 1472, world_id: 'w1', name: 'Support', description: 'Support Kobblon lol', icon_url: null, price: 25, is_for_sale: true },
  { id: 'p2', content_id: 1473, world_id: 'w1', name: 'Golden Rock', description: null, icon_url: null, price: 0, is_for_sale: false },
]
setSupabaseClient({
  rpc: async (name: string) => ({ data: name === 'passes_of' ? passes : [], error: null }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { MakeThings } = await import('@/components/worlds/MakeThings')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <ToastProvider>
      <AuthProvider>
        <div className="min-h-dvh bg-ink-base p-6">
          <MakeThings worldId="w1" kind="pass" />
        </div>
      </AuthProvider>
    </ToastProvider>
  </MemoryRouter>,
)
