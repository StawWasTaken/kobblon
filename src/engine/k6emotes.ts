/**
 * The twelve emotes, as poses rather than clips.
 *
 * The blocky rig reads its emotes off the animation file, because somebody
 * drew them. This rig has no clips at all, so each one is written here and
 * driven by the second hand instead.
 *
 * The six the blocky rig already offers come first and keep their names, so
 * `/emote` lists the same words whichever body somebody is in. The other
 * six are new.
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

export const EMOTES = [
  /* The six the blocky rig already has. Same names on purpose. */
  'wave', 'shrug', 'kobdance', 'dance1', 'dance2', 'dance3',
  /* And six more. */
  'point', 'clap', 'cheer', 'laugh', 'facepalm', 'sleep',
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
  dance3: true, point: false, clap: false, cheer: false, laugh: false,
  facepalm: false, sleep: true,
}

export const EMOTE_SECONDS: Record<Emote, number> = {
  wave: 2.2, shrug: 1.5, kobdance: 3.2, dance1: 3.0, dance2: 3.0,
  dance3: 3.0, point: 1.8, clap: 2.0, cheer: 2.0, laugh: 2.2,
  facepalm: 2.2, sleep: 4.0,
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
  /* `/e random` is any of the twelve. Cheap, and people will try it. */
  random: [...EMOTES],
}

const ALIASES: Record<string, Emote> = {
  hi: 'wave', hello: 'wave', hey: 'wave',
  lol: 'laugh', haha: 'laugh',
  clapping: 'clap', applaud: 'clap',
  sleeping: 'sleep', nap: 'sleep', zzz: 'sleep',
  facepalm2: 'facepalm', doh: 'facepalm',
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
 * Pose a body into an emote.
 *
 * `t` is seconds since it started. Everything is multiplied by `by` so an
 * emote eases in and out instead of snapping, which matters most for the
 * one that lifts an arm over the head.
 */
export function poseEmote(book: BundleBook, body: Body, emote: Emote, t: number) {
  restPose(book, body)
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
      /* Straight out in front, arm locked. Forwards is a negative x. */
      put(P.right_upper_arm, -(1.5 * by), 0, -(0.12 * by))
      bend(book, body, 'right_forearm', REST.elbow * (1 - by))
      body.frame.rotation.y = -(0.12 * by)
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
    case 'laugh': {
      /* Thrown back, hands to the belly, shaking. */
      const shake = Math.sin(t * 13) * 0.05
      body.frame.rotation.x = (0.26 + shake) * by
      put(P.head, (0.3 + shake) * by, 0, 0)
      put(P.left_upper_arm, -(0.55 * by), 0, -(0.3 * by))
      put(P.right_upper_arm, -(0.55 * by), 0, 0.3 * by)
      elbows(1.5)
      knees(0.25)
      break
    }
    case 'facepalm': {
      /* Hand to the face, head down into it. */
      put(P.right_upper_arm, -(1.1 * by), 0, -(0.35 * by))
      bend(book, body, 'right_forearm', REST.elbow + 2.0 * by)
      put(P.head, 0.36 * by, 0, 0)
      body.frame.rotation.x = 0.1 * by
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
      /* Both arms pumping, straight up and down together. */
      const p = t * 4.2
      const up = (Math.sin(p) + 1) / 2
      put(P.left_upper_arm, 0, 0, (0.8 + up * 2.0) * by)
      put(P.right_upper_arm, 0, 0, -((0.8 + up * 2.0) * by))
      elbows(0.5)
      knees(0.2 + up * 0.35)
      body.frame.position.y += up * 0.3 * by
      break
    }
    case 'dance2': {
      /* Arms out flat, swaying the whole body side to side. */
      const p = t * 3.0
      const lean = Math.sin(p)
      put(P.left_upper_arm, 0, 0, (1.5 + lean * 0.4) * by)
      put(P.right_upper_arm, 0, 0, -((1.5 - lean * 0.4) * by))
      elbows(0.35)
      body.frame.rotation.z = lean * 0.16 * by
      body.frame.rotation.y = lean * 0.3 * by
      knees(0.22)
      break
    }
    case 'dance3': {
      /* One arm up, one on the hip, hips going. */
      const p = t * 3.6
      put(P.left_upper_arm, -(0.2 * by), 0, (2.3 + Math.sin(p) * 0.35) * by)
      /* The hand actually on the hip: the upper arm out far enough to
         clear the body, and the elbow folded right in. At 0.75 and 1.7
         it read as a second raised arm. */
      put(P.right_upper_arm, 0, 0, -(1.15 * by))
      bend(book, body, 'left_forearm', REST.elbow + 0.2 * by)
      bend(book, body, 'right_forearm', REST.elbow + 2.25 * by)
      body.frame.rotation.y = Math.sin(p) * 0.28 * by
      body.frame.rotation.z = Math.sin(p) * 0.1 * by
      knees(0.2 + Math.abs(Math.sin(p)) * 0.28)
      break
    }
  }

  void ARMS
  /* Every one of these happens standing up, so the feet belong on the
     floor whatever the pose did to the legs. */
  plantFeet(body)
}
