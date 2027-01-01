/* Bare page: a wall seen along its length, the angle parallax is for. */
import * as THREE from 'three'
import { materialFor, setParallax } from '@/engine'

const scene = new THREE.Scene()
scene.background = new THREE.Color('#111')
const camera = new THREE.PerspectiveCamera(42, 900 / 420, 0.1, 500)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(900, 420)
document.getElementById('r')!.appendChild(renderer.domElement)

scene.add(new THREE.AmbientLight(0xffffff, 0.45))
const sun = new THREE.DirectionalLight(0xffffff, 1.5)
sun.position.set(-6, 7, 9)
scene.add(sun)

const which = new URLSearchParams(location.search)
setParallax(which.get('off') === null)
const what = which.get('m') ?? 'stons'

const wall = new THREE.Mesh(
  new THREE.BoxGeometry(40, 9, 1),
  materialFor({ colour: '#b9b2a6', material: what as never, transparency: 0, reflectance: 0 }, new Map()),
)
// Tile it, so the surface is read many times across the length.
for (const map of ['map', 'normalMap'] as const) {
  const t = (wall.material as THREE.MeshStandardMaterial)[map]
  if (t) { t.repeat.set(14, 3); t.needsUpdate = true }
}
scene.add(wall)

// Along the wall, near its surface. Face-on, parallax has nothing to show.
camera.position.set(-15, 1.4, 3.4)
camera.lookAt(9, 0.6, 0)

let drawn = 0
const tick = () => {
  renderer.render(scene, camera)
  if (++drawn > 4) { (window as unknown as Record<string, unknown>).ready = true; return }
  requestAnimationFrame(tick)
}
tick()
