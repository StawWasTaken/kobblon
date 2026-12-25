/**
 * The cards a body part and a whole bundle draw.
 *
 * Staw's inventory showed twelve placeholder squares. `wornCard` bailed
 * before the draw because a bundle limb has no picture, no shape and no
 * mesh of its own, only a `bundle_key`. This is the proof the draw works
 * once it is allowed to run, limb by limb and whole.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { drawItemCard } from '@/lib/portrait'
import '@/index.css'

const SLOTS = ['head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg'] as const

function Cards() {
  const [shots, setShots] = useState<{ label: string; url: string }[]>([])
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    ;(async () => {
      const out: { label: string; url: string }[] = []
      for (const key of ['kobbert', 'kobella']) {
        /* The whole body, which is what a bundle's own card should be. */
        const whole = await drawItemCard({
          kind: 'bodypart', slot: 'torso', bundleKey: key, wholeBundle: true,
          imageUrl: null, shape: null, meshUrl: null, textureUrl: null,
          meshFormat: null, faceUrl: null,
        }).catch((e) => { console.error('whole', key, e); return null })
        if (whole) out.push({ label: `${key} (whole)`, url: URL.createObjectURL(whole) })
        for (const slot of SLOTS) {
          const one = await drawItemCard({
            kind: 'bodypart', slot, bundleKey: key, wholeBundle: false,
            imageUrl: null, shape: null, meshUrl: null, textureUrl: null,
            meshFormat: null, faceUrl: null,
          }).catch(() => null)
          if (one) out.push({ label: `${key} ${slot}`, url: URL.createObjectURL(one) })
        }
      }
      setShots(out)
      ;(window as unknown as Record<string, unknown>).drew = out.length
      ;(window as unknown as Record<string, unknown>).ready = true
    })()
  }, [])
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 150px)', gap: 8, padding: 8 }}>
      {shots.map((s) => (
        <div key={s.label} style={{ color: '#dfe4f0', fontSize: 11, fontFamily: 'sans-serif' }}>
          <img src={s.url} width={150} height={150} alt={s.label}
               style={{ background: '#222738', borderRadius: 8, display: 'block' }} />
          {s.label}
        </div>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Cards />)
