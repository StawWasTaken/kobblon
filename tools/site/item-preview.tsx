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
  status: 'approved', is_public: true, is_limited: true,
  sells_until: '2026-12-04T00:00:00Z',
  created_at: '2026-12-04T10:00:00Z', owners: 1, favourites: 1, stock: null,
  description: 'A face that cannot keep still.',
}

const sellers = [
  { id: 'o1', price: 500, seller_id: 'u9', seller_username: 'Kobblon', created_at: '2026-12-05' },
  { id: 'o2', price: 640, seller_id: 'u8', seller_username: 'Staw', created_at: '2026-12-06' },
]

const rpcs: Record<string, unknown> = {
  avatar_item_page: [item],
  resale_offers: sellers,
  item_resale_offers: sellers,
  resale_prices: [{ cheapest: 500, average: 560, sold: 3, peak: 640 }],
  item_resale_prices: [{ cheapest: 500, average: 560, sold: 3, peak: 640 }],
  resale_history: [
    { day: '2026-12-04', cheapest: 300, dearest: 300 },
    { day: '2026-12-05', cheapest: 450, dearest: 500 },
    { day: '2026-12-06', cheapest: 500, dearest: 640 },
  ],
}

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
