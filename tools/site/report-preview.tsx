/* The report card, mounted bare, to look at it against the house style. */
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
const { ReportDialog } = await import('@/components/social/ReportDialog')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider>
    <div className="h-[100dvh] bg-ink-deep">
      <ReportDialog
        open
        onClose={() => {}}
        targetType="flick"
        targetId="f1"
        targetName="Introducing Flicks!"
      />
    </div>
  </ToastProvider></AuthProvider></MemoryRouter>,
)
