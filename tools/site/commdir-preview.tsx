/* The Communities directory: rail, grid, pages. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import '@/index.css'

const names = [
  'Kobville Fans', 'Builders Union', 'Night Racers', 'Pixel Bakery', 'Sky Pirates',
  'Brick Lab', 'Cosy Cafe', 'Speedrun Club', 'Kobby Appreciation', 'Map Makers',
  'Trade Hall', 'Colour Crew', 'Tiny Towns', 'Loud Birds', 'Deep Divers',
  'Garden Party', 'Paper Planes', 'Red Rocket', 'Soft Clouds', 'Hat Collectors',
  'Quiet Woods', 'Big Jumps', 'Neon Street', 'Sticker Gang', 'Last Light',
  'Moon Market', 'Glass Tower', 'Open Road',
]
const rows = names.map((name, i) => ({
  id: `c${i}`, owner_id: 'u1', slug: `c${i}`, name,
  description: i % 3 ? 'Come and build with us, everybody welcome!' : '',
  icon_url: null, banner_url: null, join_policy: 'open',
  is_verified: i % 4 === 0, member_count: 4200 - i * 97, funds: 100 * i,
  is_removed: false, content_id: i, created_at: '2025-04-02T00:00:00Z',
}))

const result = { data: rows, error: null }
const chain: Record<string, unknown> = {}
for (const key of ['select', 'eq', 'order', 'limit', 'ilike', 'in', 'neq']) {
  chain[key] = () => chain
}
Object.assign(chain, { then: (f: (v: unknown) => unknown) => Promise.resolve(result).then(f) })

setSupabaseClient({
  from: () => chain,
  rpc: async () => ({ data: [], error: null }),
  auth: { getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any)

const { default: Communities } = await import('@/pages/Communities')

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ToastProvider>
      <MemoryRouter>
        <div className="min-h-dvh bg-ink">
          <Communities />
        </div>
      </MemoryRouter>
    </ToastProvider>
  </AuthProvider>,
)
