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
      /*
       * The real template files, worn as-is. Everything outside the
       * white squares is the sheet's own grey and its writing, so any
       * grey or lettering ON THE BODY is a gutter being copied.
       */
      const banded = (kind: 'shirt' | 'trousers', parts: string[], stop: number) => {
        const t = templateFor(kind)
        const c = document.createElement('canvas')
        c.width = t.width; c.height = t.height
        const b = c.getContext('2d')!
        for (const [name, r] of Object.entries(t.regions)) {
          const part = name.split('.')[0]
          if (!parts.includes(part)) continue
          if (kind === 'shirt') {
            b.fillStyle = '#1b1b1f'
            b.fillRect(r.x, r.y, r.w, Math.round(r.h * stop))
            b.fillStyle = '#ff3b2f'
            b.fillRect(r.x, r.y + Math.round(r.h * stop) - 4, r.w, 8)
          } else {
            b.fillStyle = '#26406e'
            b.fillRect(r.x, r.y, r.w, r.h)
            b.fillStyle = '#ffd23f'
            b.fillRect(r.x, r.y + r.h - Math.round(r.h * 0.12), r.w, Math.round(r.h * 0.12))
          }
        }
        const tex = new THREE.CanvasTexture(c)
        tex.colorSpace = THREE.SRGBColorSpace
        return tex
      }
      const shirt = banded('shirt', ['Torso', 'LeftArm', 'RightArm'], 0.45)
      const trousers = banded('trousers', ['Torso', 'LeftLeg', 'RightLeg'], 1)

      for (const [i, rig] of (['blocky', 'k6'] as const).entries()) {
        for (const turn of [0, 1]) {
          const body = await makeAvatar('/k6/k6.glb', { rig })
          if (!on) { body.dispose(); return }
          made.push(body)
          body.paint({
            Head: '#dfe3ea', Torso: '#dfe3ea', LeftArm: '#dfe3ea',
            RightArm: '#dfe3ea', LeftLeg: '#dfe3ea', RightLeg: '#dfe3ea',
          })
          body.dress('shirt', shirt)
          body.dress('trousers', trousers)
          body.object.rotation.y = turn ? Math.PI : 0
          body.object.position.x = (i * 2 + turn) * 6.6 - 9.9
          body.update(1 / 60)
          scene.add(body.object)
        }
      }
      if (!on) return
      camera.fov = 20
      camera.updateProjectionMatrix()
      camera.position.set(0, 5.4, 54)
      camera.lookAt(0, 5.2, 0)
      renderer.render(scene, camera)
      setNote('blocky front/back || NEW RIG front/back   red = sleeve at 45% of the arm panel, yellow = bottom 12% of the trouser leg')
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
