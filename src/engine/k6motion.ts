/*
 * How the new body moves.
 *
 * The old rig carried twelve baked clips inside the file. The new limbs
 * carry none, so every pose is worked out here, each frame, as rotations
 * about the joints. That is not a loss: a clip is one skeleton's idea of a
 * walk, and this body is ten pieces that can come from three bundles, so
 * there is no one skeleton to bake against.
 *
 * Staw asked for "a bit bouncy... more casual with legs bending if
 * possible", and was clear it should not be EXTRA bouncy. So:
 *
 *  - Walking is the classic blocky walk, which Staw asked for on 2027-01-01:
 *    straight arms and legs swinging whole from the shoulders and the hips.
 *    The knees only give enough to bring a foot through, and everything else
 *    here (the dances, the landing, sitting) still bends properly.
 *  - Nothing locks straight. There is a small bend in the knees and elbows
 *    even standing still, because a body at rest is not a diagram.
 *  - The bounce is in the body, not in the limbs: the hips rise and fall
 *    twice a cycle, once per step, which is what reads as weight.
 *
 * Every number here is a constant with a name, in one block, because
 * tuning a walk is done by moving numbers and looking - and a magic 0.37
 * buried in a sine is a number nobody dares touch later.
 */
import * as THREE from 'three'
import { bend, plantFeet, type Body, type BundleBook, type PieceSlot } from './k6rig'

export type Motion = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land' | 'sit'

/* How far each joint swings, in radians, and how fast the cycle runs. */
const TUNE = {
  /** A walk, at a walk. */
  walk: {
    hip: 0.55, knee: 0.16, shoulder: 0.55, elbow: 0.05,
    /** Lean of the whole body into the direction it is going. */
    lean: 0.02,
    /**
     * Cycles a second at full walking speed.
     *
     * 1.05 before, then 0.6, now 0.35. Staw has said this twice:
     * "theyre too fast, TOO FAST, it looks like its in x2", and then
     * again of 0.6, "the walking animation is too fast". Right both
     * times, and the arithmetic says so rather than it being a matter
     * of taste.
     *
     * This number is not cycles a second. `phase` advances by
     * `rate * speed` and wraps at 2*pi, so with the walk at 26 stons a
     * second the steps a second are rate * 26 / pi:
     *
     *   1.05  8.7 steps a second
     *   0.6   5.0
     *   0.35  2.9
     *   0.28  2.3   <- here, with the blocky walk
     *
     * A person walking briskly does about 2. So 0.6 was still two and
     * a half times life.
     *
     * Why it was ever high, and the cost of lowering it: a K6 is 10
     * stons tall and walks 26 stons a second, which is 2.6 of its own
     * heights a second where a person does about 0.8. The legs were
     * running near the rate the feet need to keep up with the ground.
     * Slowing them means the feet skate more, and they already did.
     *
     * Asked whether to lengthen the stride instead, which would fix
     * the cause rather than trade one artefact for another, Staw
     * chose the rate alone: "just slower animation cuz its walking
     * too fast". So the gait is the same gait, slower, and the
     * skating is the accepted cost. Not stopped at 2 because the
     * skating at 26 stons a second becomes the thing you notice
     * instead.
     */
    rate: 0.28,
    /** Shoulders turning against the hips. */
    twist: 0.05,
    /**
     * How much of the drop between steps is kept, from 0 to 1.
     *
     * Straight legs at full swing are a good deal shorter than straight legs
     * standing, so keeping all of it pumps the body up and down. Keeping none
     * is a body on rails. Part of it is the bounce.
     */
    dip: 0.45,
  },
  /**
   * The same walk with a bigger swing.
   *
   * And this, not `walk`, is the cycle somebody sees when they move.
   *
   * `settle` plays `run` above 14 stons a second, and there is one
   * speed on Kobblon, 26, with no sprint. So a player who is moving at
   * all is always in this one. `walk` plays between 0.6 and 14, which
   * is the fraction of a second spent getting up to speed and nothing
   * else.
   *
   * Worth writing down because it cost a wrong fix. Staw said the
   * walking animation was too fast, which it was, and the rate above
   * was lowered for it. It changed almost nothing he could see,
   * because the cycle he was watching is this one. Caught by measuring
   * the phase in the running engine rather than trusting the
   * arithmetic: it reported `motion: run` at 23.4 radians a second,
   * which is 0.9 * 26 and not the walk at all.
   *
   * 0.9 was 7.4 steps a second. A fast run is about 3. Halved to 0.45,
   * which is 3.7, and deliberately not taken lower: the body covers
   * 2.6 of its own heights a second, so the feet skate more with every
   * step taken off, and past here the sliding is what you notice
   * instead of the speed.
   *
   * Then 0.32, 2.6 steps a second, with the blocky walk: Staw tried it at
   * 0.42 and it was still "a bit too fast".
   */
  run: {
    hip: 0.82, knee: 0.3, shoulder: 0.88, elbow: 0.08,
    lean: 0.05, rate: 0.32,
    twist: 0.08, dip: 0.4,
  },
  /** Standing about. Breathing, and a slow shift of weight. */
  idle: { breathe: 0.012, sway: 0.035, rate: 0.18 },
  /** Nothing is ever quite straight. */
  rest: { knee: 0.07, elbow: 0.12, shoulder: 0.03 },
  /** In the air, and coming down from it. */
  air: { hip: 0.5, knee: 0.85, shoulder: 1.0, elbow: 0.45 },
  /** The squash on landing, and how long it takes to come back up. */
  land: { spread: 0.5, seconds: 0.26 },
  /** Folded onto a seat. */
  sit: { hip: 1.55, knee: 1.5, shoulder: 0.22, elbow: 0.5 },
}

const HIPS: PieceSlot[] = ['left_thigh', 'right_thigh']
const SHOULDERS: PieceSlot[] = ['left_upper_arm', 'right_upper_arm']

const swing = (one: THREE.Object3D | undefined, by: number) => {
  if (one) one.rotation.set(by, 0, 0)
}

/** What everything rests at, so no pose leaks into the next frame. */
export const REST = TUNE.rest

/**
 * Put every joint back where it rests.
 *
 * Pulled out of `poseBody` so the emotes can start from the same place.
 * An emote that posed on top of whatever the last frame left would drift,
 * and the drift would only show after somebody had been dancing a while,
 * which is the worst time to find it.
 */
export function restPose(book: BundleBook, body: Body) {
  const P = body.piece
  const rest = TUNE.rest
  body.frame.rotation.set(0, 0, 0)
  body.frame.position.y = body.frame.userData.stand as number
  for (const slot of [...HIPS, ...SHOULDERS]) swing(P[slot], 0)
  /* The head too. Nothing else moves it, but the emotes do. */
  P.head?.rotation.set(0, 0, 0)
  bend(book, body, 'left_shin', rest.knee)
  bend(book, body, 'right_shin', rest.knee)
  bend(book, body, 'left_forearm', rest.elbow)
  bend(book, body, 'right_forearm', rest.elbow)
  swing(P.left_upper_arm, rest.shoulder)
  swing(P.right_upper_arm, rest.shoulder)
}

/**
 * Pose a body for this frame.
 *
 * `phase` is carried by the caller rather than kept here, so two bodies
 * doing the same thing are not in lockstep and one body does not jump when
 * it changes what it is doing. `since` is how long the current motion has
 * been running, which only the landing squash needs.
 */
export function poseBody(
  book: BundleBook,
  body: Body,
  motion: Motion,
  phase: number,
  { since = 0, speed = 1 } = {},
) {
  const P = body.piece
  const rest = TUNE.rest

  restPose(book, body)

  if (motion === 'walk' || motion === 'run') {
    const t = motion === 'run' ? TUNE.run : TUNE.walk
    const p = phase

    /*
     * One swing, out and back. It hangs a moment at each end and is quick
     * through the middle, which is what gives the blocky walk its snap. A
     * plain sine is the same walk underwater.
     */
    const s = Math.tanh(1.2 * Math.sin(p)) / Math.tanh(1.2)

    /* Each arm goes with the leg on the other side. */
    swing(P.left_thigh, t.hip * s)
    swing(P.right_thigh, -t.hip * s)
    swing(P.left_upper_arm, rest.shoulder - t.shoulder * s)
    swing(P.right_upper_arm, rest.shoulder + t.shoulder * s)

    /*
     * Only the leg coming forward gives at the knee, and only while it
     * passes the other one, so the foot does not drag through the floor.
     */
    const knee = (at: number) => rest.knee * 0.5 + t.knee * Math.max(0, -Math.cos(at)) ** 2
    bend(book, body, 'left_shin', knee(p))
    bend(book, body, 'right_shin', knee(p + Math.PI))

    const elbow = (at: number) => rest.elbow + t.elbow * Math.max(0, Math.sin(at))
    bend(book, body, 'left_forearm', elbow(p))
    bend(book, body, 'right_forearm', elbow(p + Math.PI))

    /* A little of the body in it, so it sits with the other animations: the
       shoulders turn with the arms, the weight rolls onto each foot, and the
       head keeps looking where it is going. */
    body.frame.rotation.set(t.lean, -t.twist * s, t.twist * 0.4 * s)
    P.head?.rotation.set(-t.lean * 0.6, t.twist * 0.9 * s, -t.twist * 0.4 * s)

    const flat = body.frame.position.y
    plantFeet(body)
    const planted = body.frame.position.y
    /* Never lower than planted, or the passing foot dips into the floor. */
    body.frame.position.y = Math.max(planted, flat + (planted - flat) * t.dip)
    return
  }

  if (motion === 'idle') {
    const t = TUNE.idle
    body.frame.position.y += t.breathe * Math.sin(phase)
    /* A slow shift of weight, so standing still is not frozen. */
    swing(P.left_upper_arm, rest.shoulder + t.sway * Math.sin(phase * 0.5))
    swing(P.right_upper_arm, rest.shoulder + t.sway * Math.sin(phase * 0.5 + 1))
    body.frame.rotation.z = 0.012 * Math.sin(phase * 0.5)
    plantFeet(body)
    return
  }

  if (motion === 'jump' || motion === 'fall') {
    const t = TUNE.air
    /* Going up, the knees tuck. Coming down, the legs reach for the floor. */
    const tuck = motion === 'jump' ? 1 : 0.45
    swing(P.left_thigh, t.hip * tuck)
    swing(P.right_thigh, t.hip * tuck * 0.8)
    bend(book, body, 'left_shin', rest.knee + t.knee * tuck)
    bend(book, body, 'right_shin', rest.knee + t.knee * tuck * 0.8)
    swing(P.left_upper_arm, rest.shoulder - t.shoulder * tuck)
    swing(P.right_upper_arm, rest.shoulder - t.shoulder * tuck)
    bend(book, body, 'left_forearm', rest.elbow + t.elbow)
    bend(book, body, 'right_forearm', rest.elbow + t.elbow)
    /*
     * And a slow drift, because a held pose in the air reads as the
     * game having stopped. Falling is the longest anybody looks at one
     * of these poses, which is why Staw saw it on the fall.
     */
    const drift = Math.sin(since * 2.4)
    body.frame.rotation.z = 0.05 * drift
    body.frame.rotation.y = 0.07 * Math.sin(since * 1.7)
    if (P.head) P.head.rotation.x = -(0.1 + 0.05 * drift)
    return
  }

  if (motion === 'land') {
    const t = TUNE.land
    /*
     * Squash and back up, once, over a fixed time - not a loop. It eases
     * out rather than stopping dead, so the body settles instead of
     * snapping back to standing.
     */
    const through = Math.min(1, since / t.seconds)
    const amount = (1 - through) * Math.cos(through * Math.PI * 0.5)
    swing(P.left_thigh, t.spread * amount)
    swing(P.right_thigh, t.spread * amount)
    bend(book, body, 'left_shin', rest.knee + t.spread * 1.6 * amount)
    bend(book, body, 'right_shin', rest.knee + t.spread * 1.6 * amount)
    swing(P.left_upper_arm, rest.shoulder - 0.5 * amount)
    swing(P.right_upper_arm, rest.shoulder - 0.5 * amount)
    /* The squash is the knees bending; the hips drop because of it. */
    plantFeet(body)
    return
  }

  if (motion === 'sit') {
    const t = TUNE.sit
    /*
     * Negative, and that is the whole of this pose being right.
     *
     * A positive `rotation.x` on a thigh turns it towards -Z, and K6
     * faces +Z, so `+hip` folded both legs up BEHIND the body: Staw's
     * word for it was "interesting". The thighs have to come forward
     * onto the seat, which is the other sign.
     *
     * The knee stays positive. A knee bends one way whatever the hip is
     * doing, and from a thigh pointing forwards that same bend drops the
     * shin downwards, which is what sitting looks like.
     */
    swing(P.left_thigh, -t.hip)
    swing(P.right_thigh, -t.hip)
    bend(book, body, 'left_shin', t.knee)
    bend(book, body, 'right_shin', t.knee)
    /* Hands towards the lap, so forward here too. */
    swing(P.left_upper_arm, rest.shoulder - t.shoulder)
    swing(P.right_upper_arm, rest.shoulder - t.shoulder)
    bend(book, body, 'left_forearm', rest.elbow + t.elbow)
    bend(book, body, 'right_forearm', rest.elbow + t.elbow)
  }
  void speed
}

/**
 * How fast the cycle should run for a given motion.
 *
 * Kept beside the tuning rather than in the caller: a walk whose feet
 * skate is a walk whose rate was decided somewhere else.
 */
export function rateFor(motion: Motion, speed: number): number {
  if (motion === 'walk') return TUNE.walk.rate * Math.max(0.35, speed)
  if (motion === 'run') return TUNE.run.rate * Math.max(0.5, speed)
  if (motion === 'idle') return TUNE.idle.rate
  return 0
}
