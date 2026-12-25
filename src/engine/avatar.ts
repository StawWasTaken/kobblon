/**
 * Which rig the engine builds, and the surface both of them answer to.
 *
 * Emotes are done on both now: the blocky rig reads its six off the clips
 * in its avatar file, and the new rig has twelve written as poses in
 * `k6emotes`, six of them under the blocky rig's own names so `/emote`
 * lists the same words either way.
 *
 * Two bodies exist now. `K6` is the blocky one: a skinned GLB with bones
 * and seven drawn clips. `K6Body` is the new one: ten limb models bent
 * every frame by `k6motion`. Everything that holds an avatar - the engine,
 * the crowd, the avatar page, the thumbnail maker - should not have to
 * know which it is holding, so this is the shape they share.
 *
 * **The new rig is off by default and stays off until it is finished.**
 * What is missing is listed at the bottom. A switch that quietly became
 * the default before those are done would ship a body with no emotes and
 * guessed accessory sockets, and nobody would have decided to do that.
 */

import type * as THREE from 'three'
import { K6, loadK6Source, type K6Look, type K6Motion, type K6Point } from './k6'
import { K6Body, makeK6Body } from './k6body'
import type { Clothing } from './clothes'
import type { WornShapes } from './bodyshapes'

/** What anything holding an avatar is allowed to call. */
export type Avatar = {
  readonly object: THREE.Group
  /** The body's own part names, for a debug readout. Not the worn things. */
  readonly limbs: string[]
  wear(point: K6Point, thing: THREE.Object3D): void
  wearAlso(point: K6Point, thing: THREE.Object3D): void
  takeOff(point: K6Point): THREE.Object3D[]
  takeOffOne(thing: THREE.Object3D): boolean
  wearing(): ReadonlyMap<K6Point, readonly THREE.Object3D[]>
  setFace(picture: THREE.Texture | null): void
  paint(look: K6Look): void
  dress(kind: Clothing, picture: THREE.Texture | null): void
  stick(picture: THREE.Texture | null): void
  setShapes(shapes: WornShapes): void
  play(motion: K6Motion, fade?: number): void
  settle(state: { speed: number; grounded: boolean; rising: boolean; emote: boolean }, dt: number): void
  hold(on: boolean): void
  sit(on: boolean): void
  readonly held: boolean
  readonly emotes: string[]
  emote(name: string, options?: { loop?: boolean }): boolean
  stopEmote(): void
  readonly emoted: string | null
  update(dt: number): void
  fade(amount: number): void
  dispose(): void
}

export type Rig = 'blocky' | 'k6'

/**
 * Which rig to build.
 *
 * Asked at the moment of use and never read into a constant, because the
 * thing that decides it - the query string, or a later call to `useRig` -
 * can change after this module loads. That is the trap this project keeps
 * falling into, and a rig chosen at import would be a textbook one.
 */
let chosen: Rig | null = null

export function useRig(rig: Rig | null) { chosen = rig }

export function rigChoice(): Rig {
  if (chosen) return chosen
  if (typeof location !== 'undefined') {
    const asked = new URLSearchParams(location.search).get('rig')
    if (asked === 'k6' || asked === 'blocky') return asked
  }
  return 'blocky'
}

/** Build whichever rig is wanted, ready to add to a scene. */
export async function makeAvatar(
  avatarUrl = '/k6/k6.glb',
  { rig = rigChoice() as Rig } = {},
): Promise<Avatar> {
  if (rig === 'k6') return await makeK6Body()
  return new K6(await loadK6Source(avatarUrl))
}

export { K6, K6Body }

/*
 * Still missing on the new rig, and the reason it is not the default:
 *
 *   - **Guessed accessory sockets.** They are measured off each limb's own
 *     box, not against the new head. A hat will sit on top of the head and
 *     will not sit *right*.
 *   - **No body-part shapes.** `setShape`/`setShapes` on the blocky rig
 *     swap a part's geometry. Here that is the bundle system instead, and
 *     the migration that widens the slot checks has not been written.
 */
