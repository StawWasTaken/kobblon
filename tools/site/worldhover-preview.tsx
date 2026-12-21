/* The square tile and the wide one, side by side, to look at the hover stroke. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { WorldCard } from '@/components/worlds/WorldCard'
import { WorldFeature } from '@/components/worlds/Shelf'
import type { World } from '@/lib/api'
import '@/index.css'

const world = {
  id: 1069, name: 'First Ground', slug: 'first-ground', owner_id: 'u1',
  owner: { username: 'Kobblon', is_verified: true },
  cover_url: null, emblem_url: null, cover_is_video: false,
  likes: 20, dislikes: 0, visits: 442, playing: 0, is_published: true,
} as unknown as World

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="min-h-dvh bg-ink p-10">
      <div className="flex items-start gap-8">
        <div id="square" className="w-36"><WorldCard world={world} creator={false} /></div>
        <WorldFeature world={world} />
      </div>
    </div>
  </MemoryRouter>,
)
