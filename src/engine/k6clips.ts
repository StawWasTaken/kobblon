/*
 * Plays the baked emote clips on the ten-piece K6 body.
 *
 * Data: kobblon_clips.json. 30 samples a second.
 *   clip.joints[slot][i] = that piece's LOCAL quaternion [x, y, z, w]
 *   clip.root[i]         = offset of body.frame from standing, model units
 * The torso quaternion turns the whole body, so it goes on body.frame.
 *
 * Do NOT call plantFeet after this: the feet are already on the floor, and
 * planting would cancel the jumps in cheer, kobdance, dance1 and dance3.
 */
import * as THREE from 'three'
import type { Body, PieceSlot } from './k6rig'

type Quat = [number, number, number, number]
export type Clip = {
  seconds: number
  loop: boolean
  bpm: number | null
  frames: number
  root: [number, number, number][]
  joints: Record<PieceSlot, Quat[]>
}
export type ClipBook = { version: number; fps: number; clips: Record<string, Clip> }

const a = new THREE.Quaternion()
const b = new THREE.Quaternion()

/**
 * Pose the body `t` seconds into a clip.
 *
 * `weight` below 1 blends from the pose it is already in.
 *
 * `loop` is the caller's choice and overrides the clip's own flag,
 * because they are two different questions. The flag in the data says
 * what the animation was made to do; the argument says what this
 * player was asked for, and `emote(name, { loop: true })` is a real
 * thing callers do to a one-shot. Reading the flag instead meant such
 * a clip stopped on its final frame and stayed there, which looks
 * exactly like a loop that has frozen.
 */
export function poseClip(
  body: Body, clip: Clip, t: number, weight = 1, loop = clip.loop,
) {
  const at = loop
    ? ((t % clip.seconds) + clip.seconds) % clip.seconds
    : Math.min(Math.max(t, 0), clip.seconds)
  const x = (at / clip.seconds) * clip.frames
  const i = Math.min(Math.floor(x), clip.frames - 1)
  const u = x - i

  for (const slot in clip.joints) {
    const track = clip.joints[slot as PieceSlot]
    const one = slot === 'torso' ? body.frame : body.piece[slot as PieceSlot]
    if (!one) continue
    a.fromArray(track[i]).slerp(b.fromArray(track[i + 1]), u)
    one.quaternion.slerp(a, weight)
  }

  const p = clip.root[i]
  const q = clip.root[i + 1]
  const stand = body.frame.userData.stand as number
  const mix = (k: number) => p[k] + (q[k] - p[k]) * u
  const f = body.frame.position
  f.x += (mix(0) - f.x) * weight
  f.y += (stand + mix(1) - f.y) * weight
  f.z += (mix(2) - f.z) * weight
}

/*
 * The book, fetched once.
 *
 * Same shape as `loadK6Source`: a cached promise rather than a value, so
 * that asking twice does not fetch twice and asking before it has
 * arrived does not fetch a second copy. The file is 440KB, which is a
 * reason not to import it into the bundle and a reason not to fetch it
 * twice.
 */
let book: Promise<ClipBook> | null = null

export function loadClips(url = '/k6/clips.json'): Promise<ClipBook> {
  if (!book) {
    book = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`clips: ${r.status}`)
      return r.json() as Promise<ClipBook>
    })
  }
  return book
}

/*
 * What has actually arrived, for the per-frame path.
 *
 * `poseEmote` runs every frame and cannot await, so it reads this. Null
 * until the fetch lands, which is why the procedural emotes stay: they
 * are what plays for the first moment, and what plays for ever if the
 * file is missing.
 */
let here: ClipBook | null = null

export const clipsHere = (): ClipBook | null => here

/** Asked for at start-up. Never throws: no clips is a working state. */
export async function warmClips(url?: string): Promise<boolean> {
  try {
    here = await loadClips(url)
    return true
  } catch {
    return false
  }
}

export function forgetClips() { book = null; here = null }
