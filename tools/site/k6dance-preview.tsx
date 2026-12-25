/**
 * A filmstrip of one animation: the same body at six points in the bar.
 *
 * A dance cannot be judged from one frame, and watching it in a window
 * is not something a check can do. Six bodies, each advanced to a
 * different moment, shows the phrase: if all six look the same the move
 * is a wobble, and if the legs never change the body is not dancing.
 *
 * The K6 body is driven here rather than the `Avatar` wrapper, because
 * the wrapper has no way to start an emote: `emote` and `update` are the
 * body's own.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeK6Body } from '@/engine/k6body'
import '@/index.css'

const COLUMNS = 6

function Strip() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#20222b')
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2.6))
    const sun = new THREE.DirectionalLight(0xffffff, 2.0)
    sun.position.set(5, 12, 9)
    scene.add(sun)
    const fill = new THREE.DirectionalLight(0xffffff, 0.8)
    fill.position.set(-6, 4, 6)
    scene.add(fill)

    const camera = new THREE.PerspectiveCamera(34, 1920 / 470, 0.1, 400)
    camera.position.set(0, 6, 30)
    camera.lookAt(0, 5, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1920, 470)
    host.current?.appendChild(renderer.domElement)

    type Made = Awaited<ReturnType<typeof makeK6Body>>
    const made: Made[] = []

    ;(async () => {
      for (let i = 0; i < COLUMNS; i++) {
        const body = await makeK6Body({})
        if (!alive) { body.dispose(); return }
        body.object.position.x = (i - (COLUMNS - 1) / 2) * 5.2
        scene.add(body.object)
        made.push(body)
      }

      ;(window as unknown as Record<string, unknown>).showMotion =
        (name: string, span: number, asMotion: boolean) => {
          for (let i = 0; i < made.length; i++) {
            const one = made[i] as unknown as {
              emote(n: string, o?: { loop?: boolean }): boolean
              stopEmote(): void
              update(dt: number): void
              play?(n: string): void
              setSpeed?(s: number): void
            }
            one.stopEmote()
            if (asMotion) one.play?.(name)
            else one.emote(name, { loop: true })
            const until = (span * i) / COLUMNS
            for (let step = 0; step < Math.round(until * 120); step++) {
              one.update(1 / 120)
            }
          }
          renderer.render(scene, camera)
        }
      ;(window as unknown as Record<string, unknown>).ready = true
    })()

    return () => {
      alive = false
      for (const one of made) one.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
    }
  }, [])

  return <div ref={host} />
}

createRoot(document.getElementById('root')!).render(<Strip />)
