/* The Creator Hub's rooms, with Worlds and assets in them. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import { WorkingAsProvider } from '@/components/create/WorkingAs'
import { CreateWorlds, CreateInventory } from '@/pages/CreateHub'
import '@/index.css'

const worlds = Array.from({ length: 3 }, (_, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`, content_id: 1069 + i,
  name: ['First Ground', 'Sky Yard', 'The Pit'][i], is_published: i < 2,
  archived_at: null, visits: 469, likes: 20, updated_at: new Date(Date.now() - 8 * 3600e3).toISOString(),
  emblem_path: null, owner_id: 'u1',
}))

const assets = Array.from({ length: 10 }, (_, i) => ({
  id: `a${i}`, content_id: 1100 + i, name: `Asset ${i + 1}`,
  kind: ['image', 'audio', 'mesh', 'build', 'font'][i % 5],
  price: i % 2 ? 0 : 15, creator_id: 'u1', creator_username: 'StawWasTaken',
  created_at: new Date().toISOString(), file_path: null, preview_path: null, uses: 3, rating: 4,
}))

const rpcs: Record<string, unknown> = {
  my_worlds: worlds, list_worlds: worlds, worlds_i_own: worlds,
  my_assets: assets, owned_assets: assets, marketplace: assets, browse_assets: assets,
  my_inventory: assets, build_targets: [],
}

setSupabaseClient({
  from: () => ({ select: () => ({ eq: () => ({ order: () => ({ then: (f: (v: unknown) => unknown) => Promise.resolve({ data: worlds, error: null }).then(f) }) }) }) }),
  rpc: async (name: string) => ({ data: rpcs[name] ?? [], error: null }),
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}), unsubscribe() {} }),
  removeChannel: () => {},
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), createSignedUrl: async () => ({ data: null, error: null }) }) },
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <ToastProvider>
      <AuthProvider>
        <WorkingAsProvider>
          <div className="min-h-dvh bg-ink p-6">
            {/* The rooms read their data off the router's outlet
                context, exactly as the real Hub hands it down. */}
            <Routes>
              <Route
                element={(
                  <Outlet context={{
                    openUpload: () => {},
                    inventory: { data: assets, loading: false, error: null, reload: () => {} },
                  }} />
                )}
              >
                <Route path="/" element={<div className="space-y-12"><CreateWorlds /><CreateInventory /></div>} />
              </Route>
            </Routes>
          </div>
        </WorkingAsProvider>
      </AuthProvider>
    </ToastProvider>
  </MemoryRouter>,
)
