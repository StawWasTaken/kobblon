/*
 * How far each emote reaches, as a multiple of the standing body.
 *
 * emotecards.ts frames every emote the same so a wheel of them looks
 * like one person, and it sizes that frame off the furthest any of
 * them reaches. The studio's clips changed which emote that is, and
 * they asked us to re-measure rather than take their numbers: theirs
 * are in model units and ours are multipliers on the standing body.
 */
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { makeK6Body, warmClips, EMOTES, type Emote } from '@/engine'
import '@/index.css'

/* Walked to each emote's whole length, sampled often, so this is the
   furthest it ever reaches and not the furthest at one moment. */
const STEP = 1 / 30

function Report() {
  const [lines, setLines] = useState<string[]>(['measuring...'])
  useEffect(() => {
    void (async () => {
      const out: string[] = []
      const ok = await warmClips()
      const body = await makeK6Body({})
      body.update(0)
      body.object.updateMatrixWorld(true)
      const stand = new THREE.Box3().setFromObject(body.object).getSize(new THREE.Vector3())
      out.push(`clips loaded: ${ok}`)
      out.push(`standing: y ${stand.y.toFixed(3)}  x ${stand.x.toFixed(3)}  z ${stand.z.toFixed(3)}`)
      out.push('')
      let worstTall = 0, worstWide = 0, tallWho = '', wideWho = ''
      for (const e of EMOTES as readonly Emote[]) {
        body.stopEmote(); body.update(1)
        body.emote(e)
        let ty = 0, wx = 0
        for (let t = 0; t < 9; t += STEP) {
          body.update(STEP)
          body.object.updateMatrixWorld(true)
          const s = new THREE.Box3().setFromObject(body.object).getSize(new THREE.Vector3())
          ty = Math.max(ty, s.y); wx = Math.max(wx, Math.max(s.x, s.z))
        }
        const rt = ty / stand.y, rw = wx / Math.max(stand.x, stand.z)
        if (rt > worstTall) { worstTall = rt; tallWho = e }
        if (rw > worstWide) { worstWide = rw; wideWho = e }
        out.push(`${e.padEnd(10)} tall x${rt.toFixed(3)}   wide x${rw.toFixed(3)}`)
      }
      out.push('')
      out.push(`WIDEST REACH : ${wideWho} at x${worstWide.toFixed(3)}  (code has 1.75)`)
      out.push(`TALLEST REACH: ${tallWho} at x${worstTall.toFixed(3)}  (code has 1.42)`)
      setLines(out)
    })()
  }, [])
  return <pre className="min-h-dvh bg-ink p-6 text-xs leading-relaxed text-white">{lines.join('\n')}</pre>
}
createRoot(document.getElementById('root')!).render(<Report />)
