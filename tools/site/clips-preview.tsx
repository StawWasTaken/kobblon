/*
 * The ten emotes, as the studio's clips, at the still moments they
 * suggested. One frame each, so a screenshot shows all ten at once.
 */
import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { makeK6Body, warmClips, clipsHere, EMOTES, type Emote } from '@/engine'
import '@/index.css'

/* The studio's own list of good moments for a still. */
const AT: Record<Emote, number> = {
  wave: 0.8, shrug: 0.55, point: 0.95, clap: 0.76, cheer: 0.68,
  sleep: 3.4, kobdance: 2.2, dance1: 2.95, dance2: 1.0, dance3: 1.05,
}

function One({ emote }: { emote: Emote }) {
  const hold = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('…')

  useEffect(() => {
    let alive = true
    const el = hold.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0b0b0e)
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 2.2))
    const sun = new THREE.DirectionalLight(0xffffff, 1.6)
    sun.position.set(3, 8, 6); scene.add(sun)
    const r = new THREE.WebGLRenderer({ antialias: true })
    r.setSize(260, 260); r.setPixelRatio(2); el.appendChild(r.domElement)

    void (async () => {
      const ok = await warmClips()
      const body = await makeK6Body({})
      if (!alive) return
      scene.add(body.object)
      body.emote(emote)
      /* Walk the clock forward in real steps, so the fade-in is the
         one the player actually does rather than one jumped past. */
      const step = 1 / 60
      for (let t = 0; t < AT[emote]; t += step) body.update(step)

      /* Framed off the posed body rather than guessed at. The rig is
         K6_HEIGHT 10 units tall, and the first version of this pointed
         a camera at y 2.6 and photographed ten empty squares. */
      body.object.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(body.object)
      const middle = box.getCenter(new THREE.Vector3())
      const size = box.getSize(new THREE.Vector3())
      const half = Math.tan((camera.fov * Math.PI) / 360)
      const away = Math.max(size.y / 2 / half, size.x / 2 / half) * 1.35
      camera.position.set(middle.x, middle.y + away * 0.12, middle.z + away)
      camera.lookAt(middle)
      camera.updateProjectionMatrix()
      r.render(scene, camera)
      setNote(ok && clipsHere()?.clips[emote] ? 'clip' : 'procedural')
    })()
    return () => { alive = false; r.dispose() }
  }, [emote])

  return (
    <div className="flex flex-col items-center gap-1">
      <div ref={hold} className="overflow-hidden kob-cut border-2 border-ink-line" />
      <p className="font-display text-xs font-extrabold text-white">
        {emote} <span className="text-muted">{note}</span>
      </p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink p-4">
    <div className="grid grid-cols-5 gap-3">
      {EMOTES.map((e) => <One key={e} emote={e} />)}
    </div>
  </div>,
)
