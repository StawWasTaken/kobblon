/**
 * The walk cycle, as a filmstrip and as a moving body.
 *
 * A moving body can be looked at but not argued about, so this also
 * freezes eight evenly spaced frames of one cycle side by side. A walk
 * that is wrong is obvious in a strip and easy to miss in motion.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { buildBody, loadBundles, type Body, type BundleBook } from '@/engine/k6rig'
import { poseBody, rateFor, type Motion } from '@/engine/k6motion'
import '@/index.css'

const MOTIONS: Motion[] = ['idle', 'walk', 'run', 'jump', 'fall', 'land', 'sit']

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [motion, setMotion] = useState<Motion>('walk')
  const [strip, setStrip] = useState(true)
  const live = useRef({ motion: 'walk' as Motion, strip: true })
  useEffect(() => { live.current = { motion, strip } }, [motion, strip])

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1b1d26')
    const camera = new THREE.PerspectiveCamera(30, 1000 / 440, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1000, 440)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 2.0))
    const sun = new THREE.DirectionalLight(0xffffff, 1.7)
    sun.position.set(10, 20, 14); scene.add(sun)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: '#2b2f3d' }))
    floor.rotation.x = -Math.PI / 2; scene.add(floor)

    void (async () => {
      const book: BundleBook = await loadBundles()
      /* Eight along, one per eighth of a cycle, plus one that moves. */
      const row: Body[] = []
      for (let i = 0; i < 8; i++) {
        const b = await buildBody(book, {})
        if (!on) return
        b.root.position.x = (i - 3.5) * 7.5
        scene.add(b.root); row.push(b)
      }
      /* Exposed so the measuring script can pose and read, rather than
         anybody deciding a walk is fine by looking at it. */
      ;(window as unknown as Record<string, unknown>).__rig = { book, row, poseBody, rateFor }
      const start = performance.now()
      const tick = () => {
        if (!on) return
        const now = (performance.now() - start) / 1000
        const { motion: m, strip: asStrip } = live.current
        const rate = rateFor(m, 1)
        for (let i = 0; i < row.length; i++) {
          const phase = asStrip
            ? (i / row.length) * Math.PI * 2
            : now * rate * Math.PI * 2 + i * 0.7
          const since = asStrip ? (i / row.length) * 0.3 : now % 1.2
          poseBody(book, row[i], m, phase, { since })
          row[i].root.rotation.y = asStrip ? 0 : 0
        }
        renderer.render(scene, camera); requestAnimationFrame(tick)
      }
      tick()
    })()

    camera.position.set(0, 6.5, 40)
    camera.lookAt(0, 4.6, 0)
    return () => { on = false; renderer.dispose(); mount.innerHTML = '' }
  }, [])

  return (
    <div className="space-y-3 p-4">
      <div ref={holder} />
      <div className="flex flex-wrap gap-2">
        {MOTIONS.map((m) => (
          <button key={m} onClick={() => setMotion(m)}
            className={`rounded-lg border-2 px-3 py-1 text-sm font-bold ${
              motion === m ? 'border-brand text-white' : 'border-ink-line text-muted'}`}>{m}</button>
        ))}
        <button onClick={() => setStrip((s) => !s)}
          className="rounded-lg border-2 border-ink-line px-3 py-1 text-sm font-bold text-muted">
          {strip ? 'frozen strip' : 'moving'}
        </button>
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Demo />)
