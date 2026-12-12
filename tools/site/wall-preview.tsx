/* The media gallery, its viewer, and a dialog opened from inside it. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

setSupabaseClient({
  rpc: async () => ({ data: null, error: null }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '/icons/ui/flicks.png' } }) }) },
} as never)

const { AuthProvider } = await import('@/hooks/useAuth')
const { ToastProvider } = await import('@/components/ui/Toast')
const { MediaGallery } = await import('@/components/media/MediaWall')

const one = {
  kind: 'shot', id: 's1', content_id: 7, bucket: 'screens', title: 'A picture',
  path: 'a.png', poster_path: null, seconds: 0, mine_only: false, off_world: false,
  view_count: 0, at: new Date().toISOString(), owner_id: 'o1', owner_username: 'staw',
  owner_display_name: 'staw', owner_avatar_url: null, crop: null,
  world_id: null, world_name: null, world_slug: null, world_content_id: null,
  privacy: 'everyone',
} as never

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider>
    <div className="min-h-[100dvh] bg-ink-deep p-6">
      <MediaGallery items={[one]} mine />
    </div>
  </ToastProvider></AuthProvider></MemoryRouter>,
)
