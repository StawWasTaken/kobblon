/**
 * All twelve emotes, caught part way through, driven the way the engine
 * drives them. Mounted bare: no provider, no router.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body, type K6Body } from '@/engine/k6body'
import { EMOTES, EMOTE_SECONDS } from '@/engine/k6emotes'
import '@/index.css'

const ACROSS = 6
const STEP = 7.6

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')

  useEffect(() => {
    let on = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222c')
    const camera = new THREE.PerspectiveCamera(30, 1400 / 700, 0.1, 500)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1400, 700)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555570, 2.4))
    const sun = new THREE.DirectionalLight(0xffffff, 1.1)
    sun.position.set(6, 20, 16)
    scene.add(sun)

    const made: K6Body[] = []
    void (async () => {
      for (let i = 0; i < EMOTES.length; i++) {
        const name = EMOTES[i]
        const body = await makeK6Body()
        if (!on) { body.dispose(); return }
        made.push(body)
        body.paint({
          Head: '#f2c9a0', Torso: '#6b8ef2',
          LeftArm: '#f2c9a0', RightArm: '#f2c9a0',
          LeftLeg: '#3c4254', RightLeg: '#3c4254',
        })
        body.emote(name)
        /* Caught at 55% of the way through, past the ease-in and before
           the ease-out, so the pose shown is the pose itself. */
        const until = EMOTE_SECONDS[name] * 0.55
        for (let f = 0; f * (1 / 60) < until; f++) {
          body.settle({ speed: 0, grounded: true, rising: false, emote: false }, 1 / 60)
          body.update(1 / 60)
        }
        const row = Math.floor(i / ACROSS)
        const col = i % ACROSS
        body.object.position.set((col - (ACROSS - 1) / 2) * STEP, -row * 13.5, 0)
        scene.add(body.object)
      }
      if (!on) return
      camera.position.set(0, -1.5, 62)
      camera.lookAt(0, -1.5, 0)
      renderer.render(scene, camera)
      setNote(EMOTES.join('   '))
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
      <p className="mt-3 font-mono text-xs">{note}</p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
