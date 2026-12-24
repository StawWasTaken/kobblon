/**
 * The separating-axis core, checked on its own.
 *
 * Mounted bare so the maths can be read without a World, a renderer or
 * a physics step around it: if the answers here are wrong, nothing
 * built on top of them can be right.
 */
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { touching, touchingAll, obbOf, boundsOf, type Obb } from '@/engine/obb'
import '@/index.css'

const box = (at: number[], half: number[], turn?: THREE.Quaternion): Obb => ({
  at: new THREE.Vector3(...at),
  half: new THREE.Vector3(...half),
  turn: turn ?? new THREE.Quaternion(),
})
const spun = (axis: number[], deg: number) =>
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis).normalize(), deg * Math.PI / 180)

const cases: [string, unknown][] = []
const say = (name: string, value: unknown) => cases.push([name, value])

// Apart along x, by a clear margin.
say('two boxes a long way apart', touching(box([0,0,0],[1,1,1]), box([10,0,0],[1,1,1])))

// Overlapping head on: the normal should be x and the depth 0.5.
{
  const t = touching(box([0,0,0],[1,1,1]), box([1.5,0,0],[1,1,1]))
  say('head on along x', t && { n: t.normal.toArray().map(v=>+v.toFixed(3)), d: +t.depth.toFixed(3) })
}

// Just touching, which must read as apart rather than as a zero contact.
say('exactly two apart, so not touching', touching(box([0,0,0],[1,1,1]), box([2.001,0,0],[1,1,1])))

// A box turned 45 degrees about z, resting corner-down on a wide floor.
// Its corner reaches sqrt(2) below its middle, so at y = 1.3 it is in.
{
  const t = touching(obbOf(new THREE.Box3(
    new THREE.Vector3(-10,-1,-10), new THREE.Vector3(10,0,10))),
    box([0,1.3,0],[1,1,1], spun([0,0,1],45)))
  say('a crate on its corner, into the floor', t && {
    n: t.normal.toArray().map(v=>+v.toFixed(3)), d: +t.depth.toFixed(3),
    where: t.where.toArray().map(v=>+v.toFixed(3)),
  })
}

// The same crate lifted clear: sqrt(2) is 1.4142, so 1.5 is above it.
say('and lifted clear of it', touching(obbOf(new THREE.Box3(
  new THREE.Vector3(-10,-1,-10), new THREE.Vector3(10,0,10))),
  box([0,1.5,0],[1,1,1], spun([0,0,1],45))))

// An edge-on-edge case, which is what the nine cross products are for.
{
  const t = touching(box([0,0,0],[1,1,1], spun([0,0,1],45)), box([1.8,0,0],[1,1,1], spun([1,0,0],45)))
  say('edge against edge', t && { n: t.normal.toArray().map(v=>+v.toFixed(3)), d: +t.depth.toFixed(3) })
}

// The world box around a turned one: 45 degrees about z widens x and y
// to sqrt(2) and leaves z alone.
{
  const b = boundsOf(box([0,0,0],[1,1,1], spun([0,0,1],45)), new THREE.Box3())
  say('the world box around a turned one', b.max.toArray().map(v=>+v.toFixed(3)))
}

// How many corners a contact actually has, which is the thing that
// decides whether a box rocks, creeps or settles.
const floor = obbOf(new THREE.Box3(
  new THREE.Vector3(-10, -1, -10), new THREE.Vector3(10, 0, 10)))

say('a box lying flat touches at four corners',
  touchingAll(floor, box([0, 0.98, 0], [1, 1, 1])).length)

say('tilted five degrees, it touches along one edge',
  touchingAll(floor, box([0, 0.98, 0], [1, 1, 1], spun([0, 0, 1], 5))).length)

// Turned about one axis only, so it is balanced on an edge, not a
// corner: two points, the two ends of that edge.
say('turned 45 about one axis, it is on an edge',
  touchingAll(floor, box([0, 1.3, 0], [1, 1, 1], spun([0, 0, 1], 45))).length)

// Turned about two, and it really is on one corner.
say('turned about two, it is on one corner',
  touchingAll(floor, box([0, 1.6, 0], [1, 1, 1],
    spun([0, 0, 1], 45).multiply(spun([1, 0, 0], 45)))).length)

// The middle of a flat contact sits under the middle of the box, which
// is why a box standing still does not rock.
{
  const all = touchingAll(floor, box([0, 0.98, 0], [1, 1, 1]))
  const mid = all.reduce((sum, one) => sum.add(one.where), new THREE.Vector3())
    .multiplyScalar(1 / all.length)
  say('and its middle is under the middle of the box',
    mid.toArray().map((v) => +v.toFixed(3)))
}

// Slide it half off the edge and the middle goes with the floor, which
// is the whole of why it topples.
{
  const ledge = obbOf(new THREE.Box3(
    new THREE.Vector3(-10, -1, -10), new THREE.Vector3(0, 0, 10)))
  const all = touchingAll(ledge, box([0.5, 0.98, 0], [1, 1, 1]))
  const mid = all.reduce((sum, one) => sum.add(one.where), new THREE.Vector3())
    .multiplyScalar(1 / all.length)
  say('half off a ledge, its middle is not under it any more',
    +mid.x.toFixed(3))
}

function Page() {
  return (
    <div className="min-h-dvh bg-ink p-6 font-mono text-sm text-white/80">
      {cases.map(([name, value]) => (
        <p key={name} className="mb-2">
          <span className="text-white">{name}</span>
          {': '}
          <span className="text-brand-bright">{JSON.stringify(value)}</span>
        </p>
      ))}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
