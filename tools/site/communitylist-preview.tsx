/* The Communities directory, mounted bare with made-up Communities. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const names = [
  'Cooki3\u2019s Kobville', 'Build Team Nine', 'The Quarry Crew', 'Pixel Pushers',
  'Night Market', 'Brick Lab', 'Sunset Drivers', 'Kobblon Speedrunners',
  'Hat Collectors', 'First Ground Fans',
]
const rows = names.map((name, i) => ({
  id: String(i),
  content_id: 100 + i,
  owner_id: 'u1',
  slug: 'c' + i,
  name,
  description: i % 3 === 0
    ? 'A place for people who like the thing. Come in, say hello, stay a while and build something daft with us.'
    : i % 3 === 1 ? 'Short one.' : '',
  icon_url: null,
  banner_url: null,
  join_policy: 'open',
  is_verified: i % 4 === 0,
  member_count: 4200 - i * 377,
  funds: 100 * i,
  is_removed: false,
  created_at: new Date(Date.now() - i * 9 * 86_400_000).toISOString(),
}))

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'member_communities' ? rows.slice(0, 2) : [],
    error: null,
  }),
  /* `listCommunities` is a table read, not an rpc, so the builder has to
     answer to every link in the chain and then to `await`. */
  from: () => {
    const chain: Record<string, unknown> = {}
    for (const key of ['select', 'eq', 'order', 'limit', 'ilike']) chain[key] = () => chain
    chain.maybeSingle = async () => ({ data: null, error: null })
    chain.then = (go: (r: unknown) => unknown) => go({ data: rows, error: null })
    return chain
  },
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
const { default: Communities } = await import('@/pages/Communities')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider><Boundary><Communities /></Boundary></ToastProvider></AuthProvider></MemoryRouter>,
)
