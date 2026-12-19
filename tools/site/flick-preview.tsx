/* One flick with its comments open, mounted bare, to look at the layout. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'flick_talk'
      ? [{
          id: 'c1', body: 'amazing '.repeat(40), created_at: new Date().toISOString(),
          author_id: 'o2', author_username: 'staw', author_display_name: 'staw',
          author_avatar_url: null, mine: true,
        }]
      : [],
    error: null,
  }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: {
    from: () => ({
      /* A different picture per item, so a slide is something you can
         actually see happening. */
      getPublicUrl: (path: string) => ({
        data: {
          publicUrl: path === 'b.png' ? '/brand/studio-dark.webp'
            : path === 'c.png' ? '/brand/studio-light.webp'
              : '/brixback/2026/background.png',
        },
      }),
    }),
  },
} as never)

const { AuthProvider } = await import('@/hooks/useAuth')
const { ToastProvider } = await import('@/components/ui/Toast')
const { FlickScreen } = await import('@/components/flicks/FlickScreen')

const one = {
  id: 'f1', content_id: 1474, caption: 'Introducing Flicks!',
  created_at: new Date().toISOString(),
  owner_id: 'o1', owner_username: 'kobblon', owner_display_name: 'Kobblon',
  owner_avatar_url: null,
  audio_id: null, audio_name: 'Robotic Dance', audio_path: null,
  audio_content_id: 1, audio_maker: 'Kobblon',
  items: [
    { kind: 'shot', bucket: 'screens', path: 'a.png', poster_path: null, seconds: 0, world_name: 'Kobblon HQ', world_id: 'w1', world_content_id: 1042, world_emblem_url: '/icons/ui/flicks.png', crop: null },
    { kind: 'shot', bucket: 'screens', path: 'b.png', poster_path: null, seconds: 0, world_name: 'Kobblon HQ', world_id: 'w1', world_content_id: 1042, world_emblem_url: '/icons/ui/flicks.png', crop: null },
    { kind: 'shot', bucket: 'screens', path: 'c.png', poster_path: null, seconds: 0, world_name: 'Kobblon HQ', world_id: 'w1', world_content_id: 1042, world_emblem_url: '/icons/ui/flicks.png', crop: null },
  ],
  faces: [{ face: 'heart', how_many: 12, mine: false }, { face: 'fire', how_many: 7, mine: false }, { face: 'skull', how_many: 3, mine: false }],
  talk: 1, mine: false,
} as never

function Page() {
  const [loud, setLoud] = useState(0)
  return (
    <div className="h-[100dvh] bg-ink-deep">
      <FlickScreen one={one} loud={loud} onVolume={setLoud} onGone={() => {}} onChanged={() => {}} />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><AuthProvider><ToastProvider><Page /></ToastProvider></AuthProvider></MemoryRouter>,
)
