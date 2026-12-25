/**
 * Six replacement hats on a real K6 head, down the real path.
 *
 * Staw is replacing six live Catalog items with these. The models are
 * laid out where their maker left them - the hard hat's vertices sit
 * about 38 stons off to one side - so the only question worth asking
 * is whether `fitToSocket` puts them back, and the only way to answer
 * it is to run the code that does it rather than read it.
 *
 * So this uses `dressFrom`, the same function the website and both
 * applications dress everybody with. Nothing here is a special path.
 */
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { makeAvatar, dressFrom, type WornFit } from '@/engine'
import '@/index.css'

/*
 * The fit each item actually carries in the Catalog today.
 *
 * This is the whole point of the harness and the thing the first
 * version of it got wrong. Every hat on Kobblon has a hand-tuned
 * `fit`, because `fitToSocket` alone leaves a hat sitting with its
 * base on the crown: measured, every one of them starts at y 9.76
 * and the head's top is 9.70. The maker's offset is what pulls it
 * down onto the head.
 *
 * So a preview that passes no fit is not previewing the item, it is
 * previewing the fallback, and it will say a perfectly good model is
 * wrong. Read off the live rows.
 */
const HATS: { name: string; mesh: string; skin: string; fit: WornFit }[] = [
  { name: 'ACCS-1268 Hard Hat', mesh: '/_g/Hard hat K6.obj', skin: '/_g/HardHatK6_yellow_diff.png',
    fit: { p: [0, -1.09, 0], r: [0, 180, 0], s: 1 } },
  { name: 'ACCS-1271 Engineer', mesh: '/_g/Hard hat K6.obj', skin: '/_g/HardHatK6_blue_diff.png',
    fit: { p: [0, -1.09, 0], r: [0, 180, 0], s: 1 } },
  { name: 'ACCS-1276 Night Shift', mesh: '/_g/Hard hat K6.obj', skin: '/_g/HardHatK6_black_diff.png',
    fit: { p: [0, -1.09, 0], r: [0, 180, 0], s: 1 } },
  { name: 'ACCS-1212 Kobblon Cap', mesh: "/_g/Kob' Cap K6.obj", skin: '/_g/KobCapK6_diff.png',
    fit: { p: [0, -0.98, 0.38], r: [0, 90, 0], s: 1 } },
  { name: 'ACCS-1246 Ushanka', mesh: '/_g/ushanka K6.obj', skin: '/_g/UshankaK6_diff.png',
    fit: { p: [0, -1.73, 0], r: [0, 0, 0], s: 1 } },
  { name: 'ACCS-1231 Traffic Wizard', mesh: '/_g/cone K6.obj', skin: '/_g/ConeK6_diff.png',
    fit: { p: [0, -0.01, 0], r: [0, 0, 0], s: 1 } },
]

function Row() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1b1f2b')
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8f9bb3, 2.8))
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    /* ?yaw=90 to look from the side, ?yaw=180 from behind. Staw's check
       on the K6 placements is straight on, side and behind. */
    const yaw = (Number(new URLSearchParams(location.search).get('yaw')) || 0) * Math.PI / 180
    sun.position.set(4, 12, 9)
    scene.add(sun)
    const camera = new THREE.PerspectiveCamera(24, 1680 / 560, 0.1, 400)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(1680, 560)
    host.current?.appendChild(renderer.domElement)

    const kept: (() => void)[] = []
    ;(async () => {
      const missed: string[] = []
      for (const [i, hat] of HATS.entries()) {
        const avatar = await makeAvatar('/k6/k6.glb', {})
        if (!alive) { avatar.dispose(); return }
        const undo = await dressFrom(
          avatar,
          {
            body: {
              Head: '#ebb591', Torso: '#1b34e8', LeftArm: '#ebb591',
              RightArm: '#ebb591', LeftLeg: '#2a2f45', RightLeg: '#2a2f45',
            },
            pieces: [{
              slot: 'hat', kind: 'accessory',
              meshUrl: hat.mesh, meshFormat: 'obj', textureUrl: hat.skin,
              fit: hat.fit,
            }],
          },
          () => alive,
          (miss) => missed.push(`${hat.name}: ${JSON.stringify(miss)}`),
        )
        kept.push(undo, () => avatar.dispose())
        /* The row is laid out across the camera, not across the world.
           Spacing them along X and then looking from the side stacked
           all six into one avatar and showed nothing. */
        const step = (i - 2.5) * 4.6
        avatar.object.position.set(Math.cos(yaw) * step, 0, -Math.sin(yaw) * step)
        avatar.object.rotation.y = 0
        scene.add(avatar.object)
      }
      camera.position.set(Math.sin(yaw) * 26, 9.4, Math.cos(yaw) * 26)
      camera.lookAt(0, 8.4, 0)
      renderer.render(scene, camera)
      ;(window as unknown as Record<string, unknown>).missed = missed
      ;(window as unknown as Record<string, unknown>).ready = true
    })()

    return () => { alive = false; for (const f of kept) f(); renderer.forceContextLoss(); renderer.dispose() }
  }, [])
  return <div ref={host} />
}

createRoot(document.getElementById('root')!).render(<Row />)
