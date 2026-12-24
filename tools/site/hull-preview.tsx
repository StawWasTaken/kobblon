/**
 * Shapes that are not boxes, checked on their own.
 *
 * Mounted bare so the maths can be read without a World, a renderer or
 * a physics step around it. The wedge cases are the ones that matter:
 * a ramp whose collider is its box is the bug this is all for, so
 * "something sitting where the slope is cut away does not touch it" is
 * the check that proves the fix rather than the rewrite.
 */
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { touching, touchingAll, boundsOf, type Form } from '@/engine/hull'
import type { Shape } from '@/engine/shapes'
import '@/index.css'

const form = (shape: Shape, at: number[], half: number[], turn?: THREE.Quaternion): Form => ({
  shape,
  at: new THREE.Vector3(...at),
  half: new THREE.Vector3(...half),
  turn: turn ?? new THREE.Quaternion(),
})
const spun = (axis: number[], deg: number) =>
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis).normalize(), deg * Math.PI / 180)

const round = (n: number) => Math.round(n * 1000) / 1000
const show = (t: ReturnType<typeof touching>) => t === null ? 'null' : JSON.stringify({
  n: [round(t.normal.x), round(t.normal.y), round(t.normal.z)],
  d: round(t.depth),
  where: [round(t.where.x), round(t.where.y), round(t.where.z)],
})

// A ramp 2 wide, 2 tall, 2 deep at the origin: low edge at -Z, high at +Z.
const ramp = () => form('wedge', [0, 0, 0], [1, 1, 1])

const cases: [string, string][] = [
  ['a wedge and a box a long way apart',
    show(touching(ramp(), form('box', [20, 0, 0], [1, 1, 1])))],

  // The whole point. Up at the -Z end the slope has been cut away, so
  // a box sitting where the box-collider used to be hits nothing.
  ['a box high at the shallow end, where the slope is cut away',
    show(touching(ramp(), form('box', [0, 0.7, -0.7], [0.2, 0.2, 0.2])))],
  ['and the same box at the tall end, where there is wedge',
    show(touching(ramp(), form('box', [0, 0.7, 0.7], [0.2, 0.2, 0.2])))],
  ['a box resting on the middle of the slope',
    show(touching(ramp(), form('box', [0, 0.25, 0], [0.2, 0.2, 0.2])))],

  ['a ball on the floor, touching',
    show(touching(form('sphere', [0, 0.9, 0], [1, 1, 1]),
                  form('box', [0, -1, 0], [10, 1, 10])))],
  ['and the same ball lifted clear',
    show(touching(form('sphere', [0, 1.2, 0], [1, 1, 1]),
                  form('box', [0, -1, 0], [10, 1, 10])))],
  ['two balls overlapping',
    show(touching(form('sphere', [0, 0, 0], [1, 1, 1]),
                  form('sphere', [1.5, 0, 0], [1, 1, 1])))],
  ['a ball against the corner of a box',
    show(touching(form('sphere', [1.6, 1.6, 0], [1, 1, 1]),
                  form('box', [0, 0, 0], [1, 1, 1])))],

  ['a cylinder standing on the floor',
    show(touching(form('cylinder', [0, 0.99, 0], [1, 1, 1]),
                  form('box', [0, -1, 0], [10, 1, 10])))],
  ['and it stands on its whole flat end, not a corner of it',
    String(touchingAll(form('cylinder', [0, 0.99, 0], [1, 1, 1]),
                       form('box', [0, -1, 0], [10, 1, 10])).length)],
  ['a cylinder on its side, resting on its curve',
    show(touching(form('cylinder', [0, 0.995, 0], [1, 1, 1], spun([0, 0, 1], 90)),
                  form('box', [0, -1, 0], [10, 1, 10])))],

  ['a box flat on the floor still touches at four corners',
    String(touchingAll(form('box', [0, 0.99, 0], [1, 1, 1]),
                       form('box', [0, -1, 0], [10, 1, 10])).length)],
  ['a wedge sitting on the floor touches on its flat bottom',
    String(touchingAll(ramp(), form('box', [0, -1.99, 0], [10, 1, 10])).length)],
  /* Sixteen sides, turned this way, puts an edge down rather than a
     flat, so the contact is a line along the cylinder and the answer
     is its two ends. The label said "a flat" first and that was my
     label being wrong, not the maths. */
  ['a cylinder on its side touches along a line, at both of its ends',
    String(touchingAll(form('cylinder', [0, 0.95, 0], [1, 1, 1], spun([0, 0, 1], 90)),
                       form('box', [0, -1, 0], [10, 1, 10])).length)],

  ['the world box around a wedge is the box it is drawn in',
    JSON.stringify(((b) => [round(b.max.x - b.min.x), round(b.max.y - b.min.y),
      round(b.max.z - b.min.z)])(boundsOf(ramp(), new THREE.Box3())))],
  ['the world box around a ball',
    JSON.stringify(((b) => [round(b.max.x - b.min.x), round(b.max.y - b.min.y),
      round(b.max.z - b.min.z)])(boundsOf(form('sphere', [0, 0, 0], [1, 1, 1]), new THREE.Box3())))],
  ['a squashed sphere is the ball that fits inside it',
    JSON.stringify(((b) => [round(b.max.x - b.min.x), round(b.max.y - b.min.y),
      round(b.max.z - b.min.z)])(boundsOf(form('sphere', [0, 0, 0], [3, 1, 2]), new THREE.Box3())))],

  // A turned wedge still has to behave. Rolled upside down, its flat
  // bottom is on top and the slope faces the floor.
  ['a wedge turned upside down, resting on its slope',
    show(touching(form('wedge', [0, 0, 0], [1, 1, 1], spun([0, 0, 1], 180)),
                  form('box', [0, -1.9, 0], [10, 1, 10])))],
]

createRoot(document.getElementById('root')!).render(
  <div className="p-6 font-mono text-sm">
    {cases.map(([name, got]) => (
      <div key={name} className="border-b py-1">
        <b>{name}</b>: {got}
      </div>
    ))}
  </div>,
)
