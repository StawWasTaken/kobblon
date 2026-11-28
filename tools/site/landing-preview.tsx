/*
 * The front page on its own.
 *
 * Everything on it comes from the database, which this container cannot
 * reach, so what this shows is the page's empty shape - which is the one
 * worth checking anyway: a front page that falls over when a shelf comes
 * back with nothing is a front page nobody new ever sees working.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { ThemeProvider } from '@/hooks/useTheme'
import { AuthContext, type AuthValue } from '@/hooks/useAuth'
import { setSupabaseClient } from '@/lib/supabase'
import Landing from '@/pages/Landing'
import '@/index.css'

const chain = () => {
  const result = { data: [], error: null }
  const builder: Record<string, unknown> = {
    then: (done: (value: unknown) => unknown) => Promise.resolve(result).then(done),
  }
  for (const key of ['select', 'eq', 'order', 'limit', 'in', 'is', 'or', 'not', 'range']) builder[key] = () => builder
  builder.maybeSingle = async () => ({ data: null, error: null })
  builder.single = async () => ({ data: null, error: null })
  return builder
}

setSupabaseClient({
  rpc: async () => ({ data: [], error: null }),
  from: () => chain(),
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
  removeChannel: () => {},
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
} as never)

const out = { profile: null, session: null, loading: false } as unknown as AuthValue

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/']}>
    <ThemeProvider>
      <AuthContext.Provider value={out}>
        <ToastProvider><Landing /></ToastProvider>
      </AuthContext.Provider>
    </ThemeProvider>
  </MemoryRouter>,
)
