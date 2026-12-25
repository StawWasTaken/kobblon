/**
 * The clothing sheet everybody already has, laid onto the new limbs.
 *
 * Nothing new is invented here. `templateFor` and `drawTemplate` are the
 * same ones a creator downloads from, so what is on these bodies is a real
 * shirt sheet with its panels labelled. Four bodies, turned a quarter each,
 * so front, side, back and the other side can be read at once: a sleeve on
 * back to front is invisible from one angle and obvious across four.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { buildBody, loadBundles, paintPiece } from '@/engine/k6rig'
import { poseBody } from '@/engine/k6motion'
import { templateFor, drawTemplate, bleedPanels, SHEET } from '@/engine/clothes'
import '@/index.css'

/*
 * A sheet with every panel a different colour and named on it. The real
 * download template leaves its panels empty, which proves nothing about
 * which panel went where.
 */
const TINT: Record<string, string> = {
  front: '#d8463f', back: '#3f7ad8', left: '#43b055',
  right: '#e0a32a', top: '#9a56c6', bottom: '#2bb3ad',
}

function paintedSheet(kind: 'shirt' | 'trousers', bleed: boolean) {
  const sheet = templateFor(kind)
  const canvas = document.createElement('canvas')
  canvas.width = SHEET.width; canvas.height = SHEET.height
  const brush = canvas.getContext('2d')!
  /* The gutters as the real sheet has them: light, and the thing that
     ends up smeared down a limb when nothing is bled. */
  brush.fillStyle = '#f2f2f4'
  brush.fillRect(0, 0, canvas.width, canvas.height)
  for (const [name, r] of Object.entries(sheet.regions)) {
    const side = name.split('.')[1]
    /* One flat dark colour on every panel, which is Staw's black
       trousers: now any light line on a limb is the seam and nothing
       else. `?plain=0` puts the per-face colours back. */
    const plain = new URL(location.href).searchParams.get('plain') !== '0'
    brush.fillStyle = plain ? '#17181c' : (TINT[side] ?? '#888')
    brush.fillRect(r.x, r.y, r.w, r.h)
    if (!plain) {
      brush.fillStyle = '#fff'
      brush.font = '700 11px system-ui'
      brush.fillText(side.toUpperCase(), r.x + 4, r.y + 15)
      brush.font = '600 9px system-ui'
      brush.fillText(name.split('.')[0], r.x + 4, r.y + 27)
    }
  }
  if (bleed) bleedPanels(canvas, sheet)
  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function sheetTexture(kind: 'shirt' | 'trousers') {
  const canvas = document.createElement('canvas')
  drawTemplate(templateFor(kind), canvas)
  const texture = new THREE.CanvasTexture(canvas)
  /* glTF UVs run from the top left with v downwards, so the usual flip is
     exactly wrong here and puts every panel upside down. */
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const sheetBox = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(28, 1000 / 420, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1000, 420)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(6, 20, 16); scene.add(sun)

    void (async () => {
      const book = await loadBundles()
      {
        const show = document.createElement('canvas')
        drawTemplate(templateFor('shirt'), show)
        show.style.width = '585px'
        sheetBox.current?.appendChild(show)
      }
      void sheetTexture
      const names = ['front', 'left side', 'back', 'right side']
      for (let i = 0; i < 4; i++) {
        /* Left two bodies without the bleed, right two with it. */
        const bleed = i >= 2
        const shirt = paintedSheet('shirt', bleed)
        const trousers = paintedSheet('trousers', bleed)
        const body = await buildBody(book, {})
        if (!on) return
        /* Shirt on the torso and arms, trousers on the legs: the same
           parts each garment covers on the old rig. */
        for (const [slot, picture] of [
          ['torso', shirt], ['left_upper_arm', shirt], ['left_forearm', shirt],
          ['right_upper_arm', shirt], ['right_forearm', shirt],
          ['left_thigh', trousers], ['left_shin', trousers],
          ['right_thigh', trousers], ['right_shin', trousers],
        ] as const) {
          /* Not `traverse`: the head hangs off the torso. */
          paintPiece(body, slot, { map: picture })
        }
        poseBody(book, body, 'idle', 0)
        body.root.position.x = (i - 1.5) * 5.2
        body.root.rotation.y = 0
        scene.add(body.root)
      }
      void names; setNote('1-2: no bleed (front, back)    3-4: bleed (front, back)')
    })()

    camera.position.set(0, 4.2, 17)
    camera.lookAt(0, 3.0, 0)
    let live = true
    const tick = () => { if (!live) return; renderer.render(scene, camera); requestAnimationFrame(tick) }
    tick()
    return () => { on = false; live = false; renderer.dispose(); mount.innerHTML = '' }
  }, [])

  return (
    <div className="space-y-2 p-4">
      <div ref={holder} />
      <p className="font-mono text-xs text-muted">{note}</p>
      {/* The sheet itself, so the body and the thing on it can be
          compared rather than one of them being taken on trust. */}
      <div ref={sheetBox} className="inline-block" />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Demo />)
