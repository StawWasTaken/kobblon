/* The sticker feed and the make-a-sticker card, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

const me = { id: 'me', username: 'stawrer', display_name: 'Staw' }

const made = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: `0000000${n}-1111-4111-8111-aaaaaaaaaaaa`,
  label: ['Plunk, smug', 'Very big hat', 'My brick', 'Sad brick', 'Happy brick', 'A cat'][n - 1],
  path: `me/${n}.webp`,
  saves: [12, 3, 41, 0, 7, 128][n - 1],
  made_at: new Date().toISOString(),
  maker_id: n % 2 ? 'p2' : 'p3',
  maker_username: n % 2 ? 'marbles' : 'tomtom',
  maker_display_name: n % 2 ? 'Marbles' : 'Tom',
  source: 'upload', source_ref: null, kept: n === 3, mine: false,
}))

const mine = [1, 2, 3].map((n) => ({
  ...made[n - 1], id: `9999999${n}-1111-4111-8111-aaaaaaaaaaaa`,
  maker_id: 'me', maker_username: 'stawrer', maker_display_name: 'Staw', mine: true,
}))

const FACES = ['/stickers/plunk/smug.png', '/stickers/plunk/excited.png', '/stickers/plunk/dizzy.png']

setSupabaseClient({
  rpc: async (name: string) => ({
    data: name === 'beta_state'
      ? [{ name: 'stickers', label: 'Stickers', running: true, in_it: true, ends_at: new Date(Date.now() + 6e8).toISOString(), share: 50 }]
      : name === 'sticker_feed' ? made
        : name === 'stickers_mine' ? mine
          : name === 'stickers_kept' ? [made[2]]
            : name === 'my_media' ? []
              : [],
    error: null,
  }),
  from: (what: string) => (what === 'pictures_by_name'
    ? { select: () => ({ order: () => ({ order: async () => ({
        data: [1, 2, 3].map((n) => ({
          name: `plunk-${n}`, pack: 'plunk', label: `Plunk ${n}`,
          picture: FACES[n - 1], small: FACES[n - 1], draws: 'alone', sort: n,
        })),
        error: null,
      }) }) }) }
    : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: me, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: { id: 'me' } }, error: null }),
    getSession: async () => ({ data: { session: { user: { id: 'me' } } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: {
    from: () => ({
      getPublicUrl: (path: string) => ({
        data: { publicUrl: FACES[Math.abs(path.length * 7) % FACES.length] },
      }),
    }),
  },
} as never)

const Stickers = (await import('@/pages/Stickers')).default
const { StickerCard } = await import('@/components/chat/StickerCard')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter initialEntries={['/stickers']}>
    <div className="bg-ink-base">
      <Routes><Route path="/stickers" element={<Stickers />} /></Routes>
      {/* The picker, with Yours and Kept on the rail. */}
      <div className="mx-auto w-[22rem] border-2 border-ink-line bg-ink-raised">
        <StickerCard onPick={() => {}} onClose={() => {}} onMake={() => {}} />
      </div>
    </div>
  </MemoryRouter>,
)
