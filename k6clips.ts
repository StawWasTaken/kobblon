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

/** Pose the body `t` seconds into a clip. `weight` below 1 blends from the pose it is already in. */
export function poseClip(body: Body, clip: Clip, t: number, weight = 1) {
  const at = clip.loop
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
