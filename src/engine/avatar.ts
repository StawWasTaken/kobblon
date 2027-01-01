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
 * **The new rig is the default now.** Staw: "put the new avatar rig onto
 * the website". `?rig=blocky` goes back to the old one, which is kept
 * working rather than deleted: it is the fallback if something about the
 * new body turns out wrong in front of real people.
 *
 * What is still not right about it is at the bottom, and one of those is
 * visible to anybody who had chosen a body shape. That was said before
 * the switch was flipped, not after.
 */

import type * as THREE from 'three'
import { K6, loadK6Source, type K6Look, type K6Motion, type K6Point } from './k6'
import { K6Body, makeK6Body } from './k6body'
import type { Clothing } from './clothes'
import type { WornShapes } from './bodyshapes'
import type { EquipSlot } from './k6rig'

/** What anything holding an avatar is allowed to call. */
export type Avatar = {
  readonly object: THREE.Group
  /** The body's own part names, for a debug readout. Not the worn things. */
  readonly limbs: string[]
  /** The meshes the body itself is made of, and nothing worn. */
  bodyMeshes(): THREE.Mesh[]
  /** One named joint, or null where this rig has no such thing. */
  joint(which: JointName): THREE.Object3D | null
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
  /*
   * Whether the standing clip plays. Optional, because the blocky rig
   * has no clips to play and nothing should have to know which rig it
   * is holding to ask.
   */
  setIdle?(on: boolean): void
  readonly emoted: string | null
  update(dt: number): void
  fade(amount: number): void
  dispose(): void
}

export type Rig = 'blocky' | 'k6'

/**
 * The joints both rigs can name.
 *
 * The two bodies are built differently - one is bones in a skinned mesh,
 * the other is ten loose limbs - so anything that wants to read or nudge
 * a shoulder had to know which it was holding. The engine checks did,
 * by bone name, and broke the day the default changed. This is the
 * vocabulary instead.
 *
 * Elbows and knees are null on the blocky rig, which has neither: it is
 * six parts and no forearm. A caller gets null and knows, rather than
 * getting a bone that happens to be near.
 */
export type JointName =
  | 'head' | 'leftShoulder' | 'rightShoulder'
  | 'leftElbow' | 'rightElbow'
  | 'leftHip' | 'rightHip' | 'leftKnee' | 'rightKnee'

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
  return 'k6'
}

/** Build whichever rig is wanted, ready to add to a scene. */
export async function makeAvatar(
  avatarUrl = '/k6/k6.glb',
  {
    rig = rigChoice() as Rig,
    /*
     * Which bundle fills each limb, as the server answered it. The
     * blocky rig has no bundles and ignores this, which is why it is
     * one option here rather than two code paths at every call site.
     *
     * Passed straight through without being checked. The rig's own
     * `resolve` already drops a bundle it does not know or that is not
     * released and puts Kobbert there, and `body_of` has refused it
     * server-side before that. Two places that both fall back the same
     * way is the belt and the braces; a third opinion here would be the
     * one that disagrees.
     */
    bundles = null,
  }: { rig?: Rig; bundles?: Partial<Record<EquipSlot, string>> | null } = {},
): Promise<Avatar> {
  if (rig === 'k6') return await makeK6Body(bundles ?? {})
  return new K6(await loadK6Source(avatarUrl))
}

export { K6, K6Body }

/*
 * Still not right on the new rig, now that it IS the default:
 *
 *   - **Body-part shapes do nothing.** On the blocky rig `setShapes`
 *     swaps a part's geometry, which is how somebody wears the girl
 *     torso. Here a shape IS the bundle system: the girl torso is
 *     Kobella's torso, chosen when the body is built, and the migration
 *     that records which bundle somebody wears is not written. So a
 *     person who had chosen a shape sees the default body instead.
 *     `K6Body.shapesNotShowing` reports what was asked for and ignored,
 *     so a page can say so rather than leave them guessing. **This is
 *     the one to fix next.**
 *   - **Accessory sockets are measured, not authored.** They are measured off each limb's own
 *     Each socket is placed off its own limb's real box and each worn
 *     thing is sized off that limb too, which is right for every socket
 *     the blocky rig had and is still not the same as a modeller saying
 *     where a hat goes on this particular head.
 */
