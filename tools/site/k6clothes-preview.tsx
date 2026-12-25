/**
 * Clothes on the new rig: a shirt, trousers, both, and a t-decal.
 *
 * The sheets are drawn here rather than fetched, so the check does not
 * depend on anything being uploaded: each garment is painted panel by
 * panel in its own colour, with the front marked, so a sleeve that
 * lands on a leg is obvious at a glance instead of plausible.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeAvatar, type Avatar } from '@/engine/avatar'
import { templateFor, type Clothing } from '@/engine/clothes'
import '@/index.css'

/** A garment sheet, every panel a flat colour, the front brighter. */
function sheetFor(kind: Clothing, base: string, front: string) {
  const canvas = document.createElement('canvas')
  const t = templateFor(kind)
  canvas.width = t.width
  canvas.height = t.height
  const brush = canvas.getContext('2d')!
  for (const [name, r] of Object.entries(t.regions)) {
    brush.fillStyle = name.endsWith('.front') ? front : base
    brush.fillRect(r.x, r.y, r.w, r.h)
    /*
     * A circle and the panel's own corners, on every front panel. A
     * circle is the only mark that shows stretch honestly: if it comes
     * out an oval, the panel is not square on the body, and by how
     * much. The corner ticks show whether the whole panel is reached.
     */
    if (name.endsWith('.front')) {
      brush.save()
      brush.strokeStyle = '#ffffff'
      brush.lineWidth = 4
      brush.beginPath()
      brush.arc(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) / 2 - 6, 0, Math.PI * 2)
      brush.stroke()
      brush.fillStyle = '#ff2d2d'
      const tick = 12
      brush.fillRect(r.x, r.y, tick, tick)
      brush.fillRect(r.x + r.w - tick, r.y, tick, tick)
      brush.fillRect(r.x, r.y + r.h - tick, tick, tick)
      brush.fillRect(r.x + r.w - tick, r.y + r.h - tick, tick, tick)
      brush.restore()
    }
  }
  return canvas
}

function faceArtwork() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const b = canvas.getContext('2d')!
  b.fillStyle = '#1a1a1a'
  for (const x of [88, 168]) {
    b.beginPath()
    b.ellipse(x, 104, 16, 24, 0, 0, Math.PI * 2)
    b.fill()
  }
  b.lineWidth = 11
  b.lineCap = 'round'
  b.strokeStyle = '#1a1a1a'
  b.beginPath()
  b.arc(128, 150, 48, 0.18 * Math.PI, 0.82 * Math.PI)
  b.stroke()
  return canvas
}

function decalCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const brush = canvas.getContext('2d')!
  brush.fillStyle = '#ffd400'
  brush.beginPath()
  brush.arc(64, 64, 52, 0, Math.PI * 2)
  brush.fill()
  brush.fillStyle = '#20222c'
  brush.font = 'bold 64px sans-serif'
  brush.textAlign = 'center'
  brush.fillText('K', 64, 86)
  return canvas
}

/*
 * A shirt that says where everything is: a logo band centred in the
 * torso's front panel, the sleeve only over the TOP of the limb panel
 * and nothing below it, which is how a real shirt is drawn. Whatever
 * the two rigs do with it, they are doing it to the same picture.
 */
function realisticShirt() {
  const canvas = document.createElement('canvas')
  const t = templateFor('shirt')
  canvas.width = t.width
  canvas.height = t.height
  const brush = canvas.getContext('2d')!
  for (const [name, r] of Object.entries(t.regions)) {
    const part = name.split('.')[0]
    if (part === 'Torso') {
      brush.fillStyle = '#1b1b1b'
      brush.fillRect(r.x, r.y, r.w, r.h)
    } else {
      /* The sleeve: the top 45% of the limb panel, nothing under it. */
      brush.fillStyle = '#1b1b1b'
      brush.fillRect(r.x, r.y, r.w, Math.round(r.h * 0.45))
    }
  }
  const front = t.regions['Torso.front']
  if (front) {
    brush.fillStyle = '#4f6dff'
    brush.font = 'bold 26px monospace'
    brush.textAlign = 'center'
    brush.textBaseline = 'middle'
    brush.fillText('kobkob', front.x + front.w / 2, front.y + front.h / 2)
    brush.strokeStyle = '#ff2d2d'
    brush.lineWidth = 3
    brush.strokeRect(front.x + 2, front.y + 2, front.w - 4, front.h - 4)
  }
  return canvas
}

const CASES = ['skin only', 'shirt', 'trousers', 'both', 'both + decal'] as const

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(26, 1200 / 520, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1200, 520)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(6, 20, 16)
    scene.add(sun)

    const made: Avatar[] = []
    void (async () => {
      /* A circle and a square on the chest, a circle and a grid on the
         face, and trousers with a band at the ankle. Nothing here can
         be stretched or cropped without it being obvious. */
      const art = document.createElement('canvas')
      art.width = 256; art.height = 256
      const a = art.getContext('2d')!
      a.strokeStyle = '#ff3b2f'; a.lineWidth = 14
      a.beginPath(); a.arc(128, 128, 104, 0, Math.PI * 2); a.stroke()
      a.strokeStyle = '#2f6fff'; a.strokeRect(36, 36, 184, 184)
      const decal = new THREE.CanvasTexture(art)
      decal.colorSpace = THREE.SRGBColorSpace

      const faceArt = document.createElement('canvas')
      faceArt.width = 256; faceArt.height = 256
      const fa = faceArt.getContext('2d')!
      fa.strokeStyle = '#1a1a1a'; fa.lineWidth = 12
      fa.beginPath(); fa.arc(128, 128, 110, 0, Math.PI * 2); fa.stroke()
      fa.lineWidth = 5
      fa.beginPath(); fa.moveTo(128, 8); fa.lineTo(128, 248)
      fa.moveTo(8, 128); fa.lineTo(248, 128); fa.stroke()
      const face = new THREE.CanvasTexture(faceArt)
      face.colorSpace = THREE.SRGBColorSpace

      const shirtSheet = new THREE.CanvasTexture(sheetFor('shirt', '#f2f2f4', '#e2e2e6'))
      shirtSheet.colorSpace = THREE.SRGBColorSpace

      /* Trousers that are unmistakably full length: a dark leg with a
         bright band across the very bottom of each leg panel. */
      const t = templateFor('trousers')
      const tc = document.createElement('canvas')
      tc.width = t.width; tc.height = t.height
      const tb = tc.getContext('2d')!
      for (const [name, r] of Object.entries(t.regions)) {
        const part = name.split('.')[0]
        if (part !== 'LeftLeg' && part !== 'RightLeg' && part !== 'Torso') continue
        tb.fillStyle = '#26406e'
        tb.fillRect(r.x, r.y, r.w, r.h)
        tb.fillStyle = '#ffd23f'
        tb.fillRect(r.x, r.y + r.h - Math.round(r.h * 0.12), r.w, Math.round(r.h * 0.12))
      }
      const trousers = new THREE.CanvasTexture(tc)
      trousers.colorSpace = THREE.SRGBColorSpace

      for (const [i, rig] of (['blocky', 'k6'] as const).entries()) {
        const body = await makeAvatar('/k6/k6.glb', { rig })
        if (!on) { body.dispose(); return }
        made.push(body)
        body.setFace(face)
        body.dress('shirt', shirtSheet)
        body.dress('trousers', trousers)
        body.stick(decal)
        body.object.position.x = i * 7 - 3.5
        body.update(1 / 60)
        scene.add(body.object)
      }
      if (!on) return
      camera.fov = 17
      camera.updateProjectionMatrix()
      camera.position.set(0, 5.4, 60)
      camera.lookAt(0, 5.2, 0)
      renderer.render(scene, camera)
      setNote('blocky | new rig    true circles, a true square, yellow band = the very bottom of the trouser leg')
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
