/*
 * The four pages Staw named, mounted for real.
 *
 * Catalog, Communities, My Avatar and Staff, imported rather than
 * drawn, over a stubbed client. Pick one with the hash: `#/communities`.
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
  is_superadmin: true,
}

const communities = Array.from({ length: 12 }, (_, i) => ({
  id: `c${i}`, content_id: 300 + i, slug: `group-${i}`,
  name: ['Builders Guild', 'Obby Makers', 'The Red Room', 'Kobblon Racing', 'Pixel Artists',
         'Sound Lab', 'Night Shift', 'First Ground Fans', 'Mesh Heads', 'Trade Floor',
         'Newcomers', 'Staff Watch'][i],
  description: 'A place for people who build things together on Kobblon.',
  icon_url: null, banner_url: null, member_count: 4200 - i * 311,
  is_verified: i < 3, owner_id: 'u1', created_at: ago((i + 1) * day),
}))

const items = Array.from({ length: 24 }, (_, i) => ({
  id: `i${i}`, content_id: 900 + i, name: `Thing ${i + 1}`,
  kind: ['shirt', 'hat', 'hair', 'trousers'][i % 4],
  price: i % 3 === 0 ? 0 : 20 + i, preview_path: null, thumbnail_path: null,
  creator_id: 'u1', creator_username: 'StawWasTaken', status: 'approved',
  is_limited: i % 7 === 0, created_at: ago(i * 3600e3), stock: null,
}))

const staff = [
  { id: 'u1', username: 'StawWasTaken', display_name: 'Staw', role: 'owner', avatar_url: null },
  { id: 'u2', username: 'Kobby', display_name: 'Kobby', role: 'moderator', avatar_url: null },
]

const tables: Record<string, unknown> = {
  profiles: me, communities, avatar_items: items, assets: items,
}

const make = (name: string) => {
  const rows = tables[name]
  const chain: Record<string, unknown> = {}
  for (const key of ['select', 'eq', 'neq', 'in', 'is', 'order', 'limit', 'range', 'ilike', 'or', 'not', 'filter', 'gte', 'lte', 'contains', 'overlaps']) {
    chain[key] = () => chain
  }
  Object.assign(chain, {
    maybeSingle: async () => ({ data: Array.isArray(rows) ? rows[0] : rows, error: null }),
    single: async () => ({ data: Array.isArray(rows) ? rows[0] : rows, error: null }),
    then: (f: (v: unknown) => unknown) =>
      Promise.resolve({ data: Array.isArray(rows) ? rows : [], error: null, count: Array.isArray(rows) ? rows.length : 0 }).then(f),
    update: () => chain, insert: () => chain, upsert: () => chain, delete: () => chain,
  })
  return chain
}

const rpcs: Record<string, unknown> = {
  browse_communities: communities,
  list_communities: communities,
  my_communities: communities.slice(0, 2),
  avatar_shelf: items,
  recommended_avatar_items: items,
  item_of_the_day: items,
  browse_catalog: items,
  catalog_page: items,
  list_catalog: items,
  staff_list: staff,
  my_avatar: { pieces: [] },
  list_owned_items: items,
  my_wardrobe: items,
}

setSupabaseClient({
  from: (name: string) => make(name),
  rpc: async (name: string) => ({ data: rpcs[name] ?? [], error: null }),
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}), unsubscribe() {} }),
  removeChannel: () => {},
  storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'staw@kobblon.com' } } }, error: null }),
    getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

const { default: Catalog } = await import('@/pages/Catalog')
const { default: Communities } = await import('@/pages/Communities')
const { default: MyAvatar } = await import('@/pages/MyAvatar')
const { default: Staff } = await import('@/pages/Staff')

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ToastProvider>
      <MemoryRouter initialEntries={[window.location.hash.slice(1) || '/catalog']}>
        <div className="min-h-dvh bg-ink">
          <Routes>
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/communities" element={<Communities />} />
            <Route path="/avatar" element={<MyAvatar />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="*" element={<Catalog />} />
          </Routes>
        </div>
      </MemoryRouter>
    </ToastProvider>
  </AuthProvider>,
)
