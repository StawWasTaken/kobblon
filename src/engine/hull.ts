/**
 * Shapes that collide as themselves.
 *
 * `obb.ts` gave parts a direction of their own, and every one of them
 * was still a box. A wedge bumped into things as the box it was drawn
 * inside, so a ramp was a wall you could see through; a cylinder lying
 * on its side sat there like a crate; a ball did not roll, because a
 * box has no reason to.
 *
 * This is the general version. A convex shape is its corners and the
 * flat faces joining them, and the separating axis theorem does not
 * care how many of either there are: if there is a direction along
 * which two shapes' shadows do not overlap they are apart, and if
 * there is none, the direction with the smallest overlap is the way
 * out. For two boxes that is fifteen directions. For a wedge and a
 * cylinder it is more of them, and the same idea.
 *
 * ## What is not here
 *
 * - **A sphere is a ball, and a squashed sphere is the ball that fits
 *   inside it.** A part stretched into an egg collides as a ball of
 *   its smallest radius, so it is never solid where nothing is drawn.
 *   An honest ellipsoid wants its own maths and does not have it yet.
 * - **A cylinder is a sixteen-sided prism.** Round enough to roll and
 *   to read as round. It is not a true cylinder, and a very slow one
 *   can settle on a flat of itself rather than carry on for ever.
 * - **A truss is a box.** It is a lattice you can climb, and holes you
 *   can fall through are a different job to this one.
 */
import * as THREE from 'three'
import type { Shape } from './shapes'
import { touchingAll as boxesTouching, type Touch } from './obb'

export type { Touch }

/** A shape somewhere, pointing some way. A static wall has no turn. */
export type Form = {
  at: THREE.Vector3
  turn: THREE.Quaternion
  /** Half the box the shape is drawn inside. */
  half: THREE.Vector3
  shape: Shape
}

/** How round a cylinder is. Sixteen rolls; eight reads as a nut. */
const AROUND = 16

/** Nearly-parallel edges, whose cross product is rounding error. */
const TOO_SHORT = 1e-6

/**
 * A shape worked out once: its corners, its faces, and the directions
 * its edges run, all in the shape's own space.
 *
 * Built per size rather than per part, because a hundred crates of the
 * same size are one of these.
 */
type Carved = {
  points: THREE.Vector3[]
  faces: { normal: THREE.Vector3; loop: number[] }[]
  edges: THREE.Vector3[]
  /** Set only for a ball, which has no corners at all. */
  ball: number
}

/**
 * Faces from loops, and edges from faces.
 *
 * Only the corners and which corners each face joins are written down
 * by hand. The normals come out of the loops by Newell's method and
 * are turned to face outwards by asking which side the middle of the
 * shape is on, so a loop wound the wrong way round is not a bug
 * anybody has to find.
 */
function carve(points: THREE.Vector3[], loops: number[][]): Carved {
  const middle = new THREE.Vector3()
  for (const p of points) middle.add(p)
  middle.multiplyScalar(1 / points.length)

  const faces = loops.map((loop) => {
    const normal = new THREE.Vector3()
    for (let i = 0; i < loop.length; i += 1) {
      const here = points[loop[i]]
      const next = points[loop[(i + 1) % loop.length]]
      normal.x += (here.y - next.y) * (here.z + next.z)
      normal.y += (here.z - next.z) * (here.x + next.x)
      normal.z += (here.x - next.x) * (here.y + next.y)
    }
    normal.normalize()
    if (normal.dot(points[loop[0]].clone().sub(middle)) < 0) normal.negate()
    return { normal, loop }
  })

  // Every edge of every face, with the ones that only differ by which
  // way they are walked counted once.
  const edges: THREE.Vector3[] = []
  for (const { loop } of faces) {
    for (let i = 0; i < loop.length; i += 1) {
      const way = points[loop[(i + 1) % loop.length]].clone().sub(points[loop[i]])
      if (way.lengthSq() < TOO_SHORT) continue
      way.normalize()
      if (!edges.some((had) => Math.abs(had.dot(way)) > 1 - 1e-6)) edges.push(way)
    }
  }
  return { points, faces, edges, ball: 0 }
}

const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

function boxShape(h: THREE.Vector3) {
  return carve([
    at(-h.x, -h.y, -h.z), at(h.x, -h.y, -h.z), at(h.x, -h.y, h.z), at(-h.x, -h.y, h.z),
    at(-h.x, h.y, -h.z), at(h.x, h.y, -h.z), at(h.x, h.y, h.z), at(-h.x, h.y, h.z),
  ], [
    [0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4],
    [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5],
  ])
}

/**
 * The ramp, exactly as `shapes.ts` draws it: low edge at -Z, high edge
 * at +Z, full width both ends.
 *
 * The two have to agree. A collider that is the box around this is the
 * bug being fixed; a collider that is some other wedge is the same bug
 * wearing a hat.
 */
function wedgeShape(h: THREE.Vector3) {
  return carve([
    at(-h.x, -h.y, -h.z), at(h.x, -h.y, -h.z), at(h.x, -h.y, h.z), at(-h.x, -h.y, h.z),
    at(h.x, h.y, h.z), at(-h.x, h.y, h.z),
  ], [
    [0, 1, 2, 3],   // the bottom
    [3, 2, 4, 5],   // the tall end, at +Z
    [0, 1, 4, 5],   // the slope
    [1, 2, 4],      // the triangle at +X
    [0, 3, 5],      // and the one at -X
  ])
}

/** A prism with enough sides to pass for round. Axis up Y, as it is drawn. */
function cylinderShape(h: THREE.Vector3) {
  const points: THREE.Vector3[] = []
  for (let i = 0; i < AROUND; i += 1) {
    const turn = (i / AROUND) * Math.PI * 2
    points.push(at(Math.cos(turn) * h.x, -h.y, Math.sin(turn) * h.z))
  }
  for (let i = 0; i < AROUND; i += 1) {
    const turn = (i / AROUND) * Math.PI * 2
    points.push(at(Math.cos(turn) * h.x, h.y, Math.sin(turn) * h.z))
  }
  const loops: number[][] = []
  loops.push([...Array(AROUND).keys()])
  loops.push([...Array(AROUND).keys()].map((i) => i + AROUND))
  for (let i = 0; i < AROUND; i += 1) {
    const next = (i + 1) % AROUND
    loops.push([i, next, next + AROUND, i + AROUND])
  }
  return carve(points, loops)
}

const carved = new Map<string, Carved>()

/**
 * The shape for a size, worked out once.
 *
 * Kept by size as well as by kind, because the corners are in stons
 * rather than in fractions: a hull the physics can project straight
 * onto an axis beats one it has to scale every step.
 */
function shapeOf(shape: Shape, h: THREE.Vector3): Carved {
  const key = `${shape}|${h.x}|${h.y}|${h.z}`
  const had = carved.get(key)
  if (had) return had

  const made: Carved =
    shape === 'wedge' ? wedgeShape(h)
    : shape === 'cylinder' ? cylinderShape(h)
    : shape === 'sphere'
      ? { points: [], faces: [], edges: [], ball: Math.min(h.x, h.y, h.z) }
      // A truss is a lattice, and a box is the honest simple answer.
      : boxShape(h)

  /*
   * A World of many sizes would otherwise grow this for ever. Oldest
   * out first, which for a World that has settled is nothing at all.
   */
  if (carved.size > 400) carved.delete(carved.keys().next().value as string)
  carved.set(key, made)
  return made
}

/** Whether a form is just a box, and can take the quick path. */
const isBox = (form: Form) => form.shape === 'box' || form.shape === 'truss'

/*
 * Scratch, reused. This runs for every pair every one of a hundred and
 * twenty steps a second, and a cylinder is thirty-two corners.
 */
const worldA: THREE.Vector3[] = []
const worldB: THREE.Vector3[] = []
const normalsA: THREE.Vector3[] = []
const normalsB: THREE.Vector3[] = []
const edgesA: THREE.Vector3[] = []
const edgesB: THREE.Vector3[] = []
const axis = new THREE.Vector3()
const best = new THREE.Vector3()

function grow(into: THREE.Vector3[], want: number) {
  while (into.length < want) into.push(new THREE.Vector3())
}

/** Corners and face directions, brought out into the world. */
function spread(
  form: Form, body: Carved,
  points: THREE.Vector3[], normals: THREE.Vector3[], edges: THREE.Vector3[],
) {
  grow(points, body.points.length)
  for (let i = 0; i < body.points.length; i += 1) {
    points[i].copy(body.points[i]).applyQuaternion(form.turn).add(form.at)
  }
  grow(normals, body.faces.length)
  for (let i = 0; i < body.faces.length; i += 1) {
    normals[i].copy(body.faces[i].normal).applyQuaternion(form.turn)
  }
  grow(edges, body.edges.length)
  for (let i = 0; i < body.edges.length; i += 1) {
    edges[i].copy(body.edges[i]).applyQuaternion(form.turn)
  }
}

/** How far a set of corners reaches along a direction. */
function span(points: THREE.Vector3[], count: number, along: THREE.Vector3) {
  let low = Infinity
  let high = -Infinity
  for (let i = 0; i < count; i += 1) {
    const d = points[i].dot(along)
    if (d < low) low = d
    if (d > high) high = d
  }
  return { low, high }
}

/**
 * The shallowest direction two shapes overlap along, or nothing if
 * there is one they do not overlap along at all.
 *
 * The normal always points out of `a` and into `b`, which is the one
 * thing every caller relies on.
 */
function separating(
  a: Form, bodyA: Carved, b: Form, bodyB: Carved,
): { normal: THREE.Vector3; depth: number } | null {
  spread(a, bodyA, worldA, normalsA, edgesA)
  spread(b, bodyB, worldB, normalsB, edgesB)
  const countA = bodyA.points.length
  const countB = bodyB.points.length

  let depth = Infinity
  let found = false

  const consider = (direction: THREE.Vector3) => {
    const one = span(worldA, countA, direction)
    const two = span(worldB, countB, direction)
    const over = Math.min(one.high, two.high) - Math.max(one.low, two.low)
    if (over <= 0) return false
    if (over < depth) {
      depth = over
      found = true
      // Out of a, into b.
      const middleA = (one.low + one.high) / 2
      const middleB = (two.low + two.high) / 2
      best.copy(direction)
      if (middleB < middleA) best.negate()
    }
    return true
  }

  for (let i = 0; i < bodyA.faces.length; i += 1) if (!consider(normalsA[i])) return null
  for (let i = 0; i < bodyB.faces.length; i += 1) if (!consider(normalsB[i])) return null
  for (let i = 0; i < bodyA.edges.length; i += 1) {
    for (let j = 0; j < bodyB.edges.length; j += 1) {
      axis.crossVectors(edgesA[i], edgesB[j])
      const long = axis.length()
      // Parallel: already covered by the faces, and normalising this
      // would give a direction made of rounding error.
      if (long < TOO_SHORT) continue
      axis.multiplyScalar(1 / long)
      if (!consider(axis)) return null
    }
  }
  if (!found) return null
  return { normal: best.clone(), depth }
}

/** The corner of a shape that reaches furthest along a direction. */
function deepest(points: THREE.Vector3[], count: number, along: THREE.Vector3) {
  let pick = 0
  let far = -Infinity
  for (let i = 0; i < count; i += 1) {
    const d = points[i].dot(along)
    if (d > far) { far = d; pick = i }
  }
  return points[pick].clone()
}

/**
 * Cut a polygon against one plane, keeping what is on the near side.
 *
 * Sutherland and Hodgman. A corner inside is kept; an edge that
 * crosses the plane gains the point where it crosses.
 */
function clip(shape: THREE.Vector3[], along: THREE.Vector3, limit: number) {
  const kept: THREE.Vector3[] = []
  for (let i = 0; i < shape.length; i += 1) {
    const here = shape[i]
    const next = shape[(i + 1) % shape.length]
    const a = here.dot(along) - limit
    const b = next.dot(along) - limit
    if (a <= 0) kept.push(here)
    if ((a > 0) !== (b > 0)) kept.push(here.clone().lerp(next, a / (a - b)))
  }
  return kept
}

/** Where two hulls meet, as every point they meet at. */
function hullsTouching(a: Form, bodyA: Carved, b: Form, bodyB: Carved): Touch[] {
  const apart = separating(a, bodyA, b, bodyB)
  if (!apart) return []
  const { normal, depth } = apart

  // Whichever shape meets the push most squarely owns the face
  // everything else is measured against.
  let bestA = -Infinity
  let faceA = -1
  for (let i = 0; i < bodyA.faces.length; i += 1) {
    const how = normalsA[i].dot(normal)
    if (how > bestA) { bestA = how; faceA = i }
  }
  let bestB = -Infinity
  let faceB = -1
  for (let i = 0; i < bodyB.faces.length; i += 1) {
    const how = -normalsB[i].dot(normal)
    if (how > bestB) { bestB = how; faceB = i }
  }

  const single = (): Touch[] => [{
    normal,
    depth,
    where: deepest(worldB, bodyB.points.length, normal.clone().negate())
      .addScaledVector(normal, depth / 2),
  }]

  // Neither meets it with a face: two edges crossing, which really do
  // touch at one point.
  if (Math.max(bestA, bestB) < 0.9) return single()

  const aIsFloor = bestA >= bestB
  const refBody = aIsFloor ? bodyA : bodyB
  const incBody = aIsFloor ? bodyB : bodyA
  const refWorld = aIsFloor ? worldA : worldB
  const incWorld = aIsFloor ? worldB : worldA
  const refNormal = (aIsFloor ? normalsA[faceA] : normalsB[faceB]).clone()
  const refLoop = refBody.faces[aIsFloor ? faceA : faceB].loop

  // The face of the other shape that most faces this one.
  const incNormals = aIsFloor ? normalsB : normalsA
  let incFace = 0
  let facing = Infinity
  for (let i = 0; i < incBody.faces.length; i += 1) {
    const how = incNormals[i].dot(refNormal)
    if (how < facing) { facing = how; incFace = i }
  }

  let shape = incBody.faces[incFace].loop.map((i) => incWorld[i].clone())

  /*
   * The sides of the reference face, as planes.
   *
   * A box has four of them and they are its other axes. A face of any
   * other shape has as many sides as it has corners, so they are built
   * from the face's own edges: along the edge, turned a quarter turn
   * in the plane of the face, and pointed away from its middle.
   */
  const refMiddle = new THREE.Vector3()
  for (const i of refLoop) refMiddle.add(refWorld[i])
  refMiddle.multiplyScalar(1 / refLoop.length)

  for (let i = 0; i < refLoop.length && shape.length; i += 1) {
    const here = refWorld[refLoop[i]]
    const next = refWorld[refLoop[(i + 1) % refLoop.length]]
    const edge = next.clone().sub(here)
    if (edge.lengthSq() < TOO_SHORT) continue
    const side = edge.cross(refNormal).normalize()
    if (side.dot(here.clone().sub(refMiddle)) < 0) side.negate()
    shape = clip(shape, side, here.dot(side))
  }
  if (!shape.length) return single()

  // Only the corners actually below the reference face are touching
  // it, and each carries its own depth. That is what lets a leaning
  // thing be held harder on the side it leans on.
  const plane = refWorld[refLoop[0]].dot(refNormal)
  const out: Touch[] = []
  for (const point of shape) {
    const into = plane - point.dot(refNormal)
    if (into < 0) continue
    out.push({ normal, depth: into, where: point.addScaledVector(refNormal, into / 2) })
  }
  return out.length ? out : single()
}

/** The nearest point to somewhere on one flat face, edges included. */
function nearestOnFace(
  points: THREE.Vector3[], loop: number[], normal: THREE.Vector3,
  to: THREE.Vector3, into: THREE.Vector3,
) {
  const first = points[loop[0]]
  const flat = to.clone().addScaledVector(normal, first.clone().sub(to).dot(normal))

  // Inside every side of the face: the projection is the answer.
  let inside = true
  const middle = new THREE.Vector3()
  for (const i of loop) middle.add(points[i])
  middle.multiplyScalar(1 / loop.length)
  for (let i = 0; i < loop.length; i += 1) {
    const here = points[loop[i]]
    const next = points[loop[(i + 1) % loop.length]]
    const edge = next.clone().sub(here)
    if (edge.lengthSq() < TOO_SHORT) continue
    const side = edge.clone().cross(normal).normalize()
    if (side.dot(here.clone().sub(middle)) < 0) side.negate()
    if (flat.dot(side) - here.dot(side) > 0) { inside = false; break }
  }
  if (inside) { into.copy(flat); return into }

  // Otherwise it is on one of the sides.
  let near = Infinity
  for (let i = 0; i < loop.length; i += 1) {
    const here = points[loop[i]]
    const next = points[loop[(i + 1) % loop.length]]
    const edge = next.clone().sub(here)
    const long = edge.lengthSq()
    const how = long < TOO_SHORT
      ? 0 : Math.max(0, Math.min(1, to.clone().sub(here).dot(edge) / long))
    const on = here.clone().addScaledVector(edge, how)
    const away = on.distanceToSquared(to)
    if (away < near) { near = away; into.copy(on) }
  }
  return into
}

/** A ball against a shape with flat faces. */
function ballTouching(ball: Form, radius: number, b: Form, bodyB: Carved): Touch[] {
  spread(b, bodyB, worldB, normalsB, edgesB)

  /*
   * Outside one of its faces by more than the radius: they are apart,
   * and for a convex shape that one face settles it.
   */
  let furthest = -Infinity
  let outer = 0
  for (let i = 0; i < bodyB.faces.length; i += 1) {
    const how = ball.at.dot(normalsB[i]) - worldB[bodyB.faces[i].loop[0]].dot(normalsB[i])
    if (how > radius) return []
    if (how > furthest) { furthest = how; outer = i }
  }

  // The middle of the ball is inside: push it out the nearest face.
  if (furthest <= 0) {
    const normal = normalsB[outer].clone().negate()
    return [{
      normal,
      depth: radius - furthest,
      where: ball.at.clone().addScaledVector(normal, radius),
    }]
  }

  // Otherwise the nearest point on the shape is on a face it is
  // outside of, and the nearest of those is the nearest of all.
  const on = new THREE.Vector3()
  const pick = new THREE.Vector3()
  let near = Infinity
  for (let i = 0; i < bodyB.faces.length; i += 1) {
    if (ball.at.dot(normalsB[i]) - worldB[bodyB.faces[i].loop[0]].dot(normalsB[i]) <= 0) continue
    nearestOnFace(worldB, bodyB.faces[i].loop, normalsB[i], ball.at, on)
    const away = on.distanceToSquared(ball.at)
    if (away < near) { near = away; pick.copy(on) }
  }
  const gap = Math.sqrt(near)
  if (gap > radius) return []

  // Dead on a corner: no direction to be pushed along but out of the shape.
  const normal = gap < TOO_SHORT
    ? normalsB[outer].clone().negate()
    : pick.clone().sub(ball.at).multiplyScalar(1 / gap)
  return [{ normal, depth: radius - gap, where: pick.clone() }]
}

/**
 * Where two shapes meet, as every point they meet at.
 *
 * Two boxes go the old way, which is the common case by a mile and was
 * measured. Anything else is worked out here.
 */
export function touchingAll(a: Form, b: Form): Touch[] {
  if (isBox(a) && isBox(b)) {
    return boxesTouching(
      { at: a.at, half: a.half, turn: a.turn },
      { at: b.at, half: b.half, turn: b.turn },
    )
  }
  const bodyA = shapeOf(a.shape, a.half)
  const bodyB = shapeOf(b.shape, b.half)

  if (bodyA.ball && bodyB.ball) {
    const between = b.at.clone().sub(a.at)
    const gap = between.length()
    const both = bodyA.ball + bodyB.ball
    if (gap >= both || gap < TOO_SHORT) return []
    const normal = between.multiplyScalar(1 / gap)
    return [{
      normal,
      depth: both - gap,
      where: a.at.clone().addScaledVector(normal, bodyA.ball - (both - gap) / 2),
    }]
  }
  if (bodyA.ball) {
    return ballTouching(a, bodyA.ball, b, bodyB)
  }
  if (bodyB.ball) {
    // Worked out the other way round, so the normal has to be turned
    // back: every caller is promised out of `a` and into `b`.
    return ballTouching(b, bodyB.ball, a, bodyA).map((touch) => ({
      normal: touch.normal.negate(),
      depth: touch.depth,
      where: touch.where,
    }))
  }
  return hullsTouching(a, bodyA, b, bodyB)
}

/** The one worst contact, for anybody who only wants to know if they touch. */
export function touching(a: Form, b: Form): Touch | null {
  let worst: Touch | null = null
  for (const one of touchingAll(a, b)) {
    if (!worst || one.depth > worst.depth) worst = one
  }
  return worst
}

/**
 * The world-aligned box that holds a shape.
 *
 * The controller walks on axis-aligned boxes and is handed these, so a
 * part resting at an angle is still something a person can stand on.
 */
export function boundsOf(form: Form, into: THREE.Box3) {
  const body = shapeOf(form.shape, form.half)
  if (body.ball) {
    into.min.set(form.at.x - body.ball, form.at.y - body.ball, form.at.z - body.ball)
    into.max.set(form.at.x + body.ball, form.at.y + body.ball, form.at.z + body.ball)
    return into
  }
  into.makeEmpty()
  const corner = new THREE.Vector3()
  for (const point of body.points) {
    into.expandByPoint(corner.copy(point).applyQuaternion(form.turn).add(form.at))
  }
  return into
}

/*
 * Its own scratch, not the pair the collision tests use.
 *
 * `heightAt` is asked by the walker, and the walker runs in the same
 * frame as the physics. Sharing the arrays would have one rewrite the
 * corners the other is still reading, which is this project's oldest
 * trap wearing yet another hat.
 */
const worldUp: THREE.Vector3[] = []
const normalsUp: THREE.Vector3[] = []
const edgesUp: THREE.Vector3[] = []

/**
 * How high the shape's surface is directly above or below a spot on
 * the ground, or nothing if the shape is not over that spot at all.
 *
 * This is what makes a ramp something to walk up. The walker steps up
 * onto whatever is under it, and until now "whatever is under it" was
 * the top of the box around the part: walking into a ramp put you on
 * the roof of it in one step, or stopped you dead at a wall.
 */
export function heightAt(form: Form, x: number, z: number): number | null {
  const body = shapeOf(form.shape, form.half)

  if (body.ball) {
    const dx = x - form.at.x
    const dz = z - form.at.z
    const across = body.ball * body.ball - dx * dx - dz * dz
    return across <= 0 ? null : form.at.y + Math.sqrt(across)
  }

  spread(form, body, worldUp, normalsUp, edgesUp)

  let top: number | null = null
  for (let f = 0; f < body.faces.length; f += 1) {
    const face = body.faces[f]
    const normal = normalsUp[f]
    // A face stood on its edge is over no ground at all.
    if (Math.abs(normal.y) < 1e-6) continue

    // Is the spot inside this face, looked at from above? Crossings of
    // a ray cast one way, counted: odd is in.
    let inside = false
    const loop = face.loop
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
      const here = worldUp[loop[i]]
      const there = worldUp[loop[j]]
      if ((here.z > z) === (there.z > z)) continue
      const at = (there.x - here.x) * (z - here.z) / (there.z - here.z) + here.x
      if (x < at) inside = !inside
    }
    if (!inside) continue

    const on = worldUp[loop[0]]
    const y = (normal.dot(on) - normal.x * x - normal.z * z) / normal.y
    if (top === null || y > top) top = y
  }
  return top
}
