/* The wall, mounted bare, with a couple of posts and a mention. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const me = { id: 'me', username: 'stawrer', display_name: 'Staw' }
const posts = [{
  id: 1, wall_id: 'me', author_id: 'p2', body: 'look at this @marbles, it is daft',
  pinned: true, created_at: new Date().toISOString(), edited_at: null, replies: 2,
  author_username: 'marbles', author_display_name: 'Marbles', author_avatar_url: null,
  media_kind: null, media_id: null, media_path: null, media_poster: null,
  media_world: null, media_world_slug: null, media_world_tag: null,
}]

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'wall_of' ? posts
      : name === 'people_named' ? [{ username: 'marbles', id: 'p2', display_name: 'Marbles', avatar_url: null, content_id: 2 }]
        : name === 'may_write_wall' ? true
          : name === 'people_list' ? [{ id: 'p2', username: 'marbles', display_name: 'Marbles', avatar_url: null }]
            : [],
    error: null,
  }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: me, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: { id: 'me' } }, error: null }),
    getSession: async () => ({ data: { session: { user: { id: 'me' } } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { Wall } = await import('@/components/social/Wall')
createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="bg-ink-base p-6">
      <Wall person={{ id: 'me', display_name: 'Staw' }} />
    </div>
  </MemoryRouter>,
)
