/*
 * `WorkingAsMenu` with nothing around it.
 *
 * No `AuthProvider`, no `WorkingAsProvider`, no router, no page - which
 * is exactly how the Workspace mounts it. If it throws here, their
 * panel goes blank and the bug report is "a panel went blank", which
 * nobody can act on. That has happened three times on this project.
 */
import { createRoot } from 'react-dom/client'
import { setSupabaseClient } from '@/lib/supabase'
import { WorkingAsMenu } from '@/components/create/WorkingAs'
import '@/index.css'

setSupabaseClient({
  from: () => ({ select: () => ({ then: (f: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(f) }) }),
  rpc: async () => ({ data: [], error: null }),
  auth: { getSession: async () => ({ data: { session: null }, error: null }) },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

const them = {
  id: 'u1', username: 'Kobblon', display_name: 'Kobblon', avatar_url: null,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink p-8">
    <div className="w-64">
      {/* Handed a profile, the way an application with its own session
          would. No provider anywhere above it. */}
      <WorkingAsMenu profile={them} />
    </div>
  </div>,
)
