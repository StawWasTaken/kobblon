/*
 * Colour and a face, onto the new head.
 *
 * The old rig could not put a face on its head, so it did not: `setFace`
 * builds a curved sheet and floats it a hair in front of the skull. That
 * was the right answer for a head with no room in its UVs for one, and it
 * costs a gap that has to be tuned, an arc that has to be worked out, and
 * a second object to keep pointing the right way.
 *
 * The new head has a face area in its own texture, so the face is simply
 * painted there. It curves because the head curves, it cannot drift, and
 * there is nothing to keep in step.
 */
import * as THREE from 'three'
import { meshesOf, type Body } from './k6rig'

/**
 * How big the head's texture is drawn.
 *
 * The face lands in a patch about 0.28 of it across, so 512 gives that
 * patch about 143 pixels - a little more than a face picture usually is,
 * which means the face is never the thing being stretched.
 */
const HEAD_TEXTURE = 512

export type Area = { u_min: number; u_max: number; v_min: number; v_max: number }

const measured = new WeakMap<THREE.BufferGeometry, Area>()

/**
 * Where the face really goes: the head's own front, measured off it.
 *
 * `bundles.json` carries a `face_area_uv`, and it is wrong. Flooding it
 * with flat colour puts the patch off to one side of the head, over the
 * left edge, and visibly round the side where it has no business being;
 * the panel measured here lands centred with an even border and shows
 * nothing at all from side on. Both were rendered next to each other
 * before this was written, because "the book is wrong" is not a thing to
 * conclude from arithmetic.
 *
 * It is the UV bounds of every triangle facing +Z, which is the way this
 * body faces. Done once per geometry and remembered, so twenty people on
 * a page measure nothing.
 */
export function faceAreaOf(body: Body): Area | null {
  const mesh = meshesOf(body, 'head')[0]
  if (!mesh) return null
  const geometry = mesh.geometry
  const already = measured.get(geometry)
  if (already) return already

  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const index = geometry.index
  if (!position || !uv || !index) return null

  const a = new THREE.Vector3(); const b = new THREE.Vector3()
  const c = new THREE.Vector3(); const ab = new THREE.Vector3()
  const ac = new THREE.Vector3(); const n = new THREE.Vector3()
  let u0 = 1; let u1 = 0; let v0 = 1; let v1 = 0; let found = 0

  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    a.fromBufferAttribute(position, t[0])
    b.fromBufferAttribute(position, t[1])
    c.fromBufferAttribute(position, t[2])
    ab.subVectors(b, a); ac.subVectors(c, a)
    n.crossVectors(ab, ac).normalize()
    /* Square to the front, not merely leaning that way: a bevel that is
       half front and half side would drag the bounds around the corner. */
    if (n.z < 0.95) continue
    found += 1
    for (const k of t) {
      const u = uv.getX(k); const v = uv.getY(k)
      if (u < u0) u0 = u
      if (u > u1) u1 = u
      if (v < v0) v0 = v
      if (v > v1) v1 = v
    }
  }
  if (!found) return null

  const area = { u_min: u0, u_max: u1, v_min: v0, v_max: v1 }
  measured.set(geometry, area)
  return area
}

/**
 * The head: a colour, and a face painted into the area meant for one.
 *
 * Takes an image rather than a texture, because this draws onto a canvas
 * and a `THREE.Texture` is a thing that has already been handed to the
 * card. The caller keeps hold of the result and disposes it.
 */
export function headTexture(
  area: Area | null,
  { colour = '#ffffff', face = null as CanvasImageSource | null } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = HEAD_TEXTURE
  canvas.height = HEAD_TEXTURE
  const brush = canvas.getContext('2d')!

  /*
   * The whole head first, so everywhere the face does not reach is still
   * the person's own colour rather than white.
   */
  brush.fillStyle = colour
  brush.fillRect(0, 0, canvas.width, canvas.height)

  if (face && area) {
    /*
     * v runs **down** from the top left in glTF, which is the same
     * direction a canvas runs, so this is a straight multiply and not a
     * flip. The texture it ends up on carries `flipY = false` for the
     * same reason: flipping it would be correcting something that was
     * never the wrong way up.
     */
    const x = area.u_min * canvas.width
    const y = area.v_min * canvas.height
    const w = (area.u_max - area.u_min) * canvas.width
    const h = (area.v_max - area.v_min) * canvas.height
    brush.drawImage(face, x, y, w, h)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/**
 * The same area in pixels, for an editor that wants to show it.
 */
export function faceBox(area: Area, size = HEAD_TEXTURE) {
  return {
    x: area.u_min * size,
    y: area.v_min * size,
    w: (area.u_max - area.u_min) * size,
    h: (area.v_max - area.v_min) * size,
  }
}

