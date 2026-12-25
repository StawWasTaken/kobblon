/**
 * Staw's own trousers and shirt on the rig, big enough to see an edge.
 *
 * His shot has a pale stripe down the outside of each leg.
 * `bleedPanels` bled eight pixels outward from every panel into
 * whatever was next to it; it only fills still-clear pixels now. This
 * is the after, and his screenshot is the before.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body } from '@/engine/k6body'
import '@/index.css'

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = src
})

function One() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#2a2f3e')
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8894aa, 2.6))
    const sun = new THREE.DirectionalLight(0xffffff, 1.4)
    sun.position.set(5, 12, 8)
    scene.add(sun)
    const camera = new THREE.PerspectiveCamera(26, 900 / 900, 0.1, 400)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(900, 900)
    host.current?.appendChild(renderer.domElement)

    let body: Awaited<ReturnType<typeof makeK6Body>> | null = null
    ;(async () => {
      const made = await makeK6Body({})
      if (!alive) { made.dispose(); return }
      for (const [kind, src] of [['shirt', '/_g/shirt.png'], ['trousers', '/_g/pants.png']] as const) {
        const t = new THREE.Texture(await load(src)); t.needsUpdate = true
        made.dress(kind, t)
      }
      scene.add(made.object)
      body = made
      ;(window as unknown as Record<string, unknown>).lookAt = (z: number) => {
        camera.position.set(0, 5.2, z)
        camera.lookAt(0, 5.0, 0)
        renderer.render(scene, camera)
      }
      ;(window as unknown as Record<string, unknown>).body = made
      ;(window as unknown as Record<string, unknown>).ready = true
    })()

    return () => {
      alive = false
      body?.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
    }
  }, [])
  return <div ref={host} />
}

createRoot(document.getElementById('root')!).render(<One />)
