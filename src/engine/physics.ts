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

/**
 * How much of a knock survives it. 0 is a dead stop, 1 a perfect bounce.
 *
 * Small on purpose. A part that bounces like a ball reads as rubber, and
 * a part that stops dead reads as a bug: a crate dropped off a ledge
 * should hop once and settle, which is what a toy made of plastic bricks
 * actually does.
 */
const BOUNCE = 0.2

/**
 * Below this impact, in stons a second, nothing bounces at all.
 *
 * Without it a settling box bounces on every step by an ever smaller
 * amount and never gets still enough to sleep. A bounce is for a real
 * landing, not for the last hair of a box coming to rest.
 */
const BOUNCE_ABOVE = 7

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
      this.carry(body)
      this.tumble(body, dt)

      const barely = body.velocity.length() < STILL && Math.abs(body.at.y - was) < STILL * dt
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
    const found = this.blocking(body, span)
    if (!found) return false
    const hit = found.span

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

    /*
     * What the speed becomes. Three cases, and only the first used to
     * exist.
     *
     * Against another part, the two share it by weight, so a crate run
     * into a line of crates sends the knock down the line instead of
     * stopping at the first one. Against the ground or a wall, a fast
     * landing keeps a fifth of itself as a hop and a slow one stops
     * dead, because a box that bounces on every step never gets still
     * enough to fall asleep.
     */
    const into = found.body
    if (into) {
      this.knock(body, into, axis)
    } else {
      const speed = body.velocity[axis]
      body.velocity[axis] = Math.abs(speed) > BOUNCE_ABOVE ? -speed * BOUNCE : 0
    }
    return true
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
   * A part that has come to rest sits square.
   *
   * This is the honest half of tumbling without a full rigid body. The
   * collision box stays axis-aligned the whole time, so while a part is
   * in the air what you see is turning and what it bumps into is still a
   * straight box. Letting it stop at some angle would leave that lie on
   * screen for ever; snapping to the nearest quarter turn as it settles
   * makes the box true again and looks like a brick that has landed.
   *
   * Said plainly because it is a limit, not a feature: parts tumble,
   * they do not come to rest leaning.
   */
  private settle(body: Body) {
    const square = new THREE.Quaternion();
    {
      const e = new THREE.Euler().setFromQuaternion(body.turn, 'XYZ')
      const quarter = Math.PI / 2
      e.x = Math.round(e.x / quarter) * quarter
      e.y = Math.round(e.y / quarter) * quarter
      e.z = Math.round(e.z / quarter) * quarter
      square.setFromEuler(e)
    }
    body.turn.copy(square)

    // The box follows the turn: a long part on its end is tall, not long.
    const turned = body.rest.clone().applyQuaternion(square)
    body.half.set(Math.abs(turned.x), Math.abs(turned.y), Math.abs(turned.z))
    this.draw(body)
  }

  /**
   * Two parts meet along one axis and share what they had.
   *
   * Straight 1-D exchange by weight, with a little bounce: the heavier
   * one barely notices, the lighter one is sent off. This is the thing
   * that makes a shove travel. Before it, every collision between two
   * parts was a dead stop for the one that moved and nothing at all for
   * the one that was hit, so a row of crates was a row of walls.
   */
  private knock(body: Body, other: Body, axis: 'x' | 'y' | 'z') {
    const mine = massOf(body)
    const theirs = massOf(other)
    const ours = mine + theirs

    const closing = body.velocity[axis] - other.velocity[axis]
    // Already parting: nothing to share, and sharing it would suck them
    // together.
    if (Math.abs(closing) < 0.001) { body.velocity[axis] = 0; return }

    const give = (1 + BOUNCE) * closing
    body.velocity[axis] -= give * (theirs / ours)
    other.velocity[axis] += give * (mine / ours)

    /*
     * And it tumbles, because a knock almost never lands dead on the
     * centre. The further off-centre the two are across the other two
     * axes, the harder it turns, which is why a part clipped on one
     * corner spins and one hit square in the face does not.
     */
    const off = new THREE.Vector3(
      other.at.x - body.at.x, other.at.y - body.at.y, other.at.z - body.at.z,
    )
    off[axis] = 0
    const reach = Math.max(body.half.x, body.half.y, body.half.z)
    if (off.length() > 0.01 && reach > 0.01) {
      const hit = new THREE.Vector3()
      hit[axis] = closing
      const spin = new THREE.Vector3().crossVectors(off.divideScalar(reach), hit)
      this.addSpin(body, spin.clone().multiplyScalar(TUMBLE * (theirs / ours)))
      this.addSpin(other, spin.multiplyScalar(-TUMBLE * (mine / ours)))
    }

    other.asleep = false
    other.still = 0
  }

  /** Add to a body's tumble, up to the fastest it is allowed to go. */
  private addSpin(body: Body, by: THREE.Vector3) {
    body.spin.add(by)
    const most = SPIN_MOST * Math.PI * 2
    if (body.spin.length() > most) body.spin.setLength(most)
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
   * The first thing this body's box is inside, if anything.
   *
   * It returns **which body** it was as well as where, because stopping
   * dead against another part and handing it nothing is the whole
   * difference between a box that shunts the next one along and a box
   * that behaves like it hit a wall. The old version threw that away.
   */
  private blocking(body: Body, span: Span): { span: Span; body: Body | null } | null {
    for (const box of this.statics) {
      if (box.isEmpty()) continue
      if (overlaps(span, box)) return { span: box, body: null }
    }

    for (const other of this.bodies) {
      if (other === body || other.dropped) continue
      if (overlaps(span, spanOf(other.at, other.half))) {
        // Landing on something asleep wakes it: a pile you drop a part on
        // should settle again rather than hold the new weight rigidly.
        if (other.asleep) { other.asleep = false; other.still = 0 }
        return { span: spanOf(other.at, other.half), body: other }
      }
    }

    if (this.walker && overlaps(span, this.walker)) return { span: this.walker, body: null }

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
