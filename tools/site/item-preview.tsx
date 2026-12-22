/* The real Catalog item page, on a stubbed client. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import CatalogItem from '@/pages/CatalogItem'
import '@/index.css'

const item = {
  id: 'i1', content_id: 1469, name: 'Squiggly Stare', kind: 'face', slot: 'face',
  price: 60, preview_path: null, thumbnail_path: null, creator_id: 'u2',
  creator_username: 'Kobblon', creator_display_name: 'Kobblon', creator_avatar_url: null,
  status: 'approved', is_public: true, is_limited: false, sells_until: null,
  created_at: '2026-12-04T10:00:00Z', owners: 1, favourites: 1, stock: null,
  description: 'A face that cannot keep still.',
}

const rpcs: Record<string, unknown> = { avatar_item_page: [item] }

setSupabaseClient({
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }), then: (f: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(f) }) }),
  }),
  rpc: async (name: string) => ({ data: rpcs[name] ?? [], error: null }),
  channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}), unsubscribe() {} }),
  removeChannel: () => {},
  storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/catalog/FACE-1469']}>
    <ToastProvider>
      <AuthProvider>
        <div className="min-h-dvh bg-ink p-6">
          <Routes><Route path="/catalog/:tag" element={<CatalogItem />} /></Routes>
        </div>
      </AuthProvider>
    </ToastProvider>
  </MemoryRouter>,
)
