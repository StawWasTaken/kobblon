/*
 * The studio's own test conditions, so ours is comparable to their
 * reference.png: a box 8 x 8 x 8, two tiles a face, one sun at 3 and
 * ambient at 1.1, seen from a corner.
 */
import * as THREE from 'three'
import { materialFor, setParallax } from '@/engine'

const which = new URLSearchParams(location.search)
setParallax(which.get('off') === null)
const what = (which.get('m') ?? 'stons') as never

const scene = new THREE.Scene()
scene.background = new THREE.Color('#9ecbf0')
const camera = new THREE.PerspectiveCamera(34, 900 / 520, 0.1, 500)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(900, 520)
document.getElementById('r')!.appendChild(renderer.domElement)

scene.add(new THREE.AmbientLight(0xffffff, 1.1))
const sun = new THREE.DirectionalLight(0xffffff, 3)
sun.position.set(-8, 10, 12)
scene.add(sun)

const material = materialFor(
  { colour: '#b9b2a6', material: what, transparency: 0, reflectance: 0 },
  new Map(),
) as THREE.MeshStandardMaterial
material.roughness = 0.8
for (const map of ['map', 'normalMap'] as const) {
  const t = material[map]
  if (t) { t.repeat.set(2, 2); t.needsUpdate = true }
}
scene.add(new THREE.Mesh(new THREE.BoxGeometry(8, 8, 8), material))

camera.position.set(9, 6, 11)
camera.lookAt(0, 0, 0)

let drawn = 0
const tick = () => {
  renderer.render(scene, camera)
  if (++drawn > 4) { (window as unknown as Record<string, unknown>).ready = true; return }
  requestAnimationFrame(tick)
}
tick()
