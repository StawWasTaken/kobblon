/**
 * Parts that fall.
 *
 * Staw: "i finally want a roblox-like gravity where we can unanchore
 * stuff". Until now `anchored` was read, kept and acted on by nothing:
 * every part stood in the air whatever its file said, and the Workspace
 * had to tell people so ("Kept for when parts can fall. Nothing falls
 * yet."). It falls now.
 *
 * ## What this is
 *
 * Axis-aligned boxes under gravity, swept one axis at a time against
 * everything anchored and against each other, with friction, resting and
 * sleeping. It is deliberately the same idiom as `Controller`: a body and
 * a person falling through the same World should stop on the same ledge
 * at the same height, and two different collision routines are two
 * different answers to that.
 *
 * ## What this is not, said plainly
 *
 * **Parts do not tumble.** A box dropped on a corner lands flat rather
 * than toppling. Rotation needs an inertia tensor and a contact manifold
 * per pair, which is a different and much larger piece of work, and half
 * of it - parts that spin but never come to rest - would be worse than
 * none. A part keeps the `turn` its file gave it.
 *
 * So: no torque, no rolling, no joints beyond `welds`, no springs. A
 * sphere slides; it does not roll. Anything claiming otherwise in a
 * creator-facing control would be the fake functionality the vision
 * forbids.
 */
import * as THREE from 'three'
import type { Solid } from './controller'
import type { WorldPart } from './experience'
import { GRAVITY } from './units'

/** Fixed step. Gravity at a frame's mercy makes a stack breathe. */
const STEP = 1 / 120

/** Most steps in one frame, so a tab left in the background cannot freeze it. */
const MOST_STEPS = 8

/** How much of its speed a body keeps each second while touching something. */
const GROUND_DRAG = 0.0008
/** The same through the air, which is nearly all of it. */
const AIR_DRAG = 0.6

/** Below this, in stons a second, a body resting is called still. */
const STILL = 0.35

/** How long it must be still before it stops being stepped at all. */
const SLEEP_AFTER = 0.45

/** A body is never moved further than this in one step, so it cannot tunnel. */
const MOST_MOVE = 1.5

/** Out of the World. A part that falls for ever is removed rather than kept. */
const VOID = -500

/**
 * How much of a walker's speed a part takes when it is shoved.
 *
 * Under one, so a part is heavier than a person and a run into a box
 * moves it rather than firing it across the World. There is no mass on a
 * part yet, so every part is this heavy - which is honest about what the
 * engine knows rather than inventing a number per part.
 */
const PUSH = 0.7

/** The quickest a shove can make something go, in stons a second. */
const PUSH_MOST = 28

/**
 * How far above a part's top a walker counts as standing on it.
 *
 * Without this, standing on a box shoves it: your box overlaps its top
 * by a hair every frame, the smaller overlap is vertical, and the part
 * slides out from under you. Standing on something is not pushing it.
 */
const ON_TOP = 0.35

/**
 * How far past the walker's own box a shove reaches.
 *
 * Because a part is a wall as well as a body: the controller is handed
 * it as a solid and stops the walker flush against its face, so the two
 * boxes touch and never overlap. A shove tested on overlap therefore
 * fired exactly never, and the check said so - "z 12.00 -> 12.00".
 *
 * Reach rather than overlap, and the direction is what decides it.
 */
const REACH = 0.5

export type Body = {
  /** The part this came from, for anybody who needs to know what fell. */
  part: WorldPart
  /**
   * What moves.
   *
   * More than one with `welds`: a welded group is one body carrying
   * several meshes, each at a fixed offset from the body's centre. That
   * is why this is a list rather than an object - a welded pair that
   * fell apart would make the field a lie.
   */
  pieces: { object: THREE.Object3D; offset: THREE.Vector3 }[]
  /** Half the body's box, in world stons. */
  half: THREE.Vector3
  /** The centre of that box. */
  at: THREE.Vector3
  velocity: THREE.Vector3
  /**
   * The entry in the controller's solids list, when this part is solid.
   *
   * The same object, updated in place rather than replaced. The
   * controller is handed the array once and keeps it, so swapping in a
   * new `Solid` would leave it holding the box this part had when the
   * World opened - which is this project's oldest trap, and it would
   * present as a person standing on thin air where a part used to be.
   */
  solid: Solid | null
  asleep: boolean
  /** Seconds spent barely moving, towards `SLEEP_AFTER`. */
  still: number
  /** Gone: fell out of the World. */
  dropped: boolean
}

/** A box, as the two numbers everything here actually uses. */
type Span = { min: THREE.Vector3; max: THREE.Vector3 }

const spanOf = (at: THREE.Vector3, half: THREE.Vector3): Span => ({
  min: new THREE.Vector3(at.x - half.x, at.y - half.y, at.z - half.z),
  max: new THREE.Vector3(at.x + half.x, at.y + half.y, at.z + half.z),
})

const overlaps = (a: Span, b: Span) =>
  a.min.x < b.max.x && a.max.x > b.min.x
  && a.min.y < b.max.y && a.max.y > b.min.y
  && a.min.z < b.max.z && a.max.z > b.min.z

export class Physics {
  /**
   * The boxes that do not move.
   *
   * Public because `loose.ts` in the applications needs them to turn a
   * part over against the world, and was reaching in for them. Read it;
   * `setStatics` is how it is replaced.
   */
  readonly statics: THREE.Box3[] = []
  readonly bodies: Body[] = []

  /** Left over from the last frame, so the step stays fixed. */
  private owed = 0

  /**
   * Somebody standing in the way.
   *
   * A person is an obstacle to a falling part, not the other way round:
   * a part lands on your head rather than through it. Set every frame
   * because a position read once is a position from before you moved.
   */
  private walker: Span | null = null
  private walkerVelocity = new THREE.Vector3()

  setStatics(boxes: THREE.Box3[]) {
    this.statics.length = 0
    this.statics.push(...boxes)
  }

  setWalker(box: THREE.Box3 | null, velocity?: THREE.Vector3) {
    this.walker = box ? { min: box.min.clone(), max: box.max.clone() } : null
    if (velocity) this.walkerVelocity.copy(velocity)
  }

  add(body: Body) {
    this.bodies.push(body)
  }

  clear() {
    this.bodies.length = 0
    this.statics.length = 0
    this.walker = null
    this.owed = 0
  }

  /** Anything within reach of this box starts moving again. */
  wake(near: THREE.Box3) {
    const span = { min: near.min, max: near.max }
    for (const body of this.bodies) {
      if (!body.asleep || body.dropped) continue
      if (overlaps(spanOf(body.at, body.half), span)) {
        body.asleep = false
        body.still = 0
      }
    }
  }

  step(dt: number) {
    if (!this.bodies.length) return

    this.owed = Math.min(this.owed + dt, STEP * MOST_STEPS)
    while (this.owed >= STEP) {
      this.owed -= STEP
      this.once(STEP)
    }

    for (const body of this.bodies) this.draw(body)
  }

  /**
   * One fixed step.
   *
   * Lowest body first. A stack settles from the bottom up, and resolved
   * top-down the upper boxes chase a floor that is still moving and the
   * whole pile jitters instead of coming to rest.
   */
  private once(dt: number) {
    /*
     * Anything the walker is touching wakes before the list of who is
     * awake is taken.
     *
     * A part that has settled is asleep, and asleep bodies are skipped -
     * so a shove applied inside the loop would never reach the one case
     * that matters most: walking into a box that is already resting,
     * which is every box, a second after it lands. The guard was in the
     * right place and watched the wrong moment.
     */
    if (this.walker) {
      for (const body of this.bodies) {
        if (!body.asleep || body.dropped) continue
        const near = {
          min: new THREE.Vector3(
            this.walker.min.x - REACH, this.walker.min.y, this.walker.min.z - REACH,
          ),
          max: new THREE.Vector3(
            this.walker.max.x + REACH, this.walker.max.y, this.walker.max.z + REACH,
          ),
        }
        if (!overlaps(spanOf(body.at, body.half), near)) continue
        // Not for somebody standing still on top of it: that is weight,
        // not a shove, and it would keep the whole stack awake for ever.
        const top = body.at.y + body.half.y
        const standing = this.walker.min.y >= top - ON_TOP
        if (standing && this.walkerVelocity.lengthSq() < 1) continue
        body.asleep = false
        body.still = 0
      }
    }

    const awake = this.bodies
      .filter((body) => !body.asleep && !body.dropped)
      .sort((a, b) => a.at.y - b.at.y)
    if (!awake.length) return

    for (const body of awake) {
      body.velocity.y -= GRAVITY * dt

      const was = body.at.y
      let grounded = false

      // One axis at a time, so a wall stops one direction and not all three.
      this.move(body, 'x', body.velocity.x * dt)
      this.move(body, 'z', body.velocity.z * dt)
      grounded = this.move(body, 'y', body.velocity.y * dt) && body.velocity.y <= 0

      if (body.at.y < VOID) {
        body.dropped = true
        for (const piece of body.pieces) piece.object.visible = false
        if (body.solid) body.solid.box.makeEmpty()
        continue
      }

      // Drag, as a proportion kept per second rather than a subtraction, so
      // it does not depend on the step.
      const keep = (grounded ? GROUND_DRAG : AIR_DRAG) ** dt
      body.velocity.x *= keep
      body.velocity.z *= keep

      this.shove(body)

      const barely = body.velocity.length() < STILL && Math.abs(body.at.y - was) < STILL * dt
      body.still = barely && grounded ? body.still + dt : 0
      if (body.still >= SLEEP_AFTER) {
        body.asleep = true
        body.velocity.set(0, 0, 0)
      }
    }
  }

  /**
   * Somebody walking into a part moves it.
   *
   * Staw asked for this on top of the falling. It is the first thing
   * anybody tries once a box is loose, and a part that holds its ground
   * against a person reads as broken rather than as heavy.
   *
   * Horizontal only, and never while they are standing on it: your box
   * overlaps its top by a hair every frame you stand there, the smallest
   * overlap is the vertical one, and the part would slide out from
   * under you. Standing on something is not pushing it.
   */
  private shove(body: Body) {
    const walker = this.walker
    if (!walker) return

    const span = spanOf(body.at, body.half)
    const near = {
      min: new THREE.Vector3(walker.min.x - REACH, walker.min.y, walker.min.z - REACH),
      max: new THREE.Vector3(walker.max.x + REACH, walker.max.y, walker.max.z + REACH),
    }
    if (!overlaps(span, near)) return

    // Standing on it, not walking into it.
    if (walker.min.y >= span.max.y - ON_TOP) return

    /*
     * The speed is handed over and the body moves itself next step.
     * Shoving its position directly fights the sweep that is about to
     * run and makes a box against a wall buzz.
     */
    let moved = false
    for (const axis of ['x', 'z'] as const) {
      const theirs = this.walkerVelocity[axis]
      if (Math.abs(theirs) < 0.5) continue

      // Only when they are actually heading into it. Walking away from a
      // box you are standing beside must not drag it along.
      const towards = body.at[axis] - (walker.min[axis] + walker.max[axis]) / 2
      if (Math.sign(towards) !== Math.sign(theirs)) continue

      const wanted = theirs * PUSH
      if (Math.abs(wanted) <= Math.abs(body.velocity[axis])) continue
      body.velocity[axis] = Math.max(-PUSH_MOST, Math.min(PUSH_MOST, wanted))
      moved = true
    }

    if (moved) { body.asleep = false; body.still = 0 }
  }

  /**
   * Moves one axis and stops on whatever is there.
   *
   * Returns whether something was in the way, which is how the caller
   * learns a body is standing on the ground rather than guessing from its
   * height.
   */
  private move(body: Body, axis: 'x' | 'y' | 'z', by: number) {
    if (by === 0) return false

    const want = Math.max(-MOST_MOVE, Math.min(MOST_MOVE, by))
    const from = body.at[axis]
    body.at[axis] = from + want

    const span = spanOf(body.at, body.half)
    const hit = this.blocking(body, span)
    if (!hit) return false

    // Put it back against the face it went through, a hair short of
    // touching: resting exactly on a boundary makes the next overlap test
    // argue with itself.
    const skin = 0.001
    body.at[axis] = want > 0
      ? hit.min[axis] - body.half[axis] - skin
      : hit.max[axis] + body.half[axis] + skin

    // Never pushed backwards past where it started. A body wedged between
    // two things has no answer, and the honest one is to stay put.
    if (want > 0 ? body.at[axis] < from : body.at[axis] > from) body.at[axis] = from

    body.velocity[axis] = 0
    return true
  }

  /** The first thing this body's box is inside, if anything. */
  private blocking(body: Body, span: Span): Span | null {
    for (const box of this.statics) {
      if (box.isEmpty()) continue
      if (overlaps(span, box)) return box
    }

    for (const other of this.bodies) {
      if (other === body || other.dropped) continue
      if (overlaps(span, spanOf(other.at, other.half))) {
        // Landing on something asleep wakes it: a pile you drop a part on
        // should settle again rather than hold the new weight rigidly.
        if (other.asleep) { other.asleep = false; other.still = 0 }
        return spanOf(other.at, other.half)
      }
    }

    if (this.walker && overlaps(span, this.walker)) return this.walker

    return null
  }

  /** Puts the meshes and the collision boxes where the body now is. */
  /**
   * Put a body's meshes where the body now is.
   *
   * Public for the same reason as `statics`: anything that moves a
   * body itself, such as turning it over, has to be able to show the
   * result. It was private and being reached for.
   */
  draw(body: Body) {
    if (body.dropped) return

    for (const piece of body.pieces) {
      piece.object.position.set(
        body.at.x + piece.offset.x,
        body.at.y + piece.offset.y,
        body.at.z + piece.offset.z,
      )
    }

    if (body.solid) {
      body.solid.box.min.set(
        body.at.x - body.half.x, body.at.y - body.half.y, body.at.z - body.half.z,
      )
      body.solid.box.max.set(
        body.at.x + body.half.x, body.at.y + body.half.y, body.at.z + body.half.z,
      )
    }
  }
}
