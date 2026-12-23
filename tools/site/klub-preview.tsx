/*
 * The Klub page, mounted bare.
 *
 * With its providers, which it was missing: the page reads `useAuth`
 * and that throws outside `AuthProvider`, so this preview had been
 * showing an empty page and no error anybody looked at. The third time
 * this exact shape has bitten, and the reason `tools/site/` exists.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import '@/index.css'

const plans = [
  { code: 'm1', months: 1, brix: 400, cents: 299, label: 'One month', flag: null, sort: 1 },
  { code: 'm3', months: 3, brix: 1100, cents: 799, label: 'Three months', flag: 'Popular', sort: 2 },
  { code: 'm6', months: 6, brix: 2000, cents: 1499, label: 'Six months', flag: null, sort: 3 },
  { code: 'm12', months: 12, brix: 3600, cents: 2599, label: 'A year', flag: null, sort: 4 },
]
setSupabaseClient({
  rpc: async () => ({ data: [], error: null }),
  from: (name: string) => ({
    select: () => ({
      eq: () => ({
        order: async () => ({ data: name === 'klub_plans' ? plans : [], error: null }),
      }),
      order: async () => ({ data: name === 'klub_plans' ? plans : [], error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
    }),
  }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { default: Klub } = await import('@/pages/Klub')
createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <ToastProvider>
      <AuthProvider>
        <div className="min-h-dvh bg-ink"><Klub /></div>
      </AuthProvider>
    </ToastProvider>
  </MemoryRouter>,
)
