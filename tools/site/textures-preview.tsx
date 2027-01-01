/*
 * The thirteen world surfaces, each on a lit cube, tiled twice so a seam
 * shows up if there is one.
 */
import { createRoot } from 'react-dom/client'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import '@/index.css'

const NAMES = ['grass','stons','brick','cobble','wood','planks','plate',
               'metal','marble','slate','sand','pebble','concrete']

function Tile({ name }: { name: string }) {
  const hold = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = hold.current!
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14141a)
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    cam.position.set(2.1, 1.9, 2.6); cam.lookAt(0, 0, 0)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 1.7))
    const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(4, 7, 5)
    scene.add(sun)
    const load = new THREE.TextureLoader()
    const tile = (p: string) => {
      const t = load.load(p)
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2)
      return t
    }
    const mat = new THREE.MeshStandardMaterial({
      map: tile(`/engine/textures/${name}.webp`),
      bumpMap: tile(`/engine/textures/${name}-bump.webp`),
      bumpScale: 1, roughness: 0.85,
    })
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat))
    const r = new THREE.WebGLRenderer({ antialias: true })
    r.setSize(220, 220); r.setPixelRatio(2); el.appendChild(r.domElement)
    let go = true
    const spin = () => { if (!go) return; r.render(scene, cam) }
    setTimeout(spin, 600); setTimeout(spin, 1600)
    return () => { go = false; r.dispose() }
  }, [name])
  return (
    <div className="flex flex-col items-center gap-1">
      <div ref={hold} className="overflow-hidden kob-cut border-2 border-ink-line" />
      <p className="font-display text-xs font-extrabold text-white">{name}</p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink p-4">
    <div className="grid grid-cols-5 gap-3">{NAMES.map(n => <Tile key={n} name={n} />)}</div>
  </div>,
)
