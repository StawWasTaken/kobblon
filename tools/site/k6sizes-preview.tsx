/**
 * The same garment, uploaded at four different resolutions.
 *
 * A creator does not author at 585 by 559 because a number told them
 * to; they author at whatever their canvas was. The panel coordinates
 * are the template's, so using them as source rectangles on a sheet of
 * another size reads from the wrong place entirely.
 *
 * All four bodies below must look identical. If the big ones differ,
 * the sheet's own size is not being taken into account.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body } from '@/engine/k6body'
import { templateFor, SHEET } from '@/engine/clothes'
import '@/index.css'

const SIZES = [
  [SHEET.width, SHEET.height],
  [SHEET.width * 2, SHEET.height * 2],
  [1024, 1024],
  [300, 290],
] as const

/** The same drawing, rendered at whatever size the creator used. */
function sheetAt(wide: number, tall: number) {
  const canvas = document.createElement('canvas')
  canvas.width = wide
  canvas.height = tall
  const brush = canvas.getContext('2d')!
  const sx = wide / SHEET.width, sy = tall / SHEET.height
  const shirt = templateFor('shirt')
  for (const [name, r] of Object.entries(shirt.regions)) {
    const part = name.split('.')[0]
    brush.fillStyle = part === 'Torso' ? '#1b34e8'
      : part.startsWith('Left') ? '#25d68c' : '#ff8a1b'
    brush.fillRect(r.x * sx, r.y * sy, r.w * sx, r.h * sy)
    if (name.endsWith('.front')) {
      brush.fillStyle = '#ffffff'
      brush.fillRect((r.x + r.w / 2 - 14) * sx, (r.y + r.h / 2 - 14) * sy, 28 * sx, 28 * sy)
    }
  }
  return canvas
}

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
    const camera = new THREE.PerspectiveCamera(34, 1500 / 470, 0.1, 400)
    camera.position.set(0, 6, 26)
    camera.lookAt(0, 5, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1500, 470)
    host.current?.appendChild(renderer.domElement)

    type Made = Awaited<ReturnType<typeof makeK6Body>>
    const made: Made[] = []
    ;(async () => {
      for (let i = 0; i < SIZES.length; i++) {
        const body = await makeK6Body({})
        if (!alive) { body.dispose(); return }
        const [w, h] = SIZES[i]
        const texture = new THREE.CanvasTexture(sheetAt(w, h))
        body.dress('shirt', texture)
        body.object.position.x = (i - (SIZES.length - 1) / 2) * 5.4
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
