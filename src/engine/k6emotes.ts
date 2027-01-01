/**
 * The ten emotes, as poses rather than clips.
 *
 * The blocky rig reads its emotes off the animation file, because somebody
 * drew them. This rig has no clips at all, so each one is written here and
 * driven by the second hand instead.
 *
 * The six the blocky rig already offers come first and keep their names, so
 * `/emote` lists the same words whichever body somebody is in. The other
 * four are new. Staw took laugh and facepalm out: both were a lean and a
 * shake, and neither read as the thing it was named after.
 *
 * **Which way things turn**, because every pose below depends on it and
 * getting it wrong is what put the sit's legs behind the body:
 *
 *   - K6 faces **+Z**, and the character's left is **+X**.
 *   - A limb hangs down **-Y**. A positive `rotation.x` swings it towards
 *     **-Z**, which is backwards, so forwards is negative.
 *   - A positive `rotation.z` swings it towards **+X**, the character's
 *     left. So the left arm lifts on a positive z and the right arm on a
 *     negative one, and `pi` is straight up.
 */

import * as THREE from 'three'
import { bend, plantFeet, type Body, type BundleBook, type PieceSlot } from './k6rig'
import { restPose, REST } from './k6motion'
import { clipsHere, poseClip } from './k6clips'

export const EMOTES = [
  /* The six the blocky rig already has. Same names on purpose. */
  'wave', 'shrug', 'kobdance', 'dance1', 'dance2', 'dance3',
  /* And four more. */
  'point', 'clap', 'cheer', 'sleep',
] as const

export type Emote = (typeof EMOTES)[number]

export const isEmote = (name: string): name is Emote =>
  (EMOTES as readonly string[]).includes(name)

/**
 * How long a one-shot runs, and which ones carry on by themselves.
 *
 * A dance is a thing somebody turns on and leaves on; a wave is over when
 * the hand comes down. `sleep` loops because standing there asleep for two
 * seconds and snapping awake is not the joke.
 */
export const EMOTE_LOOPS: Record<Emote, boolean> = {
  wave: false, shrug: false, kobdance: true, dance1: true, dance2: true,
  dance3: true, point: false, clap: false, cheer: false, sleep: true,
}

export const EMOTE_SECONDS: Record<Emote, number> = {
  wave: 2.2, shrug: 1.5, kobdance: 3.2, dance1: 3.0, dance2: 3.0,
  /* Point is 3.4 now: it has a wind-up, a jab and a hold, and 1.8 cut
     it off in the middle of the jab. */
  dance3: 3.0, point: 3.4, clap: 2.0, cheer: 2.0, sleep: 4.0,
}

/**
 * The dances, as a group, because `/e dance` means "any of them".
 *
 * Staw: `/e dance` does a random dance. Kept here rather than in the chat
 * box, so the Launcher, the Workspace and the website all pick from the
 * same four. A fifth dance lands in this list and every `/e dance`
 * everywhere starts offering it with nothing else changed.
 */
export const DANCES: Emote[] = ['kobdance', 'dance1', 'dance2', 'dance3']

/**
 * A word somebody typed, turned into an emote.
 *
 * Groups come first so `dance` is the group rather than a near-miss on
 * `dance1`. A few spellings people actually type are allowed through;
 * anything else is null, and the caller says it does not know that one
 * rather than silently doing a wave.
 */
const GROUPS: Record<string, Emote[]> = {
  dance: DANCES,
  /* `/e random` is any of the ten. Cheap, and people will try it. */
  random: [...EMOTES],
}

const ALIASES: Record<string, Emote> = {
  hi: 'wave', hello: 'wave', hey: 'wave',
  clapping: 'clap', applaud: 'clap',
  sleeping: 'sleep', nap: 'sleep', zzz: 'sleep',
  dunno: 'shrug', idk: 'shrug',
  yay: 'cheer', woo: 'cheer', hooray: 'cheer',
  there: 'point', that: 'point',
  boogie: 'kobdance',
}

export function resolveEmote(word: string): Emote | null {
  const want = word.trim().toLowerCase()
  if (!want) return null
  const group = GROUPS[want]
  if (group && group.length) return group[Math.floor(Math.random() * group.length)]
  if (isEmote(want)) return want
  return ALIASES[want] ?? null
}

/** Everything `/e` accepts, for a help line or a wheel. */
export function emoteWords(): string[] {
  return [...Object.keys(GROUPS), ...EMOTES]
}

/** Set a joint outright. `swing` in `k6motion` only does the x of this. */
const put = (one: THREE.Object3D | undefined, x: number, y = 0, z = 0) => {
  if (one) one.rotation.set(x, y, z)
}

const ARMS: [PieceSlot, PieceSlot] = ['left_upper_arm', 'right_upper_arm']
const FORE: [PieceSlot, PieceSlot] = ['left_forearm', 'right_forearm']

/** 0 at the start, 1 once it is up to speed, and back down at the end. */
function ramp(t: number, length: number, loops: boolean) {
  const inBy = Math.min(1, t / 0.18)
  if (loops) return inBy
  const left = Math.max(0, length - t)
  return Math.min(inBy, Math.min(1, left / 0.22))
}

/**
 * A dance needs a phrase, not a wobble.
 *
 * Staw: "dance1 isnt an actual dance, dance 2 isnt an actual dance
 * either, dance3 either". Each of them was one sine wave on the arms.
 * One sine wave is a bob. What makes a move read as dancing is that
 * four beats are not the same beat: the legs take weight in turn, the
 * head marks time, and something changes on the half bar.
 *
 * So each dance below runs on a beat count rather than raw seconds.
 * `bar` goes 0..4 and comes back round, and a move can ask where in the
 * bar it is instead of only how fast it is wobbling.
 */
const BEATS = (t: number, bpm: number) => t * (bpm / 60)

/** A soft 0..1..0 hit, peaking at the beat. Smoother than |sin|. */
const hit = (beat: number) => {
  const into = beat - Math.floor(beat)
  return Math.sin(into * Math.PI) ** 1.6
}

/**
 * Pose a body into an emote.
 *
 * `t` is seconds since it started. Everything is multiplied by `by` so an
 * emote eases in and out instead of snapping, which matters most for the
 * one that lifts an arm over the head.
 */
/** How long a looping clip takes to fade in, and to fade back out. */
export const CLIP_FADE_IN = 0.18
export const CLIP_FADE_OUT = 0.22

/**
 * Pose the body for an emote.
 *
 * `out` is how far through fading back out this is, 0 to 1, for a loop
 * somebody has just stopped. Only the clips honour it; the procedural
 * fallbacks end by snapping, which is what they did before.
 */
export function poseEmote(
  book: BundleBook, body: Body, emote: Emote, t: number, out = 0,
  loop?: boolean,
) {
  restPose(book, body)

  /*
   * Real clips when they have arrived, the arithmetic below when they
   * have not. The fallback is not dead code: the book is 440KB fetched
   * at start-up, so the first frames of an emote can land before it
   * does, and a missing file has to stay a working site.
   */
  const clips = clipsHere()
  const clip = clips?.clips[emote]
  if (clip) {
    /*
     * Three things the studio asked for, and all three are wrong by
     * default.
     *
     * A looping clip starts mid-dance, so dropping into it on frame one
     * is a jump. `weight` blends from whatever the body is already in,
     * which is the restPose above, so the fade needs no second pose.
     * One-shots already carry their own blend at both ends and must NOT
     * be faded again or the start of the wave disappears.
     */
    /* What the caller asked for, falling back to what the clip was
       made to do. `emote(name, { loop: true })` on a one-shot has to
       actually loop it. */
    const looping = loop ?? clip.loop
    const fadeIn = looping ? Math.min(1, t / CLIP_FADE_IN) : 1
    const weight = Math.max(0, fadeIn * (1 - out))
    poseClip(body, clip, t, weight, looping)
    /*
     * And no plantFeet. The feet are already on the floor, and planting
     * them cancels the jumps in cheer, kobdance, dance1 and dance3.
     * That is why this returns here rather than falling through to the
     * one at the foot of this function.
     */
    return
  }

  const P = body.piece
  const by = ramp(t, EMOTE_SECONDS[emote], EMOTE_LOOPS[emote])
  /* Both elbows together, which most of these want. */
  const elbows = (angle: number) => {
    for (const slot of FORE) bend(book, body, slot, REST.elbow + angle * by)
  }
  /* A gentle knee bend, so a bounce is not done on locked legs. */
  const knees = (angle: number) => {
    bend(book, body, 'left_shin', REST.knee + angle * by)
    bend(book, body, 'right_shin', REST.knee + angle * by)
  }

  switch (emote) {
    case 'wave': {
      /* Right arm up and out, hand swinging. Negative z: the right is -X. */
      put(P.right_upper_arm, 0, 0, -(2.35 * by))
      bend(book, body, 'right_forearm', REST.elbow + (0.45 + 0.3 * Math.sin(t * 9)) * by)
      put(P.left_upper_arm, REST.shoulder, 0, 0.1 * by)
      break
    }
    case 'shrug': {
      /* Arms out and palms up, and the whole body lifts a little with it. */
      put(P.left_upper_arm, 0, 0, 0.55 * by)
      put(P.right_upper_arm, 0, 0, -(0.55 * by))
      elbows(1.35)
      body.frame.position.y += 0.08 * by
      put(P.head, -0.06 * by, 0, 0)
      break
    }
    case 'point': {
      /*
       * Wind up, jab, hold. Staw: "for the point you could animate it
       * further". It was one static arm straight out, held for 1.8s.
       *
       * The three parts are a coil back (the arm drops behind, the body
       * turns away from where it is about to point), a throw that
       * overshoots and settles, and then a hold with one small second
       * jab, which is what a person actually does when the other one
       * has not looked yet.
       */
      const coil = Math.min(1, t / 0.3)
      const throwBy = Math.min(1, Math.max(0, (t - 0.3) / 0.28))
      /* Overshoot: past 1 and back, so the arm snaps rather than slides. */
      const snap = throwBy < 1
        ? Math.sin(throwBy * Math.PI * 0.5) * 1.12
        : 1 + 0.12 * Math.exp(-(t - 0.58) * 9) * Math.cos((t - 0.58) * 22)
      /* And one more little jab once it is out there. */
      const again = t > 1.5 ? 0.14 * Math.exp(-(t - 1.5) * 4) * Math.sin((t - 1.5) * 13) : 0
      const out = (snap + again) * by

      /* Back and down first, then straight out in front. Forwards is -x. */
      const back = (1 - throwBy) * coil
      put(P.right_upper_arm, (0.42 * back - 1.62 * out), 0,
        -(0.1 + 0.26 * back) * by)
      bend(book, body, 'right_forearm',
        REST.elbow + (1.15 * back) * by - REST.elbow * out * 0.9)

      /* The other arm counterbalances instead of hanging there. */
      put(P.left_upper_arm, REST.shoulder + 0.3 * out, 0, 0.16 * out)

      /* The body coils away and then turns into it, head leading. */
      body.frame.rotation.y = (0.16 * back - 0.2 * out)
      body.frame.rotation.z = -(0.04 * out)
      put(P.head, -(0.1 * out), -(0.3 * out), 0)
      knees(0.1 + 0.12 * back)
      break
    }
    case 'clap': {
      const close = 0.5 + 0.42 * Math.sin(t * 11)
      put(P.left_upper_arm, -(0.95 * by), 0, -(close * by))
      put(P.right_upper_arm, -(0.95 * by), 0, close * by)
      elbows(1.15)
      break
    }
    case 'cheer': {
      /*
       * A V, not two arms straight up. Dead vertical put both arms
       * behind the head from the front and the whole pose disappeared:
       * it rendered as a figure standing still with a lumpy head.
       */
      put(P.left_upper_arm, -(0.15 * by), 0, 2.45 * by)
      put(P.right_upper_arm, -(0.15 * by), 0, -(2.45 * by))
      elbows(0.15)
      body.frame.position.y += Math.abs(Math.sin(t * 5)) * 0.5 * by
      put(P.head, -(0.12 * by), 0, 0)
      break
    }
    case 'sleep': {
      /* Head lolled over, breathing slowly, knees soft. */
      const breath = Math.sin(t * 1.5)
      put(P.head, 0.2 * by, 0, 0.42 * by)
      put(P.left_upper_arm, REST.shoulder, 0, 0.07 * by)
      put(P.right_upper_arm, REST.shoulder, 0, -(0.07 * by))
      body.frame.position.y += breath * 0.035 * by
      body.frame.rotation.x = 0.07 * by
      knees(0.18)
      break
    }
    case 'kobdance': {
      /* The house one: turning on the spot, arms up one after the other. */
      const p = t * 3.4
      body.frame.rotation.y = Math.sin(p * 0.5) * 0.5 * by
      put(P.left_upper_arm, 0, 0, (1.9 + Math.sin(p) * 0.85) * by)
      put(P.right_upper_arm, 0, 0, -((1.9 - Math.sin(p) * 0.85) * by))
      elbows(0.7)
      knees(0.3 + Math.abs(Math.sin(p)) * 0.3)
      body.frame.position.y += Math.abs(Math.sin(p)) * 0.22 * by
      break
    }
    case 'dance1': {
      /*
       * A two-step. Weight on the left for two beats, the right for
       * two, arms punching up on every beat and the head marking it.
       * The legs are what makes it a dance: before, both knees bent
       * together and the thing just went up and down on the spot.
       */
      const beat = BEATS(t, 124)
      const bar = beat % 4
      /* -1 on the left half of the bar, +1 on the right, eased. */
      const side = Math.tanh(Math.sin((bar / 4) * Math.PI * 2) * 2.2)
      const punch = hit(beat)

      /* The free leg lifts; the one carrying the weight stays straight. */
      const lift = Math.max(0, side)
      const lifted = Math.max(0, -side)
      put(P.left_thigh, -(0.55 * lift * by), 0, 0.1 * lift * by)
      put(P.right_thigh, -(0.55 * lifted * by), 0, -(0.1 * lifted * by))
      bend(book, body, 'left_shin', REST.knee + (0.1 + 0.95 * lift) * by)
      bend(book, body, 'right_shin', REST.knee + (0.1 + 0.95 * lifted) * by)

      /* Both fists up on the beat, and a little apart so they read as two. */
      put(P.left_upper_arm, -(0.2 * by), 0, (1.05 + punch * 1.45) * by)
      put(P.right_upper_arm, -(0.2 * by), 0, -((1.05 + punch * 1.45) * by))
      elbows(1.25 - punch * 0.85)

      body.frame.rotation.y = side * 0.22 * by
      body.frame.rotation.z = -(side * 0.07 * by)
      put(P.head, -(punch * 0.17 * by), side * 0.3 * by, 0)
      body.frame.position.y += punch * 0.17 * by
      break
    }
    case 'dance2': {
      /*
       * A step-touch that travels. Two beats to the left, two back,
       * with the arms sweeping across the body the other way, which is
       * the bit that makes a sway look danced rather than dizzy.
       */
      const beat = BEATS(t, 112)
      const bar = beat % 4
      const sway = Math.sin((bar / 4) * Math.PI * 2)
      const step = Math.tanh(sway * 1.8)
      const bounce = hit(beat * 2)

      /* The trailing leg comes to meet the leading one on the off beat. */
      const reach = Math.max(0, step), trail = Math.max(0, -step)
      /* 0.42 here read as the splits. A step-touch moves the weight,
         it does not open the legs: the stepping leg goes out a little
         and takes a knee bend, the other stays under the body. */
      put(P.left_thigh, -(0.14 * by), 0, (0.2 * reach + 0.05) * by)
      put(P.right_thigh, -(0.14 * by), 0, -((0.2 * trail + 0.05) * by))
      bend(book, body, 'left_shin',
        REST.knee + (0.24 + bounce * 0.26 + trail * 0.3) * by)
      bend(book, body, 'right_shin',
        REST.knee + (0.24 + bounce * 0.26 + reach * 0.3) * by)

      /* Arms sweep opposite the step, one high and one low, swapping. */
      /* Chest height, not over the head: 1.45 plus 0.95 is nearly
         straight up, and both arms ended up round the ears. */
      put(P.left_upper_arm, -(0.38 * by), 0, (1.0 - step * 0.62) * by)
      put(P.right_upper_arm, -(0.38 * by), 0, -((1.0 + step * 0.62) * by))
      bend(book, body, 'left_forearm', REST.elbow + (0.85 - step * 0.5) * by)
      bend(book, body, 'right_forearm', REST.elbow + (0.85 + step * 0.5) * by)

      /* The shoulders turn against the hips. */
      body.frame.rotation.y = -(step * 0.34 * by)
      body.frame.rotation.z = step * 0.13 * by
      put(P.head, 0, step * 0.38 * by, -(step * 0.1 * by))
      body.frame.position.y += bounce * 0.1 * by
      break
    }
    case 'dance3': {
      /*
       * The disco one. An arm goes up across the body and down to the
       * opposite hip, then the other arm does it, two beats each, knees
       * bouncing on every beat and the head following the hand.
       *
       * It used to be one arm up and one on the hip with a hip wiggle,
       * which is a pose and not a move: nothing ever changed hands.
       */
      const beat = BEATS(t, 118)
      const bar = beat % 8
      /* +1 for two bars of right-arm-up, -1 for two of left. */
      const which = Math.tanh(Math.sin((bar / 8) * Math.PI * 2) * 2.4)
      const bounce = hit(beat)
      const up = Math.max(0, which), other = Math.max(0, -which)

      /* The pointing arm goes high and across; the other folds low. */
      put(P.right_upper_arm, -(0.5 * up * by), 0,
        -((0.55 + up * 1.85) * by))
      put(P.left_upper_arm, -(0.5 * other * by), 0,
        (0.55 + other * 1.85) * by)
      bend(book, body, 'right_forearm', REST.elbow + (1.5 - up * 1.35) * by)
      bend(book, body, 'left_forearm', REST.elbow + (1.5 - other * 1.35) * by)

      /* Hips go the other way from the arm, knees on the beat. */
      const hip = -which
      put(P.left_thigh, 0, 0, (0.08 + 0.2 * Math.max(0, hip)) * by)
      put(P.right_thigh, 0, 0, -((0.08 + 0.2 * Math.max(0, -hip)) * by))
      bend(book, body, 'left_shin', REST.knee + (0.22 + bounce * 0.42) * by)
      bend(book, body, 'right_shin', REST.knee + (0.22 + bounce * 0.42) * by)

      body.frame.rotation.y = which * 0.3 * by
      body.frame.rotation.z = hip * 0.12 * by
      /* The head looks where the hand went. */
      put(P.head, -(0.12 * by), which * 0.42 * by, 0)
      body.frame.position.y += bounce * 0.12 * by
      break
    }
  }

  void ARMS
  /* Every one of these happens standing up, so the feet belong on the
     floor whatever the pose did to the legs. */
  plantFeet(body)
}
