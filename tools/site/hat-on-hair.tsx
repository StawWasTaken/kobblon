/*
 * A hat over hair, placed by its maker and placed by settleHats.
 *
 * Staw asked for hats to adjust to the hair underneath. This is the
 * pair of pictures that says whether it works: the same hat over the
 * same hair, once with `meets: 'ignores'` (what every hat does today)
 * and once with `meets: 'sits'`.
 *
 * ?hat=1212&hair=1632 to try another pair.
 */
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { AvatarStage, type AvatarLook } from '@/components/avatar/AvatarStage'
import '@/index.css'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string
const head = { apikey: KEY, Authorization: `Bearer ${KEY}` }

const sign = async (path?: string | null) => {
  if (!path) return null
  const got = await fetch(`${URL_}/storage/v1/object/sign/uploads/${path}`, {
    method: 'POST', headers: { ...head, 'content-type': 'application/json' },
    body: JSON.stringify({ expiresIn: 3600 }),
  })
  if (!got.ok) return null
  const { signedURL } = await got.json()
  return signedURL ? `${URL_}/storage/v1${signedURL}` : null
}

const params = new URLSearchParams(location.search)
const HAT = params.get('hat') ?? '1212'
const HAIR = params.get('hair') ?? '1632'

const sel = 'select=content_id,kind,slot,name,fit,'
  + 'mesh:assets!avatar_items_mesh_id_fkey(file_path),'
  + 'texture:assets!avatar_items_texture_id_fkey(file_path),image_path,image_bucket'

const pub = (b: string, p?: string | null) => p
  ? `${URL_}/storage/v1/object/public/${b}/${p.split('/').map(encodeURIComponent).join('/')}` : null

async function pieceOf(contentId: string) {
  const [row] = await (await fetch(
    `${URL_}/rest/v1/avatar_items?content_id=eq.${contentId}&${sel}`, { headers: head })).json()
  if (!row) return null
  return {
    row,
    piece: {
      slot: row.slot, kind: row.kind, name: row.name,
      meshUrl: await sign(row.mesh?.file_path),
      meshFormat: row.mesh?.file_path?.split('.').pop() ?? null,
      textureUrl: await sign(row.texture?.file_path),
      imageUrl: pub(row.image_bucket || 'catalog', row.image_path),
    },
  }
}

function Both() {
  const [looks, setLooks] = useState<Record<string, AvatarLook> | null>(null)
  const [names, setNames] = useState('')

  useEffect(() => {
    void (async () => {
      const hat = await pieceOf(HAT)
      const hair = await pieceOf(HAIR)
      const face = await pieceOf('1119')
      if (!hat || !hair) { setNames('could not read those two'); return }

      const make = (meets: string): AvatarLook => ({
        body: null,
        pieces: [
          ...(face ? [face.piece] : []),
          { ...hair.piece, fit: hair.row.fit as never },
          { ...hat.piece, fit: { ...(hat.row.fit ?? {}), meets } as never },
        ],
      })
      setLooks({ ignores: make('ignores'), sits: make('sits') })
      setNames(`${hat.row.name} over ${hair.row.name}`)
    })()
  }, [])

  if (!looks) return <p className="p-8 text-white">{names || 'Fetching…'}</p>
  return (
    <div className="p-6">
      <h1 className="mb-3 font-display text-xl font-extrabold text-white">{names}</h1>
      <div className="flex gap-6">
        {(['ignores', 'sits'] as const).map((meets) => (
          <div key={meets} className="flex-1">
            <h2 className="mb-2 font-display text-base font-extrabold text-white">
              meets: {meets}{meets === 'ignores' ? ' (what it does today)' : ''}
            </h2>
            <div className="h-[460px] overflow-hidden kob-cut border-2 border-ink-line bg-ink-card">
              <AvatarStage look={looks[meets]} portrait turning={false} fill />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink"><Both /></div>,
)
