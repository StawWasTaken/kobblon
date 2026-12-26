/*
 * The Kob' Cap worn, at the fit that is live and at a proposed one.
 *
 * A hat's own card is framed on the hat, so it cannot answer the only
 * question that matters about a cap: whether you can see the eyes under
 * it. This wears it on a head instead, at both numbers, side by side.
 *
 * Changing a fit moves the hat for everybody who already owns it, so the
 * two are drawn together rather than one after the other from memory.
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

const LIVE = { p: [0, -0.65, 0.4], r: [0, 90, -2], s: 0.95 }
const PROPOSED = { p: [0, -0.49, 0.38], r: [0, 90, 0], s: 1 }

function Both() {
  const [looks, setLooks] = useState<Record<string, AvatarLook> | null>(null)
  useEffect(() => {
    void (async () => {
      const sel = 'select=content_id,kind,slot,name,fit,'
        + 'mesh:assets!avatar_items_mesh_id_fkey(file_path),'
        + 'texture:assets!avatar_items_texture_id_fkey(file_path),image_path,image_bucket'
      const [cap] = await (await fetch(
        `${URL_}/rest/v1/avatar_items?content_id=eq.1212&${sel}`, { headers: head })).json()
      const [face] = await (await fetch(
        `${URL_}/rest/v1/avatar_items?content_id=eq.1119&${sel}`, { headers: head })).json()
      const pub = (b: string, p?: string | null) => p
        ? `${URL_}/storage/v1/object/public/${b}/${p.split('/').map(encodeURIComponent).join('/')}` : null
      const capPiece = {
        slot: 'hat', kind: cap.kind, name: cap.name,
        meshUrl: await sign(cap.mesh?.file_path),
        meshFormat: cap.mesh?.file_path?.split('.').pop() ?? null,
        textureUrl: await sign(cap.texture?.file_path),
        imageUrl: pub(cap.image_bucket || 'catalog', cap.image_path),
      }
      const facePiece = {
        slot: 'face', kind: face.kind, name: face.name,
        imageUrl: pub(face.image_bucket || 'catalog', face.image_path),
      }
      const make = (fit: unknown): AvatarLook => ({
        body: null, pieces: [facePiece, { ...capPiece, fit: fit as never }],
      })
      setLooks({ live: make(LIVE), proposed: make(PROPOSED) })
    })()
  }, [])

  if (!looks) return <p className="p-8 text-white">Fetching the cap…</p>
  return (
    <div className="flex gap-6 p-6">
      {([['Live', LIVE], ['Proposed', PROPOSED]] as const).map(([name, fit]) => (
        <div key={name} className="flex-1">
          <h2 className="mb-2 font-display text-lg font-extrabold text-white">{name}</h2>
          <p className="mb-2 font-mono text-mini text-muted">{JSON.stringify(fit)}</p>
          <div className="h-[460px] overflow-hidden kob-cut border-2 border-ink-line bg-ink-card">
            <AvatarStage look={looks[name.toLowerCase()]} portrait turning={false} fill />
          </div>
        </div>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink"><Both /></div>,
)
