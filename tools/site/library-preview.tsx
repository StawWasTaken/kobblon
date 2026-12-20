/* The Library page, mounted bare, to look at the rail and the shelves. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const worlds = Array.from({ length: 7 }, (_, i) => ({
  id: String(i),
  content_id: 1000 + i,
  name: ['First Ground', 'Tower of Pain', 'Sunset Drive', 'The Quarry', 'Blok Party', 'Deep Six', 'Night Market'][i],
  description: 'A place to run around in.',
  owner_id: '11111111-1111-1111-1111-111111111111',
  is_published: i < 5,
  visit_count: 4200 - i * 517,
  like_count: 120 - i * 9,
  cover_url: null,
  emblem: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}))

const folders = [
  { id: 'f1', name: 'Brixbacks', items: 3, auto: true },
  { id: 'f2', name: 'Best shots', items: 2, auto: false },
]
const media = Array.from({ length: 5 }, (_, i) => ({
  id: 'm' + i,
  kind: i % 2 ? 'clip' : 'shot',
  url: null,
  poster_url: null,
  folder_id: i < 2 ? 'f2' : null,
  is_published: false,
  created_at: new Date().toISOString(),
}))

setSupabaseClient({
  rpc: async (name: string) => ({ data: name === 'my_worlds' ? worlds
      : name === 'my_media_folders' ? folders
      : name === 'my_media' ? media
      : [], error: null }),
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
const { Boundary } = await import('@/components/layout/Boundary')
const { default: Library } = await import('@/pages/Library')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider><Boundary><Library /></Boundary></ToastProvider></AuthProvider></MemoryRouter>,
)
