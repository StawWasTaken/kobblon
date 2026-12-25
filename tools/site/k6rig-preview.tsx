/**
 * The rigid rig, assembled and looked at.
 *
 * Bare: no page, no session, no database. It loads the bundle book from
 * the published folder, builds bodies, and prints the measurements beside
 * them so the picture and the numbers can be checked against each other.
 */
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { buildBody, loadBundles, bend, heightOf, type Body, type BundleBook } from '@/engine/k6rig'
import { K6_HEIGHT } from '@/engine/units'
import '@/index.css'

type Pose = 'stand' | 'walk' | 'sit'

function pose(book: BundleBook, body: Body, which: Pose) {
  const P = body.piece
  const set = (o: THREE.Object3D | undefined, x: number) =>
    o && o.rotation.set(x, 0, 0)
  for (const k of ['left_thigh','right_thigh','left_upper_arm','right_upper_arm'] as const) {
    set(P[k], 0)
  }
  for (const k of ['left_shin','right_shin','left_forearm','right_forearm'] as const) {
    bend(book, body, k, 0)
  }
  if (which === 'walk') {
    set(P.left_thigh, 0.5); set(P.right_thigh, -0.4)
    bend(book, body, 'left_shin', 0.25)
    bend(book, body, 'right_shin', 0.7)
    set(P.left_upper_arm, -0.45); set(P.right_upper_arm, 0.45)
    bend(book, body, 'left_forearm', 0.35)
    bend(book, body, 'right_forearm', 0.35)
  }
  if (which === 'sit') {
    set(P.left_thigh, 1.55); set(P.right_thigh, 1.55)
    bend(book, body, 'left_shin', 1.55)
    bend(book, body, 'right_shin', 1.55)
    set(P.left_upper_arm, 0.2); set(P.right_upper_arm, 0.2)
    bend(book, body, 'left_forearm', 0.6)
    bend(book, body, 'right_forearm', 0.6)
  }
}

function Demo() {
  const holder = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState('loading')
  const [which, setWhich] = useState<Pose>('walk')
  const kept = useRef<{ book: BundleBook; bodies: Body[] } | null>(null)

  useEffect(() => {
    let live = true
    const mount = holder.current!
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1b1d26')
    const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 400)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(960, 540)
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 2.2))
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(8, 18, 12); scene.add(sun)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: '#2b2f3d' }),
    )
    floor.rotation.x = -Math.PI / 2; scene.add(floor)

    void (async () => {
      const book = await loadBundles()
      const ids = Object.keys(book.bundles)
      const bodies: Body[] = []
      const lines: string[] = []
      for (let i = 0; i < ids.length; i++) {
        const body = await buildBody(book, {
          head: ids[i], torso: ids[i], left_arm: ids[i], right_arm: ids[i],
          left_leg: ids[i], right_leg: ids[i],
        }, { allowUnreleased: true })
        if (!live) return
        body.root.position.x = (i - (ids.length - 1) / 2) * 9
        scene.add(body.root)
        bodies.push(body)
        const box = new THREE.Box3().setFromObject(body.root)
        lines.push(`${ids[i]}: ${heightOf(body.root).toFixed(3)} tall, `
          + `feet at y ${box.min.y.toFixed(4)}, scale ${body.scale.toFixed(4)}`)
      }
      /*
       * Two cases in one: mixing bundles across slots, and what happens
       * when a slot asks for something the book does not have. Kobblete
       * is unreleased and is not in the published book at all, so those
       * arms must come back as Kobbert's rather than as nothing.
       */
      const mixed = await buildBody(book, {
        torso: 'kobella', left_arm: 'kobblete', right_arm: 'kobblete',
      }, { allowUnreleased: true })
      if (!live) return
      mixed.root.position.x = ((ids.length) - (ids.length - 1) / 2) * 9
      scene.add(mixed.root); bodies.push(mixed)
      lines.push(`mixed: ${JSON.stringify(mixed.wearing)}`)
      lines.push(`K6_HEIGHT is ${K6_HEIGHT}`)
      kept.current = { book, bodies }
      for (const b of bodies) pose(book, b, which)
      setNote(lines.join('\n'))
    })()

    camera.position.set(0, 6, 30)
    camera.lookAt(0, 5.0, 0)
    let on = true
    const tick = () => { if (!on) return; renderer.render(scene, camera); requestAnimationFrame(tick) }
    tick()
    return () => { live = false; on = false; renderer.dispose(); mount.innerHTML = '' }
  }, [])

  useEffect(() => {
    const k = kept.current
    if (k) for (const b of k.bodies) pose(k.book, b, which)
  }, [which])

  return (
    <div className="space-y-3 p-4">
      <div ref={holder} />
      <div className="flex gap-2">
        {(['stand', 'walk', 'sit'] as Pose[]).map((p) => (
          <button key={p} onClick={() => setWhich(p)}
            className={`rounded-lg border-2 px-3 py-1 text-sm font-bold ${
              which === p ? 'border-brand text-white' : 'border-ink-line text-muted'}`}>
            {p}
          </button>
        ))}
      </div>
      <pre className="whitespace-pre-wrap font-mono text-xs text-muted">{note}</pre>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Demo />)
