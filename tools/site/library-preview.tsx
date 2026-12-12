/* The Library page, mounted bare, to look at the rail and the shelves. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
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

const { AuthProvider } = await import('@/hooks/useAuth')
const { ToastProvider } = await import('@/components/ui/Toast')
const { Boundary } = await import('@/components/layout/Boundary')
const { default: Library } = await import('@/pages/Library')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider><Boundary><Library /></Boundary></ToastProvider></AuthProvider></MemoryRouter>,
)
