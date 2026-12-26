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

/*
 * Which item and which proposed fit, from the address bar, so the same
 * page answers the question for a hat, a hair or anything else worn:
 *   ?id=1638&fit={"p":[0.02,0.66,0.01],"r":[0,0,0],"s":0.961}
 * The live fit is read from the item itself, never typed in, because a
 * remembered fit is how the cap came to be compared against a number it
 * had not been at for months.
 */
const params = new URLSearchParams(location.search)
const WHICH = params.get('id') ?? '1212'
const PROPOSED = JSON.parse(params.get('fit') ?? '{"p":[0,-0.49,0.38],"r":[0,90,0],"s":1}')

function Both() {
  const [looks, setLooks] = useState<Record<string, AvatarLook> | null>(null)
  const [live, setLive] = useState<unknown>(null)
  const [name, setName] = useState('')
  useEffect(() => {
    void (async () => {
      const sel = 'select=content_id,kind,slot,name,fit,'
        + 'mesh:assets!avatar_items_mesh_id_fkey(file_path),'
        + 'texture:assets!avatar_items_texture_id_fkey(file_path),image_path,image_bucket'
      const [worn] = await (await fetch(
        `${URL_}/rest/v1/avatar_items?content_id=eq.${WHICH}&${sel}`, { headers: head })).json()
      const [face] = await (await fetch(
        `${URL_}/rest/v1/avatar_items?content_id=eq.1119&${sel}`, { headers: head })).json()
      const pub = (b: string, p?: string | null) => p
        ? `${URL_}/storage/v1/object/public/${b}/${p.split('/').map(encodeURIComponent).join('/')}` : null
      const capPiece = {
        slot: worn.slot, kind: worn.kind, name: worn.name,
        meshUrl: await sign(worn.mesh?.file_path),
        meshFormat: worn.mesh?.file_path?.split('.').pop() ?? null,
        textureUrl: await sign(worn.texture?.file_path),
        imageUrl: pub(worn.image_bucket || 'catalog', worn.image_path),
      }
      const facePiece = {
        slot: 'face', kind: face.kind, name: face.name,
        imageUrl: pub(face.image_bucket || 'catalog', face.image_path),
      }
      const make = (fit: unknown): AvatarLook => ({
        body: null, pieces: [facePiece, { ...capPiece, fit: fit as never }],
      })
      setLooks({ live: make(worn.fit), proposed: make(PROPOSED) })
      setLive(worn.fit)
      setName(worn.name)
    })()
  }, [])

  if (!looks) return <p className="p-8 text-white">Fetching the cap…</p>
  return (
    <div className="flex gap-6 p-6">
      {([['Live', live], ['Proposed', PROPOSED]] as const).map(([label, fit]) => (
        <div key={label} className="flex-1">
          <h2 className="mb-2 font-display text-lg font-extrabold text-white">{label} &middot; {name}</h2>
          <p className="mb-2 font-mono text-mini text-muted">{JSON.stringify(fit)}</p>
          <div className="h-[460px] overflow-hidden kob-cut border-2 border-ink-line bg-ink-card">
            <AvatarStage look={looks[label.toLowerCase()]} portrait turning={false} fill />
          </div>
        </div>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink"><Both /></div>,
)
