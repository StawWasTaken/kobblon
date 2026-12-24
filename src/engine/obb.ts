/**
 * Boxes that are not lined up with the world.
 *
 * The physics has always swept axis-aligned boxes, which is why a part
 * that tumbled had to snap to the nearest quarter turn the moment it
 * came to rest: an axis-aligned box cannot describe a crate leaning on
 * its corner, so letting one stop at an angle would have left the shape
 * on screen disagreeing with the shape things bump into.
 *
 * This is the piece that was missing. The separating axis theorem over
 * two oriented boxes: if there is any direction along which their
 * shadows do not overlap they are apart, and if there is none then the
 * direction with the smallest overlap is the way out.
 *
 * Fifteen directions for two boxes - three faces each, and the nine
 * pairs of edges crossed - and the cheapest of them is the answer.
 */
import * as THREE from 'three'

/** A box with a direction of its own. A static wall is one with no turn. */
export type Obb = {
  at: THREE.Vector3
  half: THREE.Vector3
  turn: THREE.Quaternion
}

/** Where two boxes meet: which way to push, how far, and whereabouts. */
export type Touch = {
  /** Unit, and always pointing out of `a` and into `b`. */
  normal: THREE.Vector3
  /** How far they are into each other along that direction, in stons. */
  depth: number
  /** Roughly where, in the world. What torque is measured from. */
  where: THREE.Vector3
}

/*
 * Scratch, reused. This runs for every pair of bodies every one of a
 * hundred and twenty steps a second, and three new Vector3s per axis
 * across fifteen axes is a few thousand objects a second handed to the
 * collector for no reason at all.
 */
const axesA = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const axesB = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const tried: THREE.Vector3[] = []
for (let i = 0; i < 15; i += 1) tried.push(new THREE.Vector3())
const between = new THREE.Vector3()
/* Its own, not the pair above: `boundsOf` is called while a caller is
   walking the results of `touching`, and sharing the scratch would have
   it rewrite the axes that loop is still reading. */
const axesFor = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const turning = new THREE.Matrix4()

/**
 * Two edges that are very nearly parallel.
 *
 * Their cross product is almost nothing, and normalising almost nothing
 * gives a direction made of rounding error. Those axes are skipped: a
 * genuinely parallel pair is already covered by the six face directions,
 * so nothing is missed, and the alternative is a box occasionally shoved
 * sideways into the middle of next week.
 */
const TOO_SHORT = 1e-6


function axesOf(turn: THREE.Quaternion, into: THREE.Vector3[]) {
  turning.makeRotationFromQuaternion(turn)
  const e = turning.elements
  into[0].set(e[0], e[1], e[2])
  into[1].set(e[4], e[5], e[6])
  into[2].set(e[8], e[9], e[10])
}

/** How far a box reaches along a direction, from its middle. */
function reach(half: THREE.Vector3, axes: THREE.Vector3[], along: THREE.Vector3) {
  return Math.abs(axes[0].dot(along)) * half.x
    + Math.abs(axes[1].dot(along)) * half.y
    + Math.abs(axes[2].dot(along)) * half.z
}

/**
 * The corner of a box that reaches furthest along a direction.
 *
 * The fallback contact point, for the cases the face clipping below
 * cannot speak to: two edges crossing, where a single point really is
 * the whole of the contact.
 */
function corner(box: Obb, axes: THREE.Vector3[], along: THREE.Vector3, into: THREE.Vector3) {
  into.copy(box.at)
  for (let i = 0; i < 3; i += 1) {
    const half = i === 0 ? box.half.x : i === 1 ? box.half.y : box.half.z
    const lean = axes[i].dot(along)
    /*
     * A tie means the whole of that edge is equally far along, so the
     * middle of it is the honest answer rather than whichever end a
     * `>= 0` happens to pick. A crate landing on its corner touches
     * along an edge, and picking an end put the contact a ston off to
     * one side and spun it for no reason.
     */
    if (Math.abs(lean) < 1e-6) continue
    into.addScaledVector(axes[i], lean > 0 ? half : -half)
  }
  return into
}

/**
 * Which way the two boxes are least apart, and by how much.
 *
 * The separating axis half of the job. Where they touch is a separate
 * question with a much longer answer, and it is below.
 */
function separating(a: Obb, b: Obb): { normal: THREE.Vector3; depth: number } | null {
  axesOf(a.turn, axesA)
  axesOf(b.turn, axesB)
  between.copy(b.at).sub(a.at)

  let count = 0
  for (let i = 0; i < 3; i += 1) tried[count++].copy(axesA[i])
  for (let i = 0; i < 3; i += 1) tried[count++].copy(axesB[i])
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const cross = tried[count].crossVectors(axesA[i], axesB[j])
      if (cross.lengthSq() < TOO_SHORT) continue
      cross.normalize()
      count += 1
    }
  }

  let least = Infinity
  let bestAt = -1
  for (let i = 0; i < count; i += 1) {
    const along = tried[i]
    const apart = Math.abs(between.dot(along))
    const span = reach(a.half, axesA, along) + reach(b.half, axesB, along)
    const over = span - apart
    // One clear gap is all it takes: they are not touching, stop looking.
    if (over <= 0) return null
    if (over < least) { least = over; bestAt = i }
  }
  if (bestAt < 0) return null

  const normal = tried[bestAt].clone()
  // Out of `a`, whichever way the axis happened to be written.
  if (normal.dot(between) < 0) normal.negate()

  return { normal, depth: least }
}

/**
 * Where two boxes touch, as every point that is actually touching.
 *
 * One point is not enough and the way it fails is not subtle. A crate
 * lying flat on the ground touches over a whole square; pick one corner
 * of that square and the push that holds it up is off centre, so a box
 * standing perfectly still tips towards that corner, then towards the
 * next, and rocks for ever. Pick the middle of the square instead and
 * flat boxes behave, but now a box tilted five degrees, which really is
 * touching along one edge only, is told it is flat and never falls the
 * rest of the way: it creeps across the floor at whatever angle it
 * happened to stop at.
 *
 * Both of those were built here and both were wrong, because both were
 * guessing at a shape the collision already knows. So: take the face of
 * one box that the push is along, take the face of the other that most
 * faces it, and cut the second against the edges of the first. What is
 * left is the contact, however many corners that turns out to be. A
 * crate lying flat gives four points and does not rock. The same crate
 * tilted gives two, along the edge it is really on, and falls flat.
 */
export function touchingAll(a: Obb, b: Obb): Touch[] {
  const apart = separating(a, b)
  if (!apart) return []
  const { normal, depth } = apart

  axesOf(a.turn, axesA)
  axesOf(b.turn, axesB)

  // Whichever box the push is most square to owns the face everything
  // else is measured against.
  let bestA = 0
  let faceA = 0
  for (let i = 0; i < 3; i += 1) {
    const how = Math.abs(axesA[i].dot(normal))
    if (how > bestA) { bestA = how; faceA = i }
  }
  let bestB = 0
  let faceB = 0
  for (let i = 0; i < 3; i += 1) {
    const how = Math.abs(axesB[i].dot(normal))
    if (how > bestB) { bestB = how; faceB = i }
  }

  /*
   * Neither box meets the push with a face: this is two edges crossing,
   * and two crossing edges really do touch at a single point. The
   * deepest corner of `b` is that point.
   */
  if (Math.max(bestA, bestB) < 0.9) {
    return [{
      normal,
      depth,
      where: corner(b, axesB, normal.clone().negate(), new THREE.Vector3())
        .addScaledVector(normal, depth / 2),
    }]
  }

  const aIsFloor = bestA >= bestB
  const ref = aIsFloor ? a : b
  const inc = aIsFloor ? b : a
  const refAxes = aIsFloor ? axesA : axesB
  const incAxes = aIsFloor ? axesB : axesA
  const refFace = aIsFloor ? faceA : faceB
  // Out of the reference box and towards the other one.
  const out = normal.clone().multiplyScalar(aIsFloor ? 1 : -1)

  const refNormal = refAxes[refFace].clone()
  if (refNormal.dot(out) < 0) refNormal.negate()
  const refHalf = halfAlong(ref.half, refFace)
  const refMiddle = ref.at.clone().addScaledVector(refNormal, refHalf)

  // The face of the other box that most faces this one.
  let incFace = 0
  let facing = -Infinity
  for (let i = 0; i < 3; i += 1) {
    const how = Math.abs(incAxes[i].dot(refNormal))
    if (how > facing) { facing = how; incFace = i }
  }
  const incNormal = incAxes[incFace].clone()
  if (incNormal.dot(refNormal) > 0) incNormal.negate()
  const incMiddle = inc.at.clone().addScaledVector(incNormal, halfAlong(inc.half, incFace))

  // The four corners of that face, and the two edges of the reference
  // face to cut them against.
  const incSides = [0, 1, 2].filter((i) => i !== incFace)
  const refSides = [0, 1, 2].filter((i) => i !== refFace)
  let shape = [
    pointOn(incMiddle, incAxes, inc.half, incSides, 1, 1),
    pointOn(incMiddle, incAxes, inc.half, incSides, 1, -1),
    pointOn(incMiddle, incAxes, inc.half, incSides, -1, -1),
    pointOn(incMiddle, incAxes, inc.half, incSides, -1, 1),
  ]
  for (const side of refSides) {
    for (const way of [1, -1]) {
      const edge = refAxes[side].clone().multiplyScalar(way)
      shape = clip(shape, edge, ref.at.dot(edge) + halfAlong(ref.half, side))
      if (!shape.length) break
    }
  }
  if (!shape.length) {
    return [{
      normal,
      depth,
      where: corner(b, axesB, normal.clone().negate(), new THREE.Vector3())
        .addScaledVector(normal, depth / 2),
    }]
  }

  // Only the corners that are actually below the reference face are
  // touching it. Each carries its own depth, which is what lets a
  // tilted box be held harder on the side it is leaning on.
  const plane = refMiddle.dot(refNormal)
  const out2: Touch[] = []
  for (const point of shape) {
    const into = plane - point.dot(refNormal)
    if (into < 0) continue
    out2.push({ normal, depth: into, where: point.addScaledVector(refNormal, into / 2) })
  }
  return out2.length ? out2 : [{
    normal,
    depth,
    where: corner(b, axesB, normal.clone().negate(), new THREE.Vector3())
      .addScaledVector(normal, depth / 2),
  }]
}

const halfAlong = (half: THREE.Vector3, i: number) => (i === 0 ? half.x : i === 1 ? half.y : half.z)

function pointOn(
  middle: THREE.Vector3, axes: THREE.Vector3[], half: THREE.Vector3,
  sides: number[], u: number, v: number,
) {
  return middle.clone()
    .addScaledVector(axes[sides[0]], u * halfAlong(half, sides[0]))
    .addScaledVector(axes[sides[1]], v * halfAlong(half, sides[1]))
}

/**
 * Cut a polygon against one plane, keeping what is on the near side.
 *
 * Sutherland and Hodgman, four corners at a time. A corner inside is
 * kept; an edge that crosses the plane gains the point where it
 * crosses.
 */
function clip(shape: THREE.Vector3[], along: THREE.Vector3, limit: number) {
  const kept: THREE.Vector3[] = []
  for (let i = 0; i < shape.length; i += 1) {
    const here = shape[i]
    const next = shape[(i + 1) % shape.length]
    const a = here.dot(along) - limit
    const b = next.dot(along) - limit
    if (a <= 0) kept.push(here)
    if ((a > 0) !== (b > 0)) {
      kept.push(here.clone().lerp(next, a / (a - b)))
    }
  }
  return kept
}

/** The one worst contact, for anybody who only wants to know if they touch. */
export function touching(a: Obb, b: Obb): Touch | null {
  let worst: Touch | null = null
  for (const one of touchingAll(a, b)) {
    if (!worst || one.depth > worst.depth) worst = one
  }
  return worst
}

/**
 * A box, as an oriented one. For statics, which have no turn of their own.
 */
export function obbOf(box: THREE.Box3): Obb {
  const at = new THREE.Vector3()
  const size = new THREE.Vector3()
  box.getCenter(at)
  box.getSize(size)
  return { at, half: size.multiplyScalar(0.5), turn: NO_TURN }
}

const NO_TURN = new THREE.Quaternion()

/**
 * The world-aligned box that holds an oriented one.
 *
 * The controller walks on axis-aligned boxes and is handed these, so a
 * part resting at an angle is still something a person can stand on.
 * Wider than the part itself at the corners, which is the honest cost of
 * not rewriting the controller too, and it is named in the round.
 */
export function boundsOf(box: Obb, into: THREE.Box3) {
  axesOf(box.turn, axesFor)
  const x = Math.abs(axesFor[0].x) * box.half.x
    + Math.abs(axesFor[1].x) * box.half.y + Math.abs(axesFor[2].x) * box.half.z
  const y = Math.abs(axesFor[0].y) * box.half.x
    + Math.abs(axesFor[1].y) * box.half.y + Math.abs(axesFor[2].y) * box.half.z
  const z = Math.abs(axesFor[0].z) * box.half.x
    + Math.abs(axesFor[1].z) * box.half.y + Math.abs(axesFor[2].z) * box.half.z
  into.min.set(box.at.x - x, box.at.y - y, box.at.z - z)
  into.max.set(box.at.x + x, box.at.y + y, box.at.z + z)
  return into
}
