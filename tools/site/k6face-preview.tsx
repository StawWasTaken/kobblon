/**
 * A face on the new head, and body colour on the rest.
 *
 * A deliberately lopsided face: one eye square, one round, and the mouth
 * off to one side. A symmetrical face looks correct mirrored, upside down
 * and on the back of the head, which is three ways of being wrong that it
 * cannot show.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { buildBody, loadBundles, paintPiece, type PieceSlot } from '@/engine/k6rig'
import { poseBody } from '@/engine/k6motion'
import { headTexture, faceAreaOf } from '@/engine/k6skin'
import '@/index.css'

function testFace(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const b = c.getContext('2d')!
  /* `?area=1` floods the whole face area, to see exactly which part of
     the head it covers rather than inferring it from a drawing. */
  if (new URL(location.href).searchParams.get('area') === '1') {
    b.fillStyle = '#d8463f'; b.fillRect(0, 0, 256, 256)
    b.fillStyle = '#fff'; b.fillRect(0, 0, 256, 10); b.fillRect(0, 0, 10, 256)
    return c
  }
  b.fillStyle = '#1d1f26'
  b.fillRect(40, 60, 46, 46)                       // left eye: a square
  b.beginPath(); b.arc(180, 83, 25, 0, Math.PI * 2); b.fill()  // right: round
  b.strokeStyle = '#1d1f26'; b.lineWidth = 14; b.lineCap = 'round'
  b.beginPath(); b.arc(100, 150, 50, 0.15, Math.PI - 0.5); b.stroke()
  return c
}

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(26, 1000 / 430, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1000, 430); mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(6, 20, 16); scene.add(sun)

    void (async () => {
      const book = await loadBundles()
      const face = testFace()
      const skin = '#e8b88c'
      for (let i = 0; i < 4; i++) {
        const body = await buildBody(book, {})
        if (!on) return
        paintPiece(body, 'head', {
          map: headTexture(faceAreaOf(body), { colour: skin, face }),
        })
        for (const slot of [
          'torso', 'left_upper_arm', 'left_forearm', 'right_upper_arm',
          'right_forearm', 'left_thigh', 'left_shin', 'right_thigh', 'right_shin',
        ] as PieceSlot[]) {
          paintPiece(body, slot, { colour: slot === 'torso' ? '#4a5bd6' : skin })
        }
        poseBody(book, body, 'idle', 0)
        body.root.position.x = (i - 1.5) * 6
        body.root.rotation.y = i * Math.PI / 2
        scene.add(body.root)
      }
    })()

    camera.position.set(0, 8.6, 26)
    camera.lookAt(0, 8.2, 0)
    let live = true
    const tick = () => { if (!live) return; renderer.render(scene, camera); requestAnimationFrame(tick) }
    tick()
    return () => { on = false; live = false; renderer.dispose(); mount.innerHTML = '' }
  }, [])
  return <div className="p-4"><div ref={holder} /></div>
}
createRoot(document.getElementById('root')!).render(<Demo />)
