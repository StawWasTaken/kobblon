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
      const lines: string[] = []
      const rigs: ('k6' | 'blocky')[] = ['k6', 'blocky', 'k6']
      for (let i = 0; i < rigs.length; i++) {
        const body = await makeAvatar('/k6/k6.glb', { rig: rigs[i] })
        if (!on) { body.dispose(); return }
        made.push(body)
        body.paint({
          Head: '#f2c9a0', Torso: '#6b8ef2', LeftArm: '#f2c9a0',
          RightArm: '#f2c9a0', LeftLeg: '#3c4254', RightLeg: '#3c4254',
        })
        for (const point of POINTS) {
          /* A unit cube, sized and placed the way a real accessory is. */
          const cube = new THREE.Mesh(
            new THREE.BoxGeometry(1, 1, 1),
            new THREE.MeshStandardMaterial({ color: PAINT[point] }),
          )
          const across = (body as { fitFor?: (p: K6Point) => number | undefined })
            .fitFor?.(point)
          fitToSocket(cube, point, null, across)
          body.wearAlso(point, cube)
          if (i === 0) {
            cube.updateWorldMatrix(true, true)
            const size = new THREE.Box3().setFromObject(cube).getSize(new THREE.Vector3())
            lines.push(`${point} ${size.x.toFixed(2)}`)
          }
        }
        /* The third one is turned, so the back and front sockets can be
           told apart from the hat and the waist. */
        body.object.rotation.y = i === 2 ? Math.PI * 0.5 : 0
        body.object.position.x = (i - 1) * 9
        body.update(1 / 60)
        scene.add(body.object)
      }
      if (!on) return
      camera.position.set(0, 6, 40)
      camera.lookAt(0, 5, 0)
      renderer.render(scene, camera)
      setNote(`new rig | blocky rig | new rig turned      widths: ${lines.join('  ')}`)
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
