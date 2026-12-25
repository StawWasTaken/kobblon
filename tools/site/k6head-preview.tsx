/**
 * How big a face should be, decided by looking at them side by side.
 *
 * Four heads: the area this engine measures, the one `bundles.json`
 * declares, and that one grown. Each is shown front on and from the
 * side, because the way a face goes wrong is by creeping round the
 * head, and the front view cannot see that happen.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body } from '@/engine/k6body'
import { faceAreaOf, headTexture, type Area } from '@/engine/k6skin'
import { meshesOf } from '@/engine/k6rig'
import '@/index.css'

/** A face that shows its own edges, so cropping and stretch both show. */
function faceArt() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const b = canvas.getContext('2d')!
  b.strokeStyle = '#e8402f'
  b.lineWidth = 8
  b.strokeRect(4, 4, 248, 248)
  b.fillStyle = '#1a1a1a'
  for (const x of [84, 172]) {
    b.beginPath()
    b.ellipse(x, 100, 18, 26, 0, 0, Math.PI * 2)
    b.fill()
  }
  b.lineWidth = 12
  b.strokeStyle = '#1a1a1a'
  b.beginPath()
  b.arc(128, 150, 54, 0.15 * Math.PI, 0.85 * Math.PI)
  b.stroke()
  return canvas
}

const grow = (a: Area, by: number): Area => {
  const u = (a.u_min + a.u_max) / 2
  const v = (a.v_min + a.v_max) / 2
  const w = (a.u_max - a.u_min) * by / 2
  const h = (a.v_max - a.v_min) * by / 2
  return { u_min: u - w, u_max: u + w, v_min: v - h, v_max: v + h }
}

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(24, 1200 / 420, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1200, 420)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.6))
    const sun = new THREE.DirectionalLight(0xffffff, 1.0)
    sun.position.set(8, 16, 18)
    scene.add(sun)

    const made: { dispose: () => void }[] = []
    void (async () => {
      const art = faceArt()
      const book = (await (await fetch('/k6/bundles.json')).json()).face_area_uv as Area
      const first = await makeK6Body()
      const mine = faceAreaOf(first.body)!
      first.dispose()

      const cases: [string, Area][] = [
        ['measured', mine],
        ['the book', book],
        ['book x 1.25', grow(book, 1.25)],
        ['book x 1.5', grow(book, 1.5)],
      ]
      const lines: string[] = []
      for (let i = 0; i < cases.length; i++) {
        const [label, area] = cases[i]
        for (const turn of [0, 1]) {
          const body = await makeK6Body()
          if (!on) { body.dispose(); return }
          made.push(body)
          /* Only the head, so nothing else is in the way. */
          for (const piece of ['torso', 'left_upper_arm', 'left_forearm',
            'right_upper_arm', 'right_forearm', 'left_thigh', 'left_shin',
            'right_thigh', 'right_shin'] as const) {
            for (const mesh of meshesOf(body.body, piece)) mesh.visible = false
          }
          const skin = headTexture(area, { colour: '#f2c9a0', face: art })
          for (const mesh of meshesOf(body.body, 'head')) {
            ;(mesh.material as THREE.MeshStandardMaterial).map = skin
            ;(mesh.material as THREE.MeshStandardMaterial).needsUpdate = true
          }
          body.object.rotation.y = turn ? Math.PI * 0.5 : 0
          body.object.position.set((i - 1.5) * 5.2, turn ? -3.4 : 0, 0)
          scene.add(body.object)
        }
        lines.push(`${label} ${((area.u_max - area.u_min) * 100).toFixed(0)}x${((area.v_max - area.v_min) * 100).toFixed(0)}%`)
      }
      if (!on) return
      camera.position.set(0, 8.4, 34)
      camera.lookAt(0, 8.4, 0)
      renderer.render(scene, camera)
      setNote('top row front on, bottom row from the side:   ' + lines.join('   |   '))
      ;(window as unknown as { shot: boolean }).shot = true
    })()

    return () => {
      on = false
      for (const body of made) body.dispose()
      renderer.dispose()
      mount.innerHTML = ''
    }
  }, [])

  return (
    <div className="bg-space min-h-screen p-6 text-white">
      <div ref={holder} />
      <p className="mt-3 font-mono text-[11px]">{note}</p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
