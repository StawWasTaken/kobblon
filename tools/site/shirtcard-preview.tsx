/**
 * Six real shirts drawn through `drawItemCard`.
 *
 * Staw: the 2D previews of clothing are all the same. The Catalog has no
 * stored card for any item, so every garment card is drawn in the browser
 * from the item's sheet, and this is the thing that draws them. Six
 * different sheets in, six pictures out: if they come out alike, the
 * drawing is not using the sheet it was handed.
 */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { drawPortrait } from '@/lib/portrait'
import '@/index.css'

const SHIRTS = [
  [1205, 'The Loskwea shirt', '3c7dc6ac-3e81-419d-800d-3bfcf9b83217/353565e2-9b81-4913-903e-fa8c7f8dbb02.png'],
  [1221, 'Kobblon Shirt', '34cac377-b67b-4c8b-9148-1c7cf5f78a7e/a0920fcd-7686-4537-be5d-8ef467b86d18.png'],
  [1339, 'Regal Noir Suit', 'c2add604-86b1-49cd-b30c-a87372eaf81e/aed232e8-e711-4df8-8abd-bda14020a014.png'],
  [1385, 'Kobkob T-shirt', '34cac377-b67b-4c8b-9148-1c7cf5f78a7e/5b0ac0e7-6491-4e7a-844e-8ab0c64f4917.png'],
  [1272, 'Royal Brown shirt', '8038efca-154b-413c-b15d-bc61cdf39371/3b9cc828-0df7-4431-9e60-71108818af55.jpg'],
] as const

const base = import.meta.env.VITE_SUPABASE_URL

function Cards() {
  const [rows, setRows] = useState<{ frame: string; made: { name: string; url: string | null }[] }[]>([])
  useEffect(() => {
    void (async () => {
      const out: { frame: string; made: { name: string; url: string | null }[] }[] = []
      for (const frame of ['shirt', 'body'] as const) {
        const made: { name: string; url: string | null }[] = []
        for (const [, name, path] of SHIRTS) {
          const imageUrl = `${base}/storage/v1/object/public/catalog/${path}`
          let url: string | null = null
          try {
            const blob = await drawPortrait(
              { body: {}, pieces: [{ slot: 'shirt', imageUrl }] } as never,
              null as never,
              frame as never,
            )
            url = blob ? URL.createObjectURL(blob as unknown as Blob) : null
          } catch (e) { console.log('FAILED', name, String(e)) }
          made.push({ name, url })
        }
        out.push({ frame, made })
      }
      setRows(out)
      ;(window as never as Record<string, unknown>).ready = true
    })()
  }, [])
  return (
    <div className="p-4">
      {rows.map((row) => (
        <div key={row.frame} className="mb-4">
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted">
            {row.frame === 'shirt' ? 'now: framed on the garment' : 'instead: the whole dummy'}
          </p>
          <div className="flex flex-wrap gap-3">
            {row.made.map((m, i) => (
              <div key={i} className="w-36">
                {m.url ? <img src={m.url} className="w-36 rounded-xl bg-ink-card" />
                       : <div className="flex h-36 w-36 items-center justify-center rounded-xl bg-danger-soft text-xs">null</div>}
                <p className="mt-1 text-center text-[11px] text-muted">{m.name}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Cards />)
