/**
 * A picture of **your own** avatar doing an emote, for the emote wheel.
 *
 * Staw, looking at the wheel: "instead of numbers there's the preview of
 * my avatar as an image doing the animation". So a slot is not a 1 and
 * not a stock figure, it is the person who is about to press it.
 *
 * The wheel itself belongs to the applications. This is the part that has
 * to live here, because the rig, the poses and the dressing are here and
 * a second copy over there would drift from this one the first time a
 * pose changed.
 */

import * as THREE from 'three'
import { makeAvatar, type Rig } from '@/engine/avatar'
import { dressFrom } from '@/engine/dress'
import { EMOTE_SECONDS, isEmote } from '@/engine/k6emotes'
import type { WornLook } from '@/engine/dress'

/** Small, because a wheel slot is small and twelve of them get fetched. */
const SIDE = 192

/**
 * How far into the pose the picture is taken.
 *
 * Past the ease-in and before the ease-out, so the slot shows the pose
 * itself rather than the body on its way into it. A one-shot shorter than
 * this would otherwise be photographed mid-fade and look like a shrug
 * that never happened.
 */
const INTO = (emote: string) =>
  Math.min(1.0, (isEmote(emote) ? EMOTE_SECONDS[emote] : 1.6) * 0.55)

export type EmoteCardOptions = {
  avatarUrl?: string
  side?: number
  rig?: Rig
  /*
   * Told why, when nothing came back.
   *
   * This returns null on any trouble, which is right for a wheel: one
   * slot that will not draw should not take the other eleven down. It is
   * also how a wrong `look` cost an hour, because every slot came back
   * empty and the reason was inside a catch nobody could see. A caller
   * that is debugging passes this; the wheel does not.
   */
  onTrouble?: (why: unknown) => void
}

/**
 * Draw one.
 *
 * Transparent, like every other card here, so one picture works on the
 * dark wheel and on a light settings page.
 *
 * Everything it builds, it frees. A renderer left alive holds a WebGL
 * context, a browser gives out a handful, and twelve of these in a row is
 * exactly how a page quietly stops drawing.
 */
export async function drawEmoteCard(
  look: WornLook,
  emote: string,
  { avatarUrl = '/k6/k6.glb', side = SIDE, rig, onTrouble }: EmoteCardOptions = {},
): Promise<Blob | null> {
  let renderer: THREE.WebGLRenderer | null = null
  let body: Awaited<ReturnType<typeof makeAvatar>> | null = null
  let undress: (() => void) | null = null

  try {
    body = await makeAvatar(avatarUrl, { ...(rig ? { rig } : {}), bundles: look.bundles ?? null })
    undress = await dressFrom(body, look, () => true)

    /*
     * Resolved by the body, not here, so `/e dance` gives a picture of
     * the dance it actually picked. A body that does not have the emote
     * says so and the caller keeps whatever it had, rather than being
     * handed a picture of somebody standing still.
     */
    /*
     * The frame is measured NOW, standing, before the pose.
     *
     * Measuring the posed body instead gives every slot its own scale:
     * arms-out `dance2` fills its circle sideways and comes out small,
     * `point` comes out large, and twelve of them side by side in a
     * wheel look like twelve different avatars. So one frame, taken off
     * the body at rest and opened up enough to hold the furthest an
     * emote reaches, and every slot is the same person the same size.
     */
    body.object.updateWorldMatrix(true, true)
    const rest = new THREE.Box3().setFromObject(body.object)
    if (rest.isEmpty()) {
      onTrouble?.(new Error('That avatar drew nothing at all.'))
      return null
    }
    const middle = rest.getCenter(new THREE.Vector3())
    const standing = rest.getSize(new THREE.Vector3())

    if (!body.emote(emote, { loop: true })) {
      onTrouble?.(new Error(`This body has no emote called "${emote}".`))
      return null
    }

    /*
     * Only `update`, never `settle`. `settle` is the motion machine, and
     * it is the thing that ends an emote when it runs out - called here
     * it would cancel the pose we are trying to photograph.
     */
    const step = 1 / 60
    for (let t = 0; t < INTO(emote); t += step) body.update(step)

    const scene = new THREE.Scene()
    scene.add(body.object)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8d95a6, 2.0))
    const sun = new THREE.DirectionalLight(0xffffff, 2.4)
    sun.position.set(4, 10, 8)
    scene.add(sun)

    const canvas = document.createElement('canvas')
    canvas.width = side
    canvas.height = side
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(side, side, false)

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200)
    /*
     * Square on, unlike a portrait.
     *
     * A portrait turns the body about eighteen degrees so it reads as a
     * person standing rather than a passport photograph. These are the
     * other case: the slot has to say which pose it is at the size of a
     * thumbnail, and a pose turned away is a pose you cannot tell from
     * its neighbour. A point aimed at the camera is a point.
     *
     * The box is measured AFTER the pose, so an emote with both arms over
     * the head is framed with its arms in rather than cropped.
     */
    const half = Math.tan((camera.fov * Math.PI) / 360)
    /*
     * Room for the furthest any of these reach, measured off the
     * standing body rather than guessed at in world units, so a taller
     * bundle or a different rig moves the frame with it.
     *
     * Re-measured against the studio's clips, every emote walked its
     * whole length and sampled 30 times a second:
     *
     *   widest   cheer  x1.570   (kobdance 1.562, sleep 1.560)
     *   tallest  sleep  x1.051   (cheer 1.050, shrug 1.051)
     *
     * So both numbers below still clear everything and nothing crops.
     * They are left alone deliberately rather than tightened onto the
     * measurements: a card is drawn for whichever bundle somebody is
     * wearing, these were taken on one, and the reach above the head is
     * the bare body with no hat on it.
     *
     * The studio's own figures named sleep widest and cheer tallest,
     * the other way round from this. Both are right: the two are within
     * one per cent of each other on either axis, and they measured the
     * bare body from its centre while this measures the whole box. It
     * is a tie, not a disagreement, and nothing rests on which wins.
     */
    const tall = standing.y * 1.42
    const wide = Math.max(standing.x, standing.z) * 1.75
    const away = Math.max((tall / 2) / half, (wide / 2) / half) * 1.18
    camera.position.set(middle.x, middle.y, middle.z + away)
    camera.lookAt(middle)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)

    return await new Promise<Blob | null>((done) => {
      canvas.toBlob(done, 'image/webp', 0.9)
    })
  } catch (why) {
    onTrouble?.(why)
    return null
  } finally {
    undress?.()
    body?.dispose()
    /*
       * Given back, not merely disposed.
       *
       * Round 125 from the applications, and it is the sharpest bug
       * report this project has had: `dispose` frees what was drawn and
       * not the canvas. Chromium keeps sixteen contexts and takes the
       * OLDEST for a seventeenth, and the oldest is the World somebody
       * is playing. It went black, for good, when a friends list drew
       * its faces.
       */
    renderer?.forceContextLoss()
    renderer?.dispose()
  }
}

/**
 * Every picture a wheel needs, with one renderer and one body.
 *
 * `drawEmoteCard` makes a `WebGLRenderer`, loads a body and builds a
 * scene for each picture. The apps measured that at about 250 ms each
 * on Staw's computer, so the first emote wheel of the day was ten
 * freezes in a row, and asked for this: "one function that takes a
 * look and a list of emotes, and draws them all with one renderer and
 * one body. Most of the 250 ms is starting up."
 *
 * Right. The body is loaded and dressed once, the renderer and the
 * scene are built once, and the loop only poses and draws.
 *
 * The standing box is measured once as well, before any pose, which
 * the single version also does. It has to be the standing body: the
 * frame is worked out from how far an emote reaches relative to the
 * body at rest, so measuring a posed one gives every slot its own
 * scale and the wheel stops looking like a set.
 *
 * Returns a Map so a single emote failing is a null in it rather than
 * the whole batch throwing. The renderer is given back at the end,
 * `forceContextLoss` before `dispose`, for the reason Round 125
 * found: disposing frees what was drawn and not the canvas, and
 * Chromium takes the oldest of its sixteen contexts for a
 * seventeenth, which is the World somebody is playing.
 */
export async function drawEmoteCards(
  look: WornLook,
  emotes: string[],
  { avatarUrl = '/k6/k6.glb', side = SIDE, rig, onTrouble }: EmoteCardOptions = {},
): Promise<Map<string, Blob | null>> {
  const out = new Map<string, Blob | null>()
  if (emotes.length === 0) return out

  let renderer: THREE.WebGLRenderer | null = null
  let body: Awaited<ReturnType<typeof makeAvatar>> | null = null
  let undress: (() => void) | null = null

  try {
    body = await makeAvatar(avatarUrl, { ...(rig ? { rig } : {}), bundles: look.bundles ?? null })
    undress = await dressFrom(body, look, () => true)

    const rest = new THREE.Box3().setFromObject(body.object)
    const middle = rest.getCenter(new THREE.Vector3())
    const standing = rest.getSize(new THREE.Vector3())

    const scene = new THREE.Scene()
    scene.add(body.object)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8d95a6, 2.0))
    const sun = new THREE.DirectionalLight(0xffffff, 2.4)
    sun.position.set(4, 10, 8)
    scene.add(sun)

    const canvas = document.createElement('canvas')
    canvas.width = side
    canvas.height = side
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(side, side, false)

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200)
    const half = Math.tan((camera.fov * Math.PI) / 360)
    const tall = standing.y * 1.42
    const wide = Math.max(standing.x, standing.z) * 1.75
    const away = Math.max((tall / 2) / half, (wide / 2) / half) * 1.18
    camera.position.set(middle.x, middle.y, middle.z + away)
    camera.lookAt(middle)
    camera.updateProjectionMatrix()

    const step = 1 / 60
    for (const emote of emotes) {
      if (!body.emote(emote, { loop: true })) {
        onTrouble?.(new Error(`This body has no emote called "${emote}".`))
        out.set(emote, null)
        continue
      }
      /*
       * Only `update`, never `settle`. `settle` is the motion machine
       * and it ends an emote when it runs out, which would cancel the
       * pose being photographed.
       */
      for (let t = 0; t < INTO(emote); t += step) body.update(step)
      renderer.render(scene, camera)
      out.set(emote, await new Promise<Blob | null>((done) => {
        canvas.toBlob(done, 'image/webp', 0.9)
      }))
      /*
       * Back to standing before the next one.
       *
       * Without this each pose starts from wherever the last one
       * finished: the clips move frame.position in x and z, so the
       * body walks across its own frame down a wheel of ten, and a
       * blend that began mid-pose is not the pose either.
       */
      body.stopEmote()
      body.update(step)
    }
  } catch (why) {
    onTrouble?.(why)
    for (const emote of emotes) if (!out.has(emote)) out.set(emote, null)
  } finally {
    undress?.()
    body?.dispose()
    renderer?.forceContextLoss()
    renderer?.dispose()
  }

  return out
}

/*
 * The cache.
 *
 * Keyed on the look as well as the emote, which is the whole point: the
 * moment somebody changes their shirt every one of their twelve slots is
 * a picture of the wrong shirt. Keying on the look means that happens by
 * itself rather than needing anybody to remember to clear anything, which
 * is the kind of thing nobody remembers.
 */
const cards = new Map<string, Promise<string | null>>()

const keyOf = (look: WornLook, emote: string, rig?: Rig) =>
  `${rig ?? 'default'}|${emote}|${JSON.stringify(look)}`

/**
 * A URL for one slot, drawn once per look.
 *
 * The promise is cached rather than the answer, so twelve slots asking at
 * once is one render each and not twelve of the same.
 */
export function emoteCardUrl(
  look: WornLook,
  emote: string,
  options: EmoteCardOptions = {},
): Promise<string | null> {
  const key = keyOf(look, emote, options.rig)
  const had = cards.get(key)
  if (had) return had
  const making = drawEmoteCard(look, emote, options)
    .then((blob) => (blob ? URL.createObjectURL(blob) : null))
    .catch(() => null)
  cards.set(key, making)
  return making
}

/** Let the pictures go, and the object URLs with them. */
export function forgetEmoteCards() {
  for (const making of cards.values()) {
    void making.then((url) => { if (url) URL.revokeObjectURL(url) })
  }
  cards.clear()
}
