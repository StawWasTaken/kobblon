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
 * Oriented boxes under gravity, pushed apart along whichever direction
 * costs least and knocked about at the point where they actually met,
 * with grip, resting and sleeping. It is deliberately the same idiom as
 * `Controller`: a body and a person falling through the same World
 * should stop on the same ledge at the same height, and two different
 * collision routines are two different answers to that.
 *
 * ## Parts turn now
 *
 * They used to tumble in the air and snap flat the moment they landed,
 * and this comment used to explain why: collision was axis-aligned, so
 * a part resting at an angle would have looked one shape and bumped
 * like another. `obb.ts` is the piece that was missing. A crate dropped
 * on its corner topples the way it is leaning, a part knocked off a
 * ledge comes to rest however it fell, and you can stand on it where it
 * looks like it is.
 *
 * ## What this is still not, said plainly
 *
 * **Every shape is a box.** A cylinder, a wedge and a sphere all
 * collide as the box around them, which is what they have always done.
 * So a ball does not roll down a slope and a wedge is not a ramp: it is
 * a block. Wheels need real cylinder contact and are not built.
 *
 * **One number for inertia, not three.** A long plank resists going end
 * over end exactly as much as it resists rolling along its length. The
 * approximation is in `spread`, and it is there because one number
 * cannot drift out of step with the turn.
 *
 * **The controller still walks on world-aligned boxes.** A person
 * standing on a leaning crate stands on the box around it, so there is
 * a hair of air at the corners.
 *
 * No joints beyond `welds`, and no springs.
 */
import * as THREE from 'three'
import type { Solid } from './controller'
import type { WorldPart } from './experience'
import { touchingAll, boundsOf, type Form, type Touch } from './hull'
import { GRAVITY } from './units'

/** Fixed step. Gravity at a frame's mercy makes a stack breathe. */
const STEP = 1 / 120

/** Most steps in one frame, so a tab left in the background cannot freeze it. */
const MOST_STEPS = 8

/**
 * How much of its speed a body keeps each second while touching something.
 *
 * This was 0.0008, which is a floor of wet cement: a shoved crate kept
 * about a ston of travel and stopped, so a knock never reached whatever
 * was next to it and a row of parts behaved like a row of walls. At 0.2
 * a hard shove slides a crate a few stons and still comes to rest well
 * inside a second, which is both the look and the feel Staw asked for.
 */
const GROUND_DRAG = 0.2
/** The same through the air, which is nearly all of it. */
const AIR_DRAG = 0.6

/**
 * How many times a step tries to answer every contact at once.
 *
 * One pass resolves a box against the floor. It does not resolve the box
 * in a stack of three, because pushing the middle one up puts it into
 * the top one, and that is a contact nobody has looked at yet. Four is
 * enough for the piles anybody builds by hand and cheap enough to run a
 * hundred and twenty times a second.
 */
const PASSES = 24

/** How much of a knock comes back. Low: a brick, not a ball. */
const SPRING = 0.12

/**
 * Below this closing speed a contact does not bounce at all.
 *
 * A box resting on the ground is in contact every single step, and
 * every step gravity gives it a little downward speed. Giving a
 * twelfth of that back as a bounce is what a stack of three did
 * instead of going to sleep: it never stopped moving, so it never got
 * still enough to count as still.
 */
const DEAD = 1.2

/**
 * How far things are allowed to be inside each other before anything
 * is done about it, in stons.
 *
 * Pushing an overlap out to exactly nothing is what makes a pile
 * breathe: the correction is a position change the solver did not
 * account for in anybody's speed, so it reads as energy from nowhere
 * and the stack hums. Leaving a hair of overlap alone costs nothing
 * anybody can see and is the difference between a pile that settles
 * and a pile that never sleeps.
 */
const SLOP = 0.02

/**
 * How much of the rest to take out a second, as speed rather than as a
 * move.
 *
 * Moving a body out of an overlap directly is the obvious way and it
 * hums: the move is not in anybody's speed, so the next step it falls
 * back in, and a loaded box buzzes at half the slop for ever. Four
 * boxes in a pile each jittered about a hundredth of a ston a step,
 * which is small, visible if you look, and enough that none of them
 * ever slept.
 *
 * So the overlap is answered the same way everything else here is: as
 * a speed the contact asks for, solved with all the others. It cannot
 * add energy the solver does not know about, because the solver is
 * what applies it.
 */
const EASE = 0.2

/** And never faster than this, so a deep overlap eases out, not pings. */
const EASE_MOST = 6

/** How much sideways grip a contact has, as a share of the push. */
const GRIP = 0.55


/** Below this, in stons a second, a body resting is called still. */
const STILL = 0.35

/** How long it must be still before it stops being stepped at all. */
const SLEEP_AFTER = 0.45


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



/**
 * How much of the speed difference a body on top takes from the one
 * under it, per step.
 *
 * This is what makes a pile behave like a pile. Yank the bottom crate and
 * the ones above come along instead of hanging in the air waiting for
 * gravity to notice. Under one, so the top of a tall stack lags the
 * bottom and the whole thing leans as it goes, which is the look.
 */
const RUB = 0.35

/** The least a body can weigh, so a sliver of a part is not weightless. */
const LIGHTEST = 0.02

/**
 * How much of its spin a body keeps each second.
 *
 * Harder than the sliding drag. A part that is still turning after it
 * has stopped travelling looks possessed rather than heavy.
 */
const SPIN_DRAG = 0.03

/** The fastest a part may tumble, in turns a second, so a knock cannot blur it. */
const SPIN_MOST = 3

/** How much of a knock becomes tumble rather than travel. */
const TUMBLE = 0.9

/** What a body weighs: its size. Two stons cubed is eight times one. */
function massOf(body: Body) {
  return Math.max(LIGHTEST, 8 * body.half.x * body.half.y * body.half.z)
}

/** Do two spans sit over one another, ignoring height. */
function overFlat(a: Span, b: Span) {
  return a.min.x < b.max.x && a.max.x > b.min.x
      && a.min.z < b.max.z && a.max.z > b.min.z
}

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
   * How fast it is tumbling, in radians a second about each world axis.
   *
   * Staw: "we also want that unanchored stuff can rotate". A part knocked
   * off a ledge used to land exactly as flat as it started, which reads
   * as a sticker sliding about rather than a thing falling.
   */
  spin: THREE.Vector3
  /** Which way round it is now, on top of however the part was built. */
  turn: THREE.Quaternion
  /** How the part was built, so the tumble is on top of it and not instead. */
  built: THREE.Quaternion[]
  /** Half the box before any turning, so a snap can work it out again. */
  rest: THREE.Vector3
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

/** No turn at all, for a piece that never had one. */
const NO_TURN = new THREE.Quaternion()

/** No torque arm: a face lying flat on another face. Never written to. */
const ZERO = new THREE.Vector3()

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
  readonly statics: Solid[] = []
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

  setStatics(boxes: Solid[]) {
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
    this.before.clear()
    this.bodies.length = 0
    this.statics.length = 0
    this.walker = null
    this.owed = 0
  }

  /**
   * Where a body was when this step began.
   *
   * Kept here rather than on the body so that nothing outside has to
   * know about it, and reused rather than rebuilt so that a hundred and
   * twenty steps a second do not hand the collector two objects per
   * body per step.
   */
  private readonly before = new Map<Body, { at: THREE.Vector3; turn: THREE.Quaternion }>()

  private remember(body: Body) {
    let seen = this.before.get(body)
    if (!seen) {
      seen = { at: new THREE.Vector3(), turn: new THREE.Quaternion() }
      this.before.set(body, seen)
    }
    seen.at.copy(body.at)
    seen.turn.copy(body.turn)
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

    /*
     * Everybody moves, then everybody's contacts are answered together.
     *
     * One body at a time, start to finish, cannot settle a stack. The
     * bottom crate is resolved before the one above it has been moved
     * this step, so it is holding up a weight whose speed it has not
     * been told about, and the whole pile carries a standing downward
     * speed that never clears. It sat perfectly still and never counted
     * as still enough to sleep.
     *
     * So: move everybody, measure every contact in the World once, then
     * work the whole list over several times. That is the ordinary way
     * to solve a pile and it is the only way the middle of one ever
     * agrees with both its neighbours.
     */
    for (const body of awake) {
      this.remember(body)
      body.velocity.y -= GRAVITY * dt
    }

    /*
     * Contacts, then speeds, then move.
     *
     * The order is the whole thing. Moving first and asking afterwards
     * is the obvious way round, and it means a crate standing
     * motionless on the ground is pushed a step of gravity into the
     * floor every single step before anything gets a say, then shoved
     * back out. Four thousandths of a ston, invisible, and enough that
     * a pile never stops moving and so never sleeps.
     *
     * Answering first costs nothing: a body that is already touching
     * something has its speed taken off it before it is allowed to
     * spend it, so it does not sink at all. A body falling towards
     * something is not touching it yet, gets no impulse, moves, and is
     * answered next step, which is exactly as it was.
     */
    const hits: { body: Body; touch: Touch; other: Body | null; share: number }[] = []
    const standing = new Set<Body>()
    for (const body of awake) {
      /*
       * How many corners share this contact.
       *
       * A face lying on a face gives four points, and each of them is
       * only a quarter of the contact. Letting every one of them cancel
       * the whole closing speed is four impulses where there should be
       * one: the first turns the body a little, which makes the second
       * see a speed that is not really there, and a box dropped
       * squarely onto flat ground span sixty-eight degrees on landing.
       */
      const mine = this.contacts(body)
      const count = new Map<Body | null, number>()
      for (const hit of mine) count.set(hit.other, (count.get(hit.other) ?? 0) + 1)
      for (const hit of mine) {
        hits.push({
          body, touch: hit.touch, other: hit.other,
          share: 1 / (count.get(hit.other) ?? 1),
        })
        if (hit.touch.normal.y > 0.5) standing.add(body)
      }
    }

    for (let pass = 0; pass < PASSES; pass += 1) {
      const wants = hits.map((hit) => this.plan(hit.body, hit.touch, hit.other, hit.share, dt))
      for (const want of wants) this.apply(want)
    }

    for (const body of awake) {
      body.at.addScaledVector(body.velocity, dt)
      this.tumble(body, dt)
      this.reframe(body)
    }

    for (const body of awake) {
      if (body.at.y < VOID) {
        body.dropped = true
        for (const piece of body.pieces) piece.object.visible = false
        if (body.solid) body.solid.box.makeEmpty()
        continue
      }

      const grounded = standing.has(body)

      // Drag, as a proportion kept per second rather than a subtraction, so
      // it does not depend on the step.
      const keep = (grounded ? GROUND_DRAG : AIR_DRAG) ** dt
      body.velocity.x *= keep
      body.velocity.z *= keep

      this.shove(body)
      this.carry(body)

      /*
       * Still means it did not move, not that its speed is small.
       *
       * The old sweep set a speed to exactly zero when it hit
       * something, so asking whether the speed was small was the same
       * question. A contact impulse does not: it cancels the closing
       * speed and the next step's gravity puts some of it straight
       * back, so a crate sitting motionless on the ground reads about
       * four tenths of a ston a second for ever. That is one step of
       * gravity, and it is larger than `STILL` was, which meant a pile
       * that had plainly finished could never pass its own test.
       *
       * So the test is what it always meant: did this body move, and
       * did it turn. Both measured against where it was when the step
       * began.
       */
      const before = this.before.get(body)
      const shifted = before ? body.at.distanceTo(before.at) : Infinity
      const turned = before ? body.turn.angleTo(before.turn) : Infinity
      const barely = shifted < STILL * dt && turned < STILL * dt
      body.still = barely && grounded ? body.still + dt : 0
      if (body.still >= SLEEP_AFTER) {
        body.asleep = true
        body.velocity.set(0, 0, 0)
        body.spin.set(0, 0, 0)
        this.settle(body)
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
    let along: 'x' | 'z' | null = null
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
      along = axis
    }

    if (moved) {
      body.asleep = false
      body.still = 0
      /*
       * Caught off centre, so it turns as it goes. Walking square into
       * the middle of a crate pushes it straight; clipping its corner
       * sends it round, which is the thing people try first.
       */
      const sideways = along === 'x'
        ? body.at.z - (walker.min.z + walker.max.z) / 2
        : body.at.x - (walker.min.x + walker.max.x) / 2
      const reach = Math.max(body.half.x, body.half.y, body.half.z, 0.01)
      this.addSpin(body, new THREE.Vector3(
        0, (along === 'x' ? -sideways : sideways) / reach * TUMBLE * 0.6, 0,
      ))
    }
  }

  /**
   * Add to a body's spin, capped.
   *
   * Uncapped, a corner clipped at speed sends a part into a blur that
   * takes a visible second to calm down, and a blur is not a thing
   * anybody can read as a crate.
   */
  private addSpin(body: Body, by: THREE.Vector3) {
    body.spin.add(by)
    const rate = body.spin.length()
    if (rate > SPIN_MOST) body.spin.multiplyScalar(SPIN_MOST / rate)
  }

  /**
   * The body as an oriented box: its own half-extents, its own turn.
   *
   * `half` is the world-aligned box around it, which is what the
   * controller walks on and what the cheap overlap tests use. `rest` is
   * the real shape. Collision asks the real shape.
   */
  private shapeOf(body: Body): Form {
    return {
      at: body.at, half: body.rest, turn: body.turn,
      /*
       * What it actually is, not the box it is drawn inside.
       *
       * This used to say box for everything, which is why a ramp was a
       * wall you could see through and a ball did not roll.
       *
       * A welded group stays a box whatever it is made of: its `rest`
       * is the box around the whole group, and the shape of whichever
       * part happens to lead it says nothing about that.
       */
      shape: body.pieces.length === 1 && body.part.kind === 'box'
        ? body.part.shape ?? 'box' : 'box',
    }
  }

  /**
   * The world box around a body, rebuilt after it turns.
   *
   * Everything that is not the contact solver still thinks in
   * world-aligned boxes: the controller's solids, the sleep wake-up, the
   * shove and the carry. They get the box that holds the turned part,
   * which is wider than the part at its corners and never narrower, so
   * they stay conservative rather than wrong.
   */
  private reframe(body: Body) {
    boundsOf(this.shapeOf(body), this.framing)
    this.framing.getSize(body.half).multiplyScalar(0.5)
  }
  private readonly framing = new THREE.Box3()

  /**
   * How hard a body is to spin, as one number rather than a tensor.
   *
   * A real inertia tensor is three numbers that have to be turned with
   * the body every step, and the difference it buys is that a long plank
   * resists end-over-end more than it resists rolling. Against that: one
   * number cannot go unstable, cannot drift out of step with the turn,
   * and is the same idiom as the rest of this file. Named here as the
   * approximation it is.
   */
  private spread(body: Body) {
    const h = body.rest
    return Math.max(0.05, (h.x * h.x + h.y * h.y + h.z * h.z) / 3)
  }



  /**
   * Everything this body is inside.
   *
   * Measured once a step, before anything is moved: a contact found
   * after a push is a contact against a position nobody else has been
   * told about.
   */
  private contacts(body: Body): { touch: Touch; other: Body | null }[] {
    const shape = this.shapeOf(body)
    const mine = spanOf(body.at, body.half)
    const found: { touch: Touch; other: Body | null }[] = []

    for (const one of this.statics) {
      const box = one.box
      if (!overlaps(mine, { min: box.min, max: box.max })) continue
      /*
       * Its real shape when it has one, and its box when it does not.
       *
       * Without this an anchored ramp is still a wall: `shapeOf` only
       * ever reaches parts that fall, and the ramps people build are
       * the ones bolted down.
       */
      if (one.real) {
        this.other.at.copy(one.real.at)
        this.other.half.copy(one.real.half)
        this.other.turn.copy(one.real.turn)
        this.other.shape = one.real.shape
      } else {
        box.getCenter(this.other.at)
        box.getSize(this.other.half).multiplyScalar(0.5)
        this.other.turn.identity()
        this.other.shape = 'box'
      }
      for (const touch of touchingAll(this.other, shape)) found.push({ touch, other: null })
    }

    for (const them of this.bodies) {
      if (them === body || them.dropped) continue
      if (!overlaps(mine, spanOf(them.at, them.half))) continue
      for (const touch of touchingAll(this.shapeOf(them), shape)) found.push({ touch, other: them })
    }

    if (this.walker && overlaps(mine, this.walker)) {
      this.other.at.copy(this.walker.min).add(this.walker.max).multiplyScalar(0.5)
      this.other.half.copy(this.walker.max).sub(this.walker.min).multiplyScalar(0.5)
      this.other.turn.identity()
      this.other.shape = 'box'
      for (const touch of touchingAll(this.other, shape)) found.push({ touch, other: null })
    }

    return found
  }


  /*
   * The scratch shape for whatever a body is being tested against that
   * is not another body: a static, or the person walking about. Both
   * really are world-aligned boxes, so this one stays a box.
   */
  private readonly other: Form = {
    at: new THREE.Vector3(), half: new THREE.Vector3(),
    turn: new THREE.Quaternion(), shape: 'box',
  }

  /**
   * What one contact wants to do about itself, without doing it.
   *
   * Worked out and applied separately, and that split is the whole
   * reason this is two methods. Answering each corner in turn and
   * letting the next one see the result means the corner that happens
   * to be first in the list gets the biggest say: a stack sitting
   * perfectly square drifted a steady hundredth of a ston a step in
   * whichever direction the clipping happened to list its corners, and
   * walked out from under itself. Every corner reading the same state
   * cannot have a favourite.
   */
  private plan(body: Body, touch: Touch, other: Body | null, share: number, dt: number) {
    const n = touch.normal
    const mine = massOf(body)

    /*
     * A body that is asleep is scenery.
     *
     * It used to be pushed, woken and given speed like any other, which
     * is how a stack of three stayed awake for ever: the middle one
     * resolved against the bottom one and woke it, the bottom one woke
     * the middle one back, and a pile that had plainly finished moving
     * never got a quiet step to count. Nothing about a part resting on
     * another part is news to either of them.
     */
    const solid = !other || other.asleep
    const theirs = solid ? Infinity : massOf(other)

    const r = touch.where.clone().sub(body.at)
    const spin = r.clone().cross(n)
    const mySpread = this.spread(body)
    const atPoint = body.velocity.clone().add(body.spin.clone().cross(r))

    let closing = atPoint.dot(n)
    let rTheirs: THREE.Vector3 | null = null
    let theirSpin = ZERO
    if (other && !solid) {
      rTheirs = touch.where.clone().sub(other.at)
      theirSpin = rTheirs.clone().cross(n)
      closing -= other.velocity.clone().add(other.spin.clone().cross(rTheirs)).dot(n)
    }

    /*
     * A real knock wakes what it hit. Resting on it does not.
     *
     * The events that should wake a sleeping part are: something lands
     * on it hard, somebody shoves it, or whatever was holding it up
     * goes away. The first is here, the second is `shove`, the third is
     * `wake`. A neighbour simply being in contact is none of them.
     */
    if (other && other.asleep && closing < -DEAD) {
      other.asleep = false
      other.still = 0
    }

    // Already coming apart: nothing to answer for.
    if (closing > 0) return null

    let give = 1 / mine + spin.lengthSq() / (mine * mySpread)
    if (other && !solid) give += 1 / theirs + theirSpin.lengthSq() / (theirs * this.spread(other))

    // A contact that is barely closing is a thing resting, not a thing
    // landing, and a thing resting does not bounce.
    const bounce = closing < -DEAD ? SPRING : 0

    /*
     * And the overlap, asked for as a speed rather than taken as a move.
     *
     * Never downwards, and that clause is round 125's crate going
     * through the floor under a car.
     *
     * A body a script drives is scenery to this solver: `massOf` makes
     * it immovable, so the whole overlap is taken out of the loose body
     * instead of shared. When the shortest way apart happens to point
     * down, that is a large speed straight into the ground, applied
     * every pass, and the floor's own contact gets one share against
     * several. The crate loses and leaves the World.
     *
     * Pushing a body down has never separated it from anything: the
     * floor is in that direction. Whatever the easing would have done
     * downwards, gravity is already doing, next step and every step.
     * So the overlap is eased out sideways and upwards and simply
     * waited out below. The closing-speed term above is untouched, so
     * nothing passes through anything; it is only the hurry that goes.
     */
    const slack = Math.max(0, touch.depth - SLOP)
    const easing = n.y < -0.5 ? 0 : Math.min(EASE_MOST, (EASE * slack) / dt)

    const push = (-(1 + bounce) * closing + easing) / give * share

    /*
     * Grip, along the surface rather than through it.
     *
     * Without it a crate landing on a slope slides for ever and a part
     * knocked spinning never stops turning against the ground. Capped
     * at a share of the push, so a light touch grips lightly, which is
     * what stops a box being yanked to a halt the instant it lands.
     */
    const sideways = atPoint.clone().addScaledVector(n, -atPoint.dot(n))
    const speed = sideways.length()
    let drag = 0
    let alongSpin = ZERO
    if (speed >= 0.001) {
      sideways.multiplyScalar(1 / speed)
      alongSpin = r.clone().cross(sideways)
      let slide = 1 / mine + alongSpin.lengthSq() / (mine * mySpread)
      if (other && !solid) slide += 1 / theirs
      const most = GRIP * Math.abs(push)
      drag = Math.max(-most, Math.min(most, -speed / slide * share))
    }

    return { body, n, spin, mine, theirs, mySpread, solid, rTheirs, theirSpin,
             push, drag, sideways, alongSpin, other }
  }



  /** And then every contact's answer, applied together. */
  private apply(plan: ReturnType<Physics['plan']>) {
    if (!plan) return
    const { body, n, spin, mine, theirs, mySpread, solid, rTheirs, theirSpin,
            push, drag, sideways, alongSpin, other } = plan

    body.velocity.addScaledVector(n, push / mine)
    body.spin.addScaledVector(spin, push / (mine * mySpread))
    body.velocity.addScaledVector(sideways, drag / mine)
    body.spin.addScaledVector(alongSpin, drag / (mine * mySpread))

    if (other && !solid && rTheirs) {
      other.velocity.addScaledVector(n, -push / theirs)
      other.spin.addScaledVector(theirSpin, -push / (theirs * this.spread(other)))
      other.velocity.addScaledVector(sideways, -drag / theirs)
    }
  }
  /**
   * Turn the body by however fast it is spinning, and slow the spin.
   *
   * World axes rather than its own, which is the cheap way and the right
   * one here: the spin comes from where a knock landed, which is a world
   * direction, and a part that has stopped is squared up anyway.
   */
  private tumble(body: Body, dt: number) {
    const rate = body.spin.length()
    if (rate < 0.0001) return

    const step = new THREE.Quaternion().setFromAxisAngle(
      body.spin.clone().normalize(), rate * dt,
    )
    body.turn.premultiply(step).normalize()

    const keep = SPIN_DRAG ** dt
    body.spin.multiplyScalar(keep)
    if (body.spin.length() < 0.02) body.spin.set(0, 0, 0)
  }

  /**
   * A body that has come to rest keeps the angle it came to rest at.
   *
   * This used to snap to the nearest quarter turn, and said so: the
   * collision box was axis-aligned the whole time, so a part allowed to
   * stop at an angle would have left the shape on screen disagreeing
   * with the shape things bump into, for ever.
   *
   * The collision is oriented now, so there is nothing left to hide. A
   * crate that topples onto a pile and comes to rest leaning stays
   * leaning, and you can stand on it where it looks like it is.
   */
  private settle(body: Body) {
    body.turn.normalize()
    this.reframe(body)
    this.draw(body)
  }
  /**
   * What is riding on this body comes with it.
   *
   * A pile has to behave like a pile. Pull the bottom crate out and the
   * ones above should go along for a moment rather than hang there
   * waiting for gravity to notice them. Only a share of the difference
   * each step, so a tall stack leans as it starts moving instead of
   * sliding as one welded lump.
   */
  private carry(body: Body) {
    if (Math.abs(body.velocity.x) < STILL && Math.abs(body.velocity.z) < STILL) return

    const span = spanOf(body.at, body.half)
    for (const other of this.bodies) {
      if (other === body || other.dropped) continue
      const theirs = spanOf(other.at, other.half)
      // Sitting on this one's top face, give or take the same hair the
      // walker is allowed.
      if (Math.abs(theirs.min.y - span.max.y) > ON_TOP) continue
      if (!overFlat(span, theirs)) continue

      other.velocity.x += (body.velocity.x - other.velocity.x) * RUB
      other.velocity.z += (body.velocity.z - other.velocity.z) * RUB
      other.asleep = false
      other.still = 0
    }
  }

  /**
   * Put a body's meshes where the body now is.
   *
   * Public for the same reason as `statics`: anything that moves a
   * body itself, such as turning it over, has to be able to show the
   * result. It was private and being reached for.
   */
  draw(body: Body) {
    if (body.dropped) return

    for (let i = 0; i < body.pieces.length; i += 1) {
      const piece = body.pieces[i]
      /*
       * The offset turns with the body, so a welded pair swings about
       * its own middle rather than each half spinning on the spot.
       */
      const off = piece.offset.clone().applyQuaternion(body.turn)
      piece.object.position.set(body.at.x + off.x, body.at.y + off.y, body.at.z + off.z)
      /* The tumble on top of however the part was built, never instead. */
      piece.object.quaternion.copy(body.turn).multiply(body.built[i] ?? NO_TURN)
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
