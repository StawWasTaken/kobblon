/* The real Get Kobblon page, mounted with nothing around it. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import '@/index.css'

const chain: Record<string, unknown> = {}
for (const key of ['select', 'eq', 'order', 'limit', 'ilike', 'in', 'neq', 'maybeSingle', 'single']) {
  chain[key] = () => chain
}
Object.assign(chain, {
  then: (f: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(f),
})

setSupabaseClient({
  from: () => chain,
  rpc: async () => ({ data: [], error: null }),
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

const { default: Download } = await import('@/pages/Download')

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ToastProvider>
      <MemoryRouter>
        <div className="min-h-dvh bg-ink"><Download /></div>
      </MemoryRouter>
    </ToastProvider>
  </AuthProvider>,
)
