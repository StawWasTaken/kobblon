/**
 * Where a worn thing actually lands on each rig, side by side.
 *
 * A cube per socket, put there by `fitToSocket` exactly the way a real
 * accessory is, so the size it comes out at is the size a hat would. Two
 * bodies, same sockets, so the new rig can be read against the old one
 * rather than against an opinion.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeAvatar, type Avatar } from '@/engine/avatar'
import { fitToSocket, type K6Point } from '@/engine/k6'
import '@/index.css'

const POINTS: K6Point[] = [
  'hat', 'hair', 'face', 'neck', 'back', 'front', 'waist', 'leftHand', 'rightHand',
]
const PAINT: Record<string, string> = {
  hat: '#e8402f', hair: '#9b4fe8', face: '#ffd84d', neck: '#2fb36a',
  back: '#2f6fe8', front: '#e8a62f', waist: '#44e8d0',
  leftHand: '#ff7ab8', rightHand: '#7affa0',
}

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(28, 1200 / 560, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1200, 560)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(6, 20, 16)
    scene.add(sun)

    const made: Avatar[] = []
    void (async () => {
      /*
       * A cap, shaped like one somebody would upload: a crown and a
       * brim that sticks out at the front, drawn around an origin that
       * is NOT its middle, because an uploaded model never is.
       */
      const cap = () => {
        const g = new THREE.Group()
        const crown = new THREE.Mesh(
          new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: '#2f4fd8' }),
        )
        g.add(crown)
        const brim = new THREE.Mesh(
          new THREE.CylinderGeometry(1.05, 1.05, 0.08, 24, 1, false, -0.6, 1.2),
          new THREE.MeshStandardMaterial({ color: '#1b3399' }),
        )
        brim.position.set(0, 0.02, 0.45)
        brim.scale.set(1, 1, 1.5)
        g.add(brim)
        /* Off-centre on purpose: this is what breaks naive placement. */
        g.position.set(0.7, 1.3, -0.4)
        const wrap = new THREE.Group()
        wrap.add(g)
        return wrap
      }

      for (const [i, rig] of (['blocky', 'k6'] as const).entries()) {
        for (const turn of [0, 1]) {
          const body = await makeAvatar('/k6/k6.glb', { rig })
          if (!on) { body.dispose(); return }
          made.push(body)
          body.paint({
            Head: '#f2c9a0', Torso: '#6b8ef2', LeftArm: '#f2c9a0',
            RightArm: '#f2c9a0', LeftLeg: '#3c4254', RightLeg: '#3c4254',
          })
          const hat = cap()
          const across = (body as { fitFor?: (p: K6Point) => number | undefined })
            .fitFor?.('hat')
          fitToSocket(hat, 'hat', null, across)
          body.wearAlso('hat', hat)
          body.object.rotation.y = turn ? Math.PI * 0.42 : 0
          body.object.position.x = (i * 2 + turn) * 6.4 - 9.6
          body.update(1 / 60)
          scene.add(body.object)
        }
      }
      if (!on) return
      camera.fov = 16
      camera.updateProjectionMatrix()
      camera.position.set(0, 9.2, 66)
      camera.lookAt(0, 9.2, 0)
      renderer.render(scene, camera)
      setNote('blocky front | blocky turned  ||  NEW RIG front | NEW RIG turned   (same cap)')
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
