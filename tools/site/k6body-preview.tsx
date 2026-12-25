/**
 * The new rig driven as the engine drives it: painted, dressed, given a
 * face and a decal, and posed through every motion it has.
 *
 * Mounted bare, with no provider and no router, because that is the rule
 * for anything the Workspace might also mount.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body, type K6Body } from '@/engine/k6body'
import { templateFor, drawTemplate } from '@/engine/clothes'
import '@/index.css'

/** A shirt with each face its own colour, so a wrong panel is obvious. */
function garment(kind: 'shirt' | 'trousers') {
  const sheet = templateFor(kind)
  const canvas = document.createElement('canvas')
  canvas.width = sheet.width
  canvas.height = sheet.height
  const brush = canvas.getContext('2d')!
  const paint: Record<string, string> = {
    front: '#e8402f', back: '#2f6fe8', left: '#2fb36a',
    right: '#e8a62f', top: '#9b4fe8', bottom: '#444a5e',
  }
  for (const [name, r] of Object.entries(sheet.regions)) {
    brush.fillStyle = paint[name.split('.')[1]] ?? '#888'
    brush.fillRect(r.x, r.y, r.w, r.h)
  }
  void drawTemplate
  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** A face that is deliberately lopsided, so orientation cannot pass by luck. */
function faceArt() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const brush = canvas.getContext('2d')!
  brush.clearRect(0, 0, 256, 256)
  brush.fillStyle = '#1b1d26'
  brush.fillRect(60, 70, 34, 34)
  brush.beginPath(); brush.arc(175, 87, 19, 0, Math.PI * 2); brush.fill()
  brush.beginPath(); brush.arc(100, 170, 44, 0.1 * Math.PI, 0.9 * Math.PI); brush.fill()
  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function decalArt() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const brush = canvas.getContext('2d')!
  brush.fillStyle = '#ffffff'
  brush.beginPath(); brush.arc(64, 64, 46, 0, Math.PI * 2); brush.fill()
  brush.fillStyle = '#1b1d26'
  brush.font = 'bold 54px sans-serif'
  brush.textAlign = 'center'
  brush.fillText('K', 64, 84)
  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const SHOWN = ['idle', 'walk', 'run', 'jump', 'fall', 'land', 'sit'] as const

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(26, 1400 / 440, 0.1, 500)
    camera.position.set(0, 6, 44)
    camera.lookAt(0, 5, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1400, 440)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(6, 20, 16)
    scene.add(sun)

    const made: K6Body[] = []
    void (async () => {
      const shirt = garment('shirt')
      const trousers = garment('trousers')
      const face = faceArt()
      const decal = decalArt()

      for (let i = 0; i < SHOWN.length; i++) {
        const body = await makeK6Body()
        if (!on) { body.dispose(); return }
        made.push(body)
        body.paint({
          Head: '#f2c9a0', Torso: '#6b8ef2',
          LeftArm: '#f2c9a0', RightArm: '#f2c9a0',
          LeftLeg: '#3c4254', RightLeg: '#3c4254',
        })
        body.dress('trousers', trousers)
        body.dress('shirt', shirt)
        body.setFace(face)
        body.stick(decal)
        /*
         * Driven through `settle` exactly as the engine drives it, rather
         * than by calling `play`. That is not tidiness: `update` reads the
         * speed `settle` set, so a column posed by hand walks with its
         * phase barely moving and the legs stay shut. It did, the first
         * time, and the walk looked like the idle.
         */
        const motion = SHOWN[i]
        const ground = (speed: number) => ({ speed, grounded: true, rising: false, emote: false })
        const air = (rising: boolean) => ({ speed: 2, grounded: false, rising, emote: false })
        let state = ground(0)
        if (motion === 'walk') state = ground(8)
        if (motion === 'run') state = ground(20)
        if (motion === 'jump') state = air(true)
        if (motion === 'fall') state = air(false)
        if (motion === 'sit') body.sit(true)
        if (motion === 'land') {
          /* A land only exists on the way back down, so fall first. */
          for (let f = 0; f < 10; f++) { body.settle(air(false), 1 / 60); body.update(1 / 60) }
          state = ground(0)
        }
        const frames = motion === 'land' ? 7 : motion === 'walk' ? 21 : motion === 'run' ? 14 : 34
        for (let f = 0; f < frames; f++) { body.settle(state, 1 / 60); body.update(1 / 60) }
        body.object.position.x = (i - (SHOWN.length - 1) / 2) * 7.4
        scene.add(body.object)
      }
      if (!on) return
      setNote(SHOWN.join('   '))
      renderer.render(scene, camera)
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
      <p className="mt-3 font-mono text-sm">{note}</p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
