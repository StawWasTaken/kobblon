/**
 * Real garments off the Catalog, on the new rig.
 *
 * Staw: "test on existant clothes". Drawn sheets prove the mechanism
 * and prove nothing about what people actually uploaded: of the first
 * forty garments on Kobblon, ten are 585 by 559 and the rest are
 * thirteen different sizes, 420 by 401 the most common and one at 2110
 * by 2016.
 *
 * The art is not in the repository: it belongs to the people who made
 * it. Put the sheets you want to look at in `public/_g/` under the
 * names below and they appear; any that are missing are skipped, so
 * the page still runs with none of them.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body } from '@/engine/k6body'
import type { Clothing } from '@/engine/clothes'
import '@/index.css'

const WORN: { file: string; kind: Clothing; also?: string }[] = [
  { file: 'y2kpants.png', kind: 'trousers' },
  { file: 'y2kshirt.png', kind: 'shirt' },
  { file: 'kobkob.png', kind: 'shirt' },
  { file: 'loskwea.png', kind: 'shirt' },
  { file: 'hoodie.png', kind: 'shirt' },
  { file: 'rbpant.jpg', kind: 'trousers' },
]

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const img = new Image()
  img.onload = () => ok(img)
  img.onerror = () => no(new Error(src))
  img.src = src
})

function Row() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222b')
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2.6))
    const sun = new THREE.DirectionalLight(0xffffff, 1.9)
    sun.position.set(5, 12, 9)
    scene.add(sun)
    const camera = new THREE.PerspectiveCamera(34, 1700 / 470, 0.1, 400)
    camera.position.set(0, 6, 32)
    camera.lookAt(0, 5, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1700, 470)
    host.current?.appendChild(renderer.domElement)

    type Made = Awaited<ReturnType<typeof makeK6Body>>
    const made: Made[] = []
    ;(async () => {
      for (let i = 0; i < WORN.length; i++) {
        const body = await makeK6Body({})
        if (!alive) { body.dispose(); return }
        /* A pale body, because the default skin is near black and a
           black garment on it shows no edge at all. Staw asked for
           grey or white and he is right: the point of this picture is
           where the cloth stops. */
        body.paint({
          Head: '#e9edf5', Torso: '#e9edf5',
          LeftArm: '#e9edf5', RightArm: '#e9edf5',
          LeftLeg: '#e9edf5', RightLeg: '#e9edf5',
        })
        const art = await load(`/_g/${WORN[i].file}`).catch(() => null)
        if (art) {
          const texture = new THREE.Texture(art)
          texture.needsUpdate = true
          body.dress(WORN[i].kind, texture)
        }
        body.object.position.x = (i - (WORN.length - 1) / 2) * 5.3
        scene.add(body.object)
        made.push(body)
      }
      renderer.render(scene, camera)
      ;(window as unknown as Record<string, unknown>).ready = true
    })()

    return () => {
      alive = false
      for (const one of made) one.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
    }
  }, [])
  return <div ref={host} />
}

createRoot(document.getElementById('root')!).render(<Row />)
