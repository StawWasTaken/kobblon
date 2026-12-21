/*
 * The real Creator Hub, mounted with nothing around it.
 *
 * The two older harnesses next to this one (`hub-preview`,
 * `creator-hub-preview`) hand-draw a proposal; they do not import the
 * pages, so a change to the Hub is invisible in them. This one mounts
 * `CreateHub` and its routes over a stubbed client, so what is on screen
 * is what ships. Pick a room with the hash: `#/create/worlds`.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import '@/index.css'

const day = 864e5
const ago = (n: number) => new Date(Date.now() - n).toISOString()

const me = {
  id: 'u1', username: 'StawWasTaken', display_name: 'StawWasTaken',
  avatar_url: null, is_verified: true, role: 'owner', pixels: 4200,
}

const worlds = [
  {
    id: 'w1', content_id: 1069, name: 'First Ground', slug: 'first-ground',
    owner_id: 'u1', is_published: true, visit_count: 442, like_count: 20,
    emblem_url: null, cover_url: null, updated_at: ago(8 * 60000), archived_at: null,
  },
  {
    id: 'w2', content_id: 1102, name: 'Kobville', slug: 'kobville',
    owner_id: 'u1', is_published: false, visit_count: 0, like_count: 0,
    emblem_url: null, cover_url: null, updated_at: ago(2 * day), archived_at: null,
  },
]

const uploads = [
  { id: 'a1', content_id: 51, kind: 'image', name: 'Brick wall', status: 'approved', created_at: ago(day), price: 0, creator_id: 'u1' },
  { id: 'a2', content_id: 52, kind: 'audio', name: 'Footsteps', status: 'pending', created_at: ago(3 * day), price: 5, creator_id: 'u1' },
  { id: 'a3', content_id: 53, kind: 'mesh', name: 'Lamp post', status: 'approved', created_at: ago(9 * day), price: 12, creator_id: 'u1' },
]

const tables: Record<string, unknown> = {
  profiles: me,
  worlds,
  assets: uploads,
}

const make = (name: string) => {
  const rows = tables[name]
  const chain: Record<string, unknown> = {}
  for (const key of ['select', 'eq', 'neq', 'in', 'is', 'order', 'limit', 'range', 'ilike', 'or', 'not', 'filter']) {
    chain[key] = () => chain
  }
  Object.assign(chain, {
    maybeSingle: async () => ({ data: Array.isArray(rows) ? rows[0] : rows, error: null }),
    single: async () => ({ data: Array.isArray(rows) ? rows[0] : rows, error: null }),
    then: (f: (v: unknown) => unknown) =>
      Promise.resolve({ data: Array.isArray(rows) ? rows : [], error: null }).then(f),
    update: () => chain,
    insert: () => chain,
    upsert: () => chain,
    delete: () => chain,
  })
  return chain
}

const rpcs: Record<string, unknown> = {
  my_worlds: worlds,
  list_own_assets: uploads,
  my_inventory: uploads,
  world_genres: [
    { id: 1, name: 'Obby' }, { id: 2, name: 'Racing' }, { id: 3, name: 'Hangout' },
  ],
  world_media: [],
  creator_analytics: uploads.map((one, i) => ({
    asset_id: one.id, content_id: one.content_id, kind: one.kind, name: one.name,
    views: 900 - i * 211, uses: 40 - i * 9, pending_requests: i === 1 ? 2 : 0,
  })),
}

setSupabaseClient({
  from: (name: string) => make(name),
  rpc: async (name: string) => ({ data: rpcs[name] ?? [], error: null }),
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}), unsubscribe() {} }),
  removeChannel: () => {},
  auth: {
    getSession: async () => ({
      data: { session: { user: { id: 'u1', email: 'staw@kobblon.com' } } },
      error: null,
    }),
    getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

const hub = await import('@/pages/CreateHub')
const { default: CreateHub, CreateOverview, CreateWorlds, CreateMarketplace, CreateInventory, CreateAnalytics } = hub
const { default: CreateUploads } = await import('@/pages/CreateUploads')
const { default: CreateAvatarItems } = await import('@/pages/CreateAvatarItems')
const { default: CreateAds } = await import('@/pages/CreateAds')
const { default: CreateWorld } = await import('@/pages/CreateWorld')

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ToastProvider>
      <MemoryRouter initialEntries={[window.location.hash.slice(1) || '/create']}>
        <div className="min-h-dvh bg-ink">
          <Routes>
            <Route path="/create" element={<CreateHub />}>
              <Route index element={<CreateOverview />} />
              <Route path="worlds" element={<CreateWorlds />} />
              <Route path="uploads" element={<CreateUploads />} />
              <Route path="marketplace" element={<CreateMarketplace />} />
              <Route path="inventory" element={<CreateInventory />} />
              <Route path="analytics" element={<CreateAnalytics />} />
              <Route path="avatar" element={<CreateAvatarItems />} />
              <Route path="ads" element={<CreateAds />} />
              <Route path="worlds/:id" element={<CreateWorld />} />
            </Route>
          </Routes>
        </div>
      </MemoryRouter>
    </ToastProvider>
  </AuthProvider>,
)
