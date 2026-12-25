/**
 * Close on the shoulder and the back, hunting a seam.
 *
 * Round 125: "on @rustyfrox there is still a thin line over each
 * shoulder and a pale edge down one side of the back". A solid sheet
 * shows that far better than any real garment: one flat colour
 * everywhere means every pixel that is not that colour is a gap.
 *
 * Needs `public/_g/solid.png`, a 585 by 559 sheet of one colour.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body } from '@/engine/k6body'
import '@/index.css'

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = src
})

function Close() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#ffffff')
    scene.add(new THREE.HemisphereLight(0xffffff, 0xdddddd, 3.0))
    const sun = new THREE.DirectionalLight(0xffffff, 1.2)
    sun.position.set(4, 10, 8)
    scene.add(sun)
    const camera = new THREE.PerspectiveCamera(26, 1500 / 700, 0.1, 400)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1500, 700)
    host.current?.appendChild(renderer.domElement)

    type Made = Awaited<ReturnType<typeof makeK6Body>>
    let made: Made | null = null
    ;(async () => {
      const body = await makeK6Body({})
      if (!alive) { body.dispose(); return }
      /* A skin nothing like the garment, so a gap is unmistakable. */
      body.paint({
        Head: '#ff2d2d', Torso: '#ff2d2d', LeftArm: '#ff2d2d',
        RightArm: '#ff2d2d', LeftLeg: '#ff2d2d', RightLeg: '#ff2d2d',
      })
      for (const kind of ['shirt', 'trousers'] as const) {
        const art = await load('/_g/solid.png')
        const t = new THREE.Texture(art); t.needsUpdate = true
        body.dress(kind, t)
      }
      scene.add(body.object)
      made = body
      ;(window as unknown as Record<string, unknown>).lookAt =
        (x: number, y: number, z: number, at: number) => {
          camera.position.set(x, y, z)
          camera.lookAt(0, at, 0)
          renderer.render(scene, camera)
        }
      ;(window as unknown as Record<string, unknown>).ready = true
    })()

    return () => {
      alive = false
      made?.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
    }
  }, [])
  return <div ref={host} />
}

createRoot(document.getElementById('root')!).render(<Close />)
