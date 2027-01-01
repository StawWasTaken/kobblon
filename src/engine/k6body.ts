/**
 * The new K6, driven as a body rather than as a clip.
 *
 * `K6` is a skinned GLB with an animation mixer: one mesh per part, bones,
 * and seven clips somebody drew. This is the other rig - ten separate limb
 * models, bent by `k6motion` every frame - wearing the same surface, so the
 * engine can hold either without knowing which.
 *
 * It is behind a switch (`src/engine/avatar.ts`) and off by default. What
 * is not built is said out loud at the bottom rather than faked.
 */

import * as THREE from 'three'
import {
  buildBody, loadBundles, meshesOf, paintPiece, plantFeet,
  type Body, type BundleBook, type EquipSlot, type PieceSlot,
} from './k6rig'
import { poseBody, rateFor, type Motion } from './k6motion'
import { clipsHere, poseClip, warmClips } from './k6clips'
import {
  EMOTES, EMOTE_LOOPS, EMOTE_SECONDS, poseEmote, resolveEmote, CLIP_FADE_OUT,
  type Emote,
} from './k6emotes'
import { faceAreaFor, headTexture, type Area } from './k6skin'
import {
  SHEET, COVERS, templateFor, bleedPanels,
  type BodyPart, type Clothing,
} from './clothes'
import type { K6Look, K6Motion, K6Point } from './k6'
import type { WornShapes } from './bodyshapes'
import type { JointName } from './avatar'

/**
 * The six names the rest of the site uses, against the ten the body is
 * actually made of. An arm is two pieces and one name.
 */
export const PIECES_OF: Record<BodyPart, PieceSlot[]> = {
  Head: ['head'],
  Torso: ['torso'],
  LeftArm: ['left_upper_arm', 'left_forearm'],
  RightArm: ['right_upper_arm', 'right_forearm'],
  LeftLeg: ['left_thigh', 'left_shin'],
  RightLeg: ['right_thigh', 'right_shin'],
}

/** Which of the six a worn thing hangs off, for the sockets below. */
const LIMB_FOR_POINT: Partial<Record<K6Point, PieceSlot>> = {
  hat: 'head', hair: 'head', face: 'head', neck: 'torso',
  front: 'torso', back: 'torso', waist: 'torso',
  leftHand: 'left_forearm', rightHand: 'right_forearm',
}

/*
 * The motions this rig can actually do. `k6motion` has seven and none of
 * them is an emote, so `wave` and the dances are not in here and `emotes`
 * below honestly returns nothing.
 */
const MOTIONS: Motion[] = ['idle', 'walk', 'run', 'jump', 'fall', 'land', 'sit']
const isMotion = (name: string): name is Motion => (MOTIONS as string[]).includes(name)

/**
 * How far below the crown a head is still as wide as it gets.
 *
 * A hat goes at the top of the head's box, which is right for the blocky
 * rig and wrong here. That rig's head is flat on top, so the box top IS
 * the head; this one is rounded, so the box top is a single point at the
 * crown and a cap placed there perches on it instead of coming down over
 * the skull. Staw's photo is a cap sitting up on a head with the head
 * showing out either side of it, which is exactly that.
 *
 * So the hat drops by however far it takes to reach a slice that is 92%
 * of the head's full width, which is where a real brim would sit. The
 * rule needs no rig to be named and no number to be chosen per head: a
 * flat top reaches full width in the first slice and the drop comes out
 * 0, so a head shaped like the old one is left exactly where it was.
 * Measured: 0.00 on the blocky head, 0.24 on this one.
 *
 * Capped at a third of the head, so a sphere or a model with no flat
 * part anywhere cannot swallow a hat whole.
 */
function crownDrop(meshes: THREE.Mesh[], box: THREE.Box3): number {
  const top = box.max.y
  const height = top - box.min.y
  if (!(height > 1e-6)) return 0
  const middle = box.getCenter(new THREE.Vector3())

  /* Every vertex once, in world space, as (height below crown, radius). */
  const points: [number, number][] = []
  const v = new THREE.Vector3()
  let widest = 0
  for (const mesh of meshes) {
    const where = mesh.geometry.getAttribute('position')
    if (!where) continue
    for (let i = 0; i < where.count; i++) {
      v.fromBufferAttribute(where, i)
      mesh.localToWorld(v)
      const out = Math.hypot(v.x - middle.x, v.z - middle.z)
      if (out > widest) widest = out
      points.push([top - v.y, out])
    }
  }
  if (!(widest > 1e-6)) return 0

  const limit = height / 3
  const band = height * 0.02
  const want = widest * 0.92
  for (let down = 0; down <= limit; down += band) {
    let here = 0
    for (const [below, out] of points) {
      if (below >= down - band && below <= down && out > here) here = out
    }
    if (here >= want) return down
  }
  return limit
}

/**
 * How wide and tall, in the world, the head's face area actually is.
 *
 * Every head triangle whose middle falls inside the UV box, boxed up in
 * world space. That is the piece of head a face picture is stretched
 * over, and it is the only honest way to ask whether the picture will
 * come out the shape it was drawn: the head has its own UV layout and
 * the clothes template has no head panel to reason from.
 *
 * Null when there is no box to ask about, or nothing lands in it, in
 * which case the face is grown evenly as before.
 */
function faceSpan(body: Body, area: Area | null): { w: number; h: number } | null {
  if (!area) return null
  /* This runs before `buildSockets`, which is the other thing here that
     needs real matrices, so it cannot lean on that one having run. */
  body.root.updateMatrixWorld(true)
  const head = meshesOf(body, 'head')
  const box = new THREE.Box3()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  for (const mesh of head) {
    const where = mesh.geometry.getAttribute('position')
    const uv = mesh.geometry.getAttribute('uv')
    const index = mesh.geometry.getIndex()
    if (!where || !uv) continue
    const count = index ? index.count : where.count
    for (let i = 0; i + 2 < count; i += 3) {
      const t = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k))
      const u = (uv.getX(t[0]) + uv.getX(t[1]) + uv.getX(t[2])) / 3
      const v = (uv.getY(t[0]) + uv.getY(t[1]) + uv.getY(t[2])) / 3
      if (u < area.u_min || u > area.u_max || v < area.v_min || v > area.v_max) continue
      a.fromBufferAttribute(where, t[0]); mesh.localToWorld(a); box.expandByPoint(a)
      b.fromBufferAttribute(where, t[1]); mesh.localToWorld(b); box.expandByPoint(b)
      c.fromBufferAttribute(where, t[2]); mesh.localToWorld(c); box.expandByPoint(c)
    }
  }
  if (box.isEmpty()) return null
  const size = box.getSize(new THREE.Vector3())
  return { w: size.x, h: size.y }
}

/**
 * Where a whole limb reads from the sheet, measured off the model.
 *
 * Per LIMB and not per piece, and that is the hard-won part. A limb is
 * two models (an upper arm and a forearm, a thigh and a shin) and the
 * obvious move is to give each its own slice of the garment, sized to
 * the bit of limb it really is. That is wrong here and the render says
 * so plainly: the two pieces' UV boxes OVERLAP by 45 pixels, so the
 * bottom of the upper arm and the top of the forearm read the same
 * texels. They cannot show two different things. Slicing per piece
 * writes the forearm's art into that band, the upper arm reads it too,
 * and a sleeve hem comes out twice - two red lines on one arm in the
 * check that found this.
 *
 * So the limb's whole block goes onto the limb's whole box in one go.
 * Where exactly the art lands along the limb is then the modeller's
 * decision, through their UVs, which is as it should be: measured, the
 * upper arm reads the top 72% of the block and IS the top 69% of the
 * arm, so they already agree to within three points.
 */
type LimbFit = { x: number; y: number; w: number; h: number }

/**
 * Ask the model where each limb reads from.
 *
 * Done once, at build, because it is a property of the models and not
 * of what anybody is wearing. A bundle with a UV layout nobody here has
 * seen comes out right without a line being changed, which is the whole
 * point of measuring rather than listing.
 */
function measureFits(body: Body): Map<BodyPart, LimbFit> {
  body.root.updateMatrixWorld(true)
  const fits = new Map<BodyPart, LimbFit>()
  for (const [part, pieces] of Object.entries(PIECES_OF) as [BodyPart, PieceSlot[]][]) {
    if (part === 'Head') continue
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const piece of pieces) {
      for (const mesh of meshesOf(body, piece)) {
        const uv = mesh.geometry.getAttribute('uv')
        if (!uv) continue
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i)
          const v = uv.getY(i)
          if (u < u0) u0 = u
          if (u > u1) u1 = u
          if (v < v0) v0 = v
          if (v > v1) v1 = v
        }
      }
    }
    if (!(u1 > u0) || !(v1 > v0)) continue
    fits.set(part, {
      x: u0 * SHEET.width,
      y: v0 * SHEET.height,
      w: (u1 - u0) * SHEET.width,
      h: (v1 - v0) * SHEET.height,
    })
  }
  return fits
}

/** How long the standing clip takes to arrive, and to let go again. */
const IDLE_IN = 0.25
const IDLE_OUT = 0.1

export class K6Body {
  readonly object: THREE.Group
  readonly body: Body
  private book: BundleBook

  private motion: Motion = 'idle'
  /** How far through the cycle, in radians. Walking is this, not a clip. */
  private phase = 0
  /** Seconds in the current motion, which is what `land` squashes over. */
  private since = 0
  private speed = 0
  private landingFor = 0
  private sitting = false
  private holding = false
  /** The emote somebody asked for, until it ends or they move. */
  private emoting: Emote | null = null
  private emoteSince = 0
  /** Seconds into fading a stopped loop back out, or null when not. */
  private emoteOut: number | null = null
  private emoteLoops = false
  /*
   * Seconds into the standing clip, and how much of it is showing.
   *
   * It starts somewhere at random, so a crowd that is already standing
   * when somebody joins does not breathe in step. After that, `play` puts
   * it back to the start each time they come to a stop.
   */
  private idleAt = Math.random() * 12
  /*
   * Whether the standing clip plays at all. On by default, because a
   * World wants it and forgetting to ask should not leave everybody a
   * statue. `setIdle(false)` is for a still picture of somebody.
   */
  private idleWanted = true
  private idleShows = 0

  /** The colour each of the six was painted, under whatever it wears. */
  /*
   * A body nobody has painted still has colours.
   *
   * Round 125: "somebody with no avatar at all is a white head on
   * black limbs now. They were yellow and blue." This map started
   * empty, so `skinPart` found no colour and painted nothing, and the
   * limbs showed the model's own dark material while the head, which
   * is drawn separately, came out white.
   *
   * These are the website's own `DEFAULT_BODY`, so an unpainted body in
   * a World and a new body on the avatar page are the same person.
   */
  private skin = new Map<BodyPart, string>([
    ['Head', '#ebb591'], ['Torso', '#1b34e8'],
    ['LeftArm', '#ebb591'], ['RightArm', '#ebb591'],
    ['LeftLeg', '#2a2f45'], ['RightLeg', '#2a2f45'],
  ])
  private clothes = new Map<Clothing, HTMLImageElement | HTMLCanvasElement>()
  private decal: HTMLImageElement | HTMLCanvasElement | null = null
  private faceArt: CanvasImageSource | null = null
  private faceArea: Area | null = null

  /** The one sheet every piece below the neck reads, and the head's own. */
  /*
   * TWO sheets, and the reason is the whole of this rig's clothing.
   *
   * The classic 585x559 template reuses one limb column for the arm and
   * the leg: a shirt's sleeve and a trouser leg are drawn at the SAME
   * pixels, on two different images. That is fine when each garment is
   * its own texture, and it is exactly why `bundles.json` gives
   * `left_arm` and `left_leg` the same box - the models sample the same
   * place and the sheet underneath is meant to differ.
   *
   * The first version composited everything onto one canvas. So the
   * shirt's sleeves landed on the legs and the trousers landed on the
   * arms, which is what Staw saw: "youre rendering shirts as trousers
   * too". No amount of layering fixes it, because the two garments want
   * the same pixels to be two different things.
   *
   * Upper: the torso and the four arm pieces. Lower: the four leg
   * pieces. The torso is on the upper sheet because it is one box of
   * its own, and both garments paint it - trousers at the hips, shirt
   * over the top.
   */
  /**
   * Where each piece of the body reads from the sheet, and which slice
   * of its limb it is. Measured off the model, never assumed.
   */
  private fits = new Map<BodyPart, LimbFit>()
  /** How wide and tall the torso's front face is, for an unstretched decal. */
  private torsoFace: { w: number; h: number } | null = null
  private upperCanvas = document.createElement('canvas')
  private lowerCanvas = document.createElement('canvas')
  private sheetTexture: THREE.CanvasTexture
  private lowerTexture: THREE.CanvasTexture
  private headSkin: THREE.CanvasTexture | null = null

  private sockets = new Map<K6Point, THREE.Object3D>()
  /** How wide a worn thing should be at each socket, measured, in stons. */
  private fitAcross = new Map<K6Point, number>()
  private worn = new Map<K6Point, THREE.Object3D[]>()

  constructor(book: BundleBook, body: Body) {
    this.book = book
    this.body = body
    this.object = new THREE.Group()
    this.object.add(body.root)

    for (const canvas of [this.upperCanvas, this.lowerCanvas]) {
      canvas.width = SHEET.width
      canvas.height = SHEET.height
    }
    this.sheetTexture = new THREE.CanvasTexture(this.upperCanvas)
    this.lowerTexture = new THREE.CanvasTexture(this.lowerCanvas)
    /* glTF UVs run from the top left with v downwards, so the usual flip
       is exactly wrong here and puts every panel upside down. */
    for (const texture of [this.sheetTexture, this.lowerTexture]) {
      texture.flipY = false
      texture.colorSpace = THREE.SRGBColorSpace
    }

    this.faceArea = faceAreaFor(book, body, faceSpan(body, book?.face_area_uv ?? null))
    this.buildSockets()
    this.fits = measureFits(body)
    this.redress()
    this.redrawHead()
    poseBody(this.book, this.body, 'idle', 0)
  }

  /*
   * An empty object on each limb, where a worn thing hangs.
   *
   * Measured from the limb's own box rather than from a bone, because this
   * rig has no bones. These are rough, and `avatar.ts` says so: the real
   * sockets want measuring against the new head, which has not been done.
   */
  private buildSockets() {
    /* Measured off the assembled body, so the matrices have to be real. */
    this.body.root.updateMatrixWorld(true)
    const box = new THREE.Box3()
    for (const [point, piece] of Object.entries(LIMB_FOR_POINT) as [K6Point, PieceSlot][]) {
      const limb = this.body.piece[piece]
      if (!limb) continue
      const socket = new THREE.Object3D()
      socket.name = `socket:${point}`
      box.makeEmpty()
      for (const mesh of meshesOf(this.body, piece)) box.expandByObject(mesh)
      if (!box.isEmpty()) {
        const middle = box.getCenter(new THREE.Vector3())
        const top = box.max.y
        const bottom = box.min.y
        const front = box.max.z
        const behind = box.min.z
        /*
         * The same places the blocky rig puts them, measured off the new
         * limb's real box rather than off a table of nominal sizes.
         *
         * `hair` is NOT `hat`, and that is the one worth saying twice.
         * A hat sits **on** the head and hair is a thing the head goes
         * **inside**, so sharing the top of the skull makes one of them
         * wrong always. The blocky rig learned that the hard way and
         * every haircut floated like a lid; the first draft of this
         * function had put them back together.
         */
        if (point === 'hat') socket.position.set(middle.x, top - crownDrop(meshesOf(this.body, piece), box), middle.z)
        else if (point === 'hair') socket.position.set(middle.x, middle.y, middle.z)
        else if (point === 'face') socket.position.set(middle.x, middle.y, front)
        else if (point === 'back') socket.position.set(middle.x, middle.y, behind)
        else if (point === 'neck') socket.position.set(middle.x, top, middle.z)
        else if (point === 'front') socket.position.set(middle.x, middle.y, front)
        else socket.position.set(middle.x, bottom, middle.z)
        /* The box came out in world space, so bring the point home. */
        limb.worldToLocal(socket.position)
      }
      /*
       * Undo the rig's own scale. This comment used to say that without
       * it every hat would arrive five times too big, and that is wrong,
       * so it is corrected here rather than quietly rewritten.
       *
       * `fitToSocket` measures with `Box3.setFromObject`, which answers
       * in WORLD space, and scales the model until its world size is the
       * width asked for. That is already right whatever the socket's
       * scale is, so the size never needed this.
       *
       * What did need it is the line after, which does
       * `model.position.sub(worldCentre)` and pushes by half a WORLD
       * size - into `position`, which is in the socket's LOCAL space.
       * Those two agree only when the socket's world scale is 1. Under
       * `root`'s 4.94 a hat would be moved a fifth of the way it should
       * be and sink into the skull. Setting the scale here makes world
       * and local the same thing, which is what that arithmetic assumes.
       */
      socket.scale.setScalar(1 / (this.body.scale || 1))

      /*
       * And how wide a thing on this socket should come out, from the
       * limb actually under it rather than from the blocky table. Same
       * ratios the table uses, so a hat is still a touch wider than the
       * head and hair a touch wider again; only the head has changed.
       */
      if (!box.isEmpty() && point === 'front') {
        /* `front` hangs off the torso, so its box IS the torso's. */
        const span = box.getSize(new THREE.Vector3())
        this.torsoFace = { w: span.x, h: span.y }
      }
      if (!box.isEmpty()) {
        const size = box.getSize(new THREE.Vector3())
        /*
         * hat went 1.3 -> 1.5. Staw: "for the engineeer hard hat and
         * every other hard hads you just have to make them a little
         * bigger". This head is 2.46 at its widest against the blocky
         * one's 2.6, so the same ratio was quietly making every hat on
         * this rig smaller than the one people were used to. 1.5 puts a
         * hat at 3.69 across, a little over the 3.38 it had before,
         * which is what he asked for.
         *
         * Changed here rather than on each item, so it reaches every
         * hat on Kobblon at once and nothing in the catalog has to be
         * edited one at a time.
         */
        const ratio: Partial<Record<K6Point, number>> = {
          hat: 1.5, hair: 1.35, face: 0.85, neck: 0.9,
          back: 1.0, front: 0.7, waist: 1.1, leftHand: 1.4, rightHand: 1.4,
        }
        const wide = Math.max(size.x, size.z)
        this.fitAcross.set(point, wide * (ratio[point] ?? 1))
      }
      limb.add(socket)
      this.sockets.set(point, socket)
    }
  }

  /* ------------------------------------------------------- what it wears */

  wear(point: K6Point, thing: THREE.Object3D) {
    this.takeOff(point)
    this.wearAlso(point, thing)
  }

  wearAlso(point: K6Point, thing: THREE.Object3D) {
    const socket = this.sockets.get(point)
    if (!socket) return
    socket.add(thing)
    const on = this.worn.get(point) ?? []
    on.push(thing)
    this.worn.set(point, on)
  }

  takeOff(point: K6Point): THREE.Object3D[] {
    const on = this.worn.get(point) ?? []
    for (const thing of on) thing.removeFromParent()
    this.worn.delete(point)
    return on
  }

  takeOffOne(thing: THREE.Object3D): boolean {
    for (const [point, on] of this.worn) {
      const at = on.indexOf(thing)
      if (at < 0) continue
      on.splice(at, 1)
      thing.removeFromParent()
      if (!on.length) this.worn.delete(point)
      return true
    }
    return false
  }

  wearing(): ReadonlyMap<K6Point, readonly THREE.Object3D[]> { return this.worn }

  /** One named joint. This rig has all nine: every limb is its own piece. */
  joint(which: JointName): THREE.Object3D | null {
    const piece: Record<JointName, PieceSlot> = {
      head: 'head',
      leftShoulder: 'left_upper_arm', rightShoulder: 'right_upper_arm',
      leftElbow: 'left_forearm', rightElbow: 'right_forearm',
      leftHip: 'left_thigh', rightHip: 'right_thigh',
      leftKnee: 'left_shin', rightKnee: 'right_shin',
    }
    return this.body.piece[piece[which]] ?? null
  }

  /** The meshes the body itself is made of, and nothing worn. */
  bodyMeshes(): THREE.Mesh[] {
    const all: THREE.Mesh[] = []
    for (const pieces of Object.values(PIECES_OF)) {
      for (const piece of pieces) all.push(...meshesOf(this.body, piece))
    }
    return all
  }

  /** How wide a worn thing should be at a socket, on THIS body. */
  fitFor(point: K6Point): number | undefined { return this.fitAcross.get(point) }

  /**
   * Body-part shapes, which this rig does not have and does not pretend to.
   *
   * On the blocky rig a shape swaps a part's geometry. Here that IS the
   * bundle system: a girl torso is Kobella's torso, chosen when the body
   * is built. Swapping one now would mean fetching another limb model and
   * rebuilding, which is asynchronous, and this call is not.
   *
   * So it records what was asked and changes nothing, rather than
   * throwing and taking a whole dressed avatar down over a torso. `asked`
   * is readable so the avatar page can tell somebody their shape is not
   * showing yet instead of leaving them wondering.
   */
  private shapesAsked: WornShapes = {}
  setShape(part: BodyPart, shape: string | null) {
    this.shapesAsked = { ...this.shapesAsked, [part]: shape ?? undefined }
  }
  setShapes(shapes: WornShapes) { this.shapesAsked = { ...shapes } }
  get shapesNotShowing(): WornShapes { return this.shapesAsked }

  /** The six names, and only the ones this body actually ended up with. */
  get limbs(): string[] {
    return (Object.keys(PIECES_OF) as BodyPart[])
      .filter((part) => PIECES_OF[part].some((piece) => this.body.piece[piece]))
  }

  /* --------------------------------------------------- colour and clothes */

  paint(look: K6Look) {
    for (const [name, colour] of Object.entries(look) as [BodyPart, string][]) {
      this.skin.set(name, colour)
    }
    this.redress()
    if (look.Head) this.redrawHead()
  }

  /**
   * A shirt or trousers, as one picture laid over several parts.
   *
   * The old rig does this with a patched shader, because each part is its
   * own material and the colour under the clothes has to show through a
   * clear pixel. Here every piece below the neck reads the SAME sheet, so
   * the layering is done once with a brush instead: colour, then trousers,
   * then shirt, then the decal. Trousers under shirt, the way clothes work.
   */
  dress(kind: Clothing, picture: THREE.Texture | null) {
    if (picture) {
      const art = pictureOf(picture)
      if (art) this.clothes.set(kind, art)
      else this.clothes.delete(kind)
    } else this.clothes.delete(kind)
    this.redress()
  }

  wearingClothes(): ReadonlySet<Clothing> { return new Set(this.clothes.keys()) }

  stick(picture: THREE.Texture | null) {
    this.decal = picture ? pictureOf(picture) : null
    this.redress()
  }

  setFace(picture: THREE.Texture | null) {
    this.faceArt = picture ? pictureOf(picture) : null
    this.redrawHead()
  }

  /**
   * Everything below the neck, onto the two sheets.
   *
   * Upper carries the torso and the arms, lower carries the legs, and
   * they are separate because the template gives an arm and a leg the
   * same box. See the fields above: this is not an optimisation that
   * was skipped, it is the difference between a shirt on your arms and
   * a shirt on your legs.
   */
  /*
   * Hold the sheet still while several things go on at once.
   *
   * Round 128: `redress` runs once for every garment put on, and
   * dressing somebody is a paint plus a shirt plus trousers plus
   * whatever is stuck on. Each pass clears two sheets and redraws
   * every panel, so most of them are drawing a body nobody will ever
   * see: only the last one survives.
   *
   * `sheetHeld` counts rather than flags, so nesting is safe, and
   * `sheetMissed` remembers that somebody asked while it was held.
   * Released
   * without an ask, nothing is drawn: holding must not cause work that
   * would not have happened.
   */
  private sheetHeld = 0
  private sheetMissed = false

  holdSheet() { this.sheetHeld += 1 }

  releaseSheet() {
    if (this.sheetHeld === 0) return
    this.sheetHeld -= 1
    if (this.sheetHeld === 0 && this.sheetMissed) {
      this.sheetMissed = false
      this.redress()
    }
  }

  private redress() {
    if (this.sheetHeld > 0) { this.sheetMissed = true; return }

    const shirt = templateFor('shirt')

    const upper = this.upperCanvas.getContext('2d')!
    const lower = this.lowerCanvas.getContext('2d')!
    upper.clearRect(0, 0, SHEET.width, SHEET.height)
    lower.clearRect(0, 0, SHEET.width, SHEET.height)

    const isLeg = (part: BodyPart) => part === 'LeftLeg' || part === 'RightLeg'

    /*
     * Every panel goes where the model actually reads it from, and
     * every piece of a limb gets the slice of the garment that belongs
     * to the bit of limb it is.
     *
     * This used to be a loop over the template's named panels, drawing
     * each one at the coordinates the template keeps it at, with a rule
     * bolted on to send a leg's art to the arm column. That worked only
     * while a model's UVs happened to be the template's, which is a
     * value captured before the thing that decides it exists: the next
     * bundle somebody uploads decides it, not this file.
     *
     * Measured, the arm block of the sheet is 308,289 262x260 and the
     * two pieces under it read 309,290 259x185 and 309,430 259x118. So
     * the forearm reads the bottom 46% of the block while BEING the
     * bottom 60% of the arm, and the two pieces overlap by 45 pixels
     * that were drawn twice. A sleeve hem in that band came out once on
     * the upper arm and again on the forearm, which is Staw's "make the
     * sleeves arrive a bit upper".
     *
     * So: ask the model where each piece reads from, ask it which slice
     * of its limb that piece is, and put that slice of the garment
     * there. Nothing is named, no rig is special-cased, and the leg
     * rule is gone because a leg piece's own box already IS the arm
     * column and always was.
     */
    const blockOf = (
      regions: Record<string, { x: number; y: number; w: number; h: number }>,
      part: BodyPart,
    ) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const [name, r] of Object.entries(regions)) {
        if (name.split('.')[0] !== part) continue
        x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y)
        x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h)
      }
      if (!(x1 > x0) || !(y1 > y0)) return null
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
    }

    /*
     * A panel's place on the sheet, carried onto where this model
     * actually reads it.
     *
     * Panel by panel and not the block in one go, and the template
     * itself says why. Open public/templates/kobblon-shirt-template.png:
     * everything that is not one of the white squares is grey, with
     * writing on it, and the sheet says so in as many words - "Everything
     * else is this sheet talking to you, and is not painted on", "Clear
     * pixels stay clear on the avatar". Copying a limb's whole block
     * copies that grey into the gutters, and a bevelled edge that reaches
     * a hair into a gutter then shows it. That is Staw's "some clothes
     * render super well and others dont (like we see the template)".
     *
     * So only the squares are copied, each through the same block ->
     * measured box transform, and the gutters stay clear for the bleed
     * to fill from the garment's own edges.
     */
    const onto = (
      r: { x: number; y: number; w: number; h: number },
      block: { x: number; y: number; w: number; h: number },
      fit: LimbFit,
    ) => ({
      x: fit.x + ((r.x - block.x) / block.w) * fit.w,
      y: fit.y + ((r.y - block.y) / block.h) * fit.h,
      w: (r.w / block.w) * fit.w,
      h: (r.h / block.h) * fit.h,
    })

    /* Where each panel really ended up, for the bleed to follow. */
    const placedUpper: Record<string, { x: number; y: number; w: number; h: number }> = {}
    const placedLower: Record<string, { x: number; y: number; w: number; h: number }> = {}

    const skinPart = (brush: CanvasRenderingContext2D, part: BodyPart) => {
      const colour = this.skin.get(part)
      const fit = this.fits.get(part)
      if (!colour || !fit) return
      /*
       * The skin goes on the squares too, so a garment with a hole in
       * it shows this limb's colour and not the one next door's.
       *
       * From the template that HAS this limb: the shirt sheet has no
       * leg panels at all, and asking it for one returned nothing, so
       * the legs got no skin and came out black against the raw
       * template. Caught by wearing the template itself, which is all
       * clear pixels and should therefore be pure skin.
       */
      const regions = templateFor(isLeg(part) ? 'trousers' : 'shirt').regions
      const block = blockOf(regions, part)
      if (!block) return
      brush.fillStyle = colour
      const note = isLeg(part) ? placedLower : placedUpper
      for (const [name, r] of Object.entries(regions)) {
        if (name.split('.')[0] !== part) continue
        const to = onto(r, block, fit)
        note[name] = to
        brush.fillRect(to.x, to.y, to.w, to.h)
      }
    }

    const wearPart = (
      brush: CanvasRenderingContext2D,
      kind: Clothing,
      part: BodyPart,
    ) => {
      const art = this.clothes.get(kind)
      if (!art) return
      if (!(COVERS[kind] as readonly string[]).includes(part)) return
      const regions = templateFor(kind).regions
      const block = blockOf(regions, part)
      const fit = this.fits.get(part)
      if (!block || !fit) return
      const note = isLeg(part) ? placedLower : placedUpper
      /*
       * THE SHEET IS NOT ALWAYS 585 BY 559.
       *
       * This is why some garments came out perfect and others showed
       * the template's own instructional artwork, which is the thing
       * Staw kept reporting and I kept fixing somewhere else.
       *
       * The panel coordinates below are the template's, in the
       * template's pixels. They were being used as source rectangles
       * straight off whatever the creator uploaded. A sheet authored at
       * exactly 585x559 lined up and looked flawless. A sheet at 1024
       * square, or at twice size, or at any other size, read from
       * coordinates that mean nothing in its own space: on a sheet
       * larger than the template every panel samples somewhere up in
       * the top left, which on a Roblox-style template is the grey
       * lettering telling you where to draw.
       *
       * The old rig never hit this because it hands the sheet to the
       * model as a UV map and lets the texture stretch. Cutting panels
       * out is what introduced a pixel size at all.
       *
       * So the source rectangle is scaled into the art's own space.
       * One scale, read from the image, applied to every garment the
       * same way, which is what Staw asked for: "i want that to be
       * automatically fixed like when you upload new stuff it gets put
       * normally".
       */
      const wide = (art instanceof HTMLImageElement ? art.naturalWidth : 0) || art.width
      const tall = (art instanceof HTMLImageElement ? art.naturalHeight : 0) || art.height
      if (!wide || !tall) return
      const sx = wide / SHEET.width
      const sy = tall / SHEET.height
      for (const [name, r] of Object.entries(regions)) {
        if (name.split('.')[0] !== part) continue
        const to = onto(r, block, fit)
        note[name] = to
        brush.drawImage(art, r.x * sx, r.y * sy, r.w * sx, r.h * sy,
          to.x, to.y, to.w, to.h)
      }
    }

    /*
     * The torso takes both, trousers under shirt, the way clothes work:
     * a pair of trousers covers the hips and a shirt goes over them.
     * The arms take only the shirt and the legs only the trousers, and
     * they are on separate sheets because the classic 585x559 layout
     * gives an arm and a leg the same pixels.
     */
    for (const part of Object.keys(PIECES_OF) as BodyPart[]) {
      if (part === 'Head') continue
      const brush = isLeg(part) ? lower : upper
      skinPart(brush, part)
      if (isLeg(part)) {
        wearPart(brush, 'trousers', part)
      } else {
        wearPart(brush, 'trousers', part)
        wearPart(brush, 'shirt', part)
      }
    }

    /*
     * And the t-shirt picture, on the front of the torso.
     *
     * Not stretched to fill the panel, which is what it used to do and
     * what Staw meant by "i dont like how its put onto the torso". The
     * panel is square and so is the blocky rig's torso front, so there
     * it comes out the shape it was drawn. This torso is 2.66 across
     * and 3.56 tall, so filling the panel makes every picture a third
     * taller than its maker drew it.
     *
     * So the picture goes in a part of the panel chosen to come out
     * square ON THE BODY, centred, and the rest of the panel is left to
     * the shirt underneath. Worked from the torso's own measurements,
     * so it is right for Kobella's narrower one too and needs nothing
     * said about which bundle this is.
     */
    if (this.decal) {
      const front = shirt.regions['Torso.front']
      const face = this.torsoFace
      if (front && face && face.w > 1e-6 && face.h > 1e-6) {
        /* A w x h slice of the panel lands as (w/front.w)*face.w by
           (h/front.h)*face.h on the body. Square means the two match. */
        let w = front.w
        let h = (front.h / front.w) * (face.w / face.h) * w
        if (h > front.h) { w *= front.h / h; h = front.h }
        upper.drawImage(
          this.decal,
          front.x + (front.w - w) / 2, front.y + (front.h - h) / 2, w, h,
        )
      } else if (front) {
        upper.drawImage(this.decal, front.x, front.y, front.w, front.h)
      }
    }

    /*
     * The gutter bleed last, around the panels AS DRAWN.
     *
     * This asked the template where the panels were, which stopped
     * being true the moment the panels started going where the model
     * reads them instead. It then stretched whatever happened to be at
     * the template's coordinates into the gutters: usually nothing,
     * which is white. Staw: "the edges of the clothes are kinda white
     * i dont like that". Every seam had a pale rim.
     *
     * So the drawing records where it actually put each panel and the
     * bleed is given that. Measured in, measured out.
     */
    bleedPanels(this.upperCanvas, { ...shirt, regions: placedUpper })
    bleedPanels(this.lowerCanvas, { ...shirt, regions: placedLower })
    this.sheetTexture.needsUpdate = true
    this.lowerTexture.needsUpdate = true

    for (const [part, pieces] of Object.entries(PIECES_OF) as [BodyPart, PieceSlot[]][]) {
      if (part === 'Head') continue
      const map = isLeg(part) ? this.lowerTexture : this.sheetTexture
      for (const piece of pieces) paintPiece(this.body, piece, { map })
    }
  }

  /** The head is its own texture, because the face is its own patch of UV. */
  private redrawHead() {
    this.headSkin?.dispose()
    this.headSkin = headTexture(this.faceArea, {
      colour: this.skin.get('Head') ?? '#ffffff',
      face: this.faceArt,
    })
    paintPiece(this.body, 'head', { map: this.headSkin })
  }

  /* ------------------------------------------------------------- moving */

  play(motion: K6Motion | Motion, _fade = 0.18) {
    const next = isMotion(motion) ? motion : 'idle'
    if (next === this.motion) return
    this.motion = next
    this.since = 0
    if (next === 'idle' || next === 'sit') this.phase = 0
    /* Only once the last of it has gone, or a short step is a jump. */
    if (next === 'idle' && this.idleShows === 0) this.idleAt = 0
  }

  settle(state: { speed: number; grounded: boolean; rising: boolean; emote: boolean }, dt: number) {
    this.speed = state.speed

    /*
     * An emote outranks the motion machine until they move or it runs
     * out. Asked here every frame rather than timed from the moment of
     * asking, so a longer pose tomorrow needs nothing changed.
     */
    if (this.emoting) {
      const moved = !state.grounded || state.speed > 0.6
      const over = !this.emoteLoops && this.emoteSince >= this.emoteRuns(this.emoting)
      /*
       * A fade already under way is left to finish.
       *
       * Without this the first version of the fix was worse than the
       * bug: `settle` runs every frame, `moved` stays true for as long
       * as somebody is walking, and so `stopEmote` was called again on
       * each of them, setting `emoteOut` back to 0 every time. The fade
       * restarted for ever and the emote never ended at all. Measured
       * at 1.2 seconds of walking out of kobdance still reporting
       * `emoted === 'kobdance'`, with the drift part-way home at 0.0443
       * instead of 0.
       */
      if (this.emoteOut !== null) return

      if (moved || over) {
        /*
         * Through stopEmote, not by clearing the field.
         *
         * Setting `this.emoting = null` here skipped both of the things
         * that end an emote properly: the fade a loop needs, and
         * clearEmoteDrift. The apps found the second one. Walk out of
         * kobdance and frame.position.x stays where the dance left it,
         * so the body stands slightly to one side for ever. They put
         * their own player's back each frame; other people's bodies had
         * no such help.
         */
        this.stopEmote()
        if (this.emoting) return
      } else return
    }

    if (this.landingFor > 0) {
      this.landingFor -= dt
      if (this.landingFor > 0) return
    }
    if (this.sitting) { this.play('sit'); return }
    if (!state.grounded) { this.play(state.rising ? 'jump' : 'fall'); return }
    if (this.motion === 'fall' || this.motion === 'jump') {
      this.play('land')
      this.landingFor = 0.22
      return
    }
    if (state.speed > 14) this.play('run')
    else if (state.speed > 0.6) this.play('walk')
    else this.play('idle')
  }

  hold(on: boolean) { this.holding = on }
  /*
   * Told what it already is, this does nothing.
   *
   * Round 125: `avatar.sit(false)` on every frame restarted the walk, so
   * the legs never got past the first step. `play` restarts a motion
   * deliberately, which is right when somebody presses a button twice
   * and wrong when a frame loop repeats itself. The applications worked
   * round it by only passing on a change; they should not have to.
   */
  sit(on: boolean) {
    if (on === this.sitting) return
    this.sitting = on
    this.play(on ? 'sit' : 'idle')
  }

  get doing(): Motion { return this.motion }
  get held() { return this.holding }

  /**
   * The twelve, and they are all real.
   *
   * The blocky rig reads this off the clips in its avatar file, which is
   * right there and wrong here: this rig has no clips, so the list is the
   * poses `k6emotes` actually defines. Six of them keep the blocky rig's
   * names so `/emote` says the same words whichever body somebody is in.
   */
  get emotes(): string[] { return [...EMOTES] }

  /**
   * Start one. Asking for the one already running restarts it, which is
   * what the blocky rig does and what a person pressing a button twice
   * means by it.
   */
  emote(name: string, options: { loop?: boolean } = {}): boolean {
    /* Resolved here, so `/e dance` works for every caller rather than
       only the one chat box that remembered to resolve it first. */
    const want = resolveEmote(name)
    if (!want) return false
    this.emoting = want
    this.emoteSince = 0
    /* Starting again cancels a fade that was running out. */
    this.emoteOut = null
    this.emoteLoops = options.loop ?? EMOTE_LOOPS[want]
    return true
  }

  /**
   * Stop, but not in one frame.
   *
   * A looping clip is stopped mid-dance, so cutting to the walk on the
   * next frame is a snap. This keeps posing it for CLIP_FADE_OUT while
   * the weight drops, and `update` drops it when that runs out. A
   * one-shot already ends in restPose, so it just goes.
   */
  stopEmote() {
    const clip = this.emoting
    if (clip && EMOTE_LOOPS[clip]) {
      this.emoteOut = 0
    } else {
      this.emoting = null
      this.clearEmoteDrift()
    }
  }

  /*
   * The clips move `frame.position` in x and z, and `restPose` puts back
   * the height and the turn but not those two. Left alone, somebody who
   * danced ends up standing slightly off to one side for ever.
   */
  private clearEmoteDrift() {
    this.body.frame.position.x = 0
    this.body.frame.position.z = 0
  }

  /*
   * How long this emote actually runs.
   *
   * The clip's own length when one has arrived, and the built-in
   * otherwise. EMOTE_SECONDS holds the old procedural lengths on
   * purpose: they are what plays before the clips land.
   *
   * The comment over `settle` always claimed the length was asked for
   * every frame "so a longer pose tomorrow needs nothing changed", and
   * then read the constant. A longer pose arrived and it was not
   * nothing: the apps measured cheer stopping at 2.0 of its 2.5, clap
   * at 2.0 of 2.4, shrug at 1.5 of 1.9, wave at 2.2 of 2.4, and point
   * standing still for 0.3 seconds after it had finished.
   */
  private emoteRuns(name: keyof typeof EMOTE_SECONDS) {
    return clipsHere()?.clips[name]?.seconds ?? EMOTE_SECONDS[name] ?? 0
  }

  /*
   * Turn the standing clip on or off.
   *
   * Off puts the body back where the clip had moved it, rather than
   * leaving it frozen mid-breath: switching this off should give the
   * still pose, not whatever frame it happened to stop on.
   */
  setIdle(on: boolean) {
    if (this.idleWanted === on) return
    this.idleWanted = on
    if (!on) this.idleShows = 0
  }

  get emoted(): string | null { return this.emoting }

  /*
   * The standing clip, laid over whatever has just been posed.
   *
   * Over, rather than instead of, because then one number does three
   * jobs. It fades in when somebody stops, it fades out under the first
   * step or the start of an emote instead of snapping the head round, and
   * at nought it leaves the drawn-by-hand idle alone, which is what stands
   * there until the clips arrive and for ever if they do not.
   */
  private layIdle(dt: number, standing: boolean) {
    /*
     * A body that has been asked to stand still stands still.
     *
     * Staw, of the avatar viewer on the website: "when u look at a 3d
     * avatar on the website it doesnt have an idle animation but stays
     * still cuz idk it looks better". It does today because the old
     * drawn-by-hand idle took about 35 seconds for one breath, so
     * nobody could see it. The standing clip is visible, and it would
     * have turned every still avatar on the site into a breathing one
     * without anybody choosing that.
     *
     * So it is a choice now. A World wants the clip and keeps it; a
     * page showing somebody their own avatar does not.
     *
     * Checked before the clip is looked up rather than after, so
     * turning it off costs nothing per frame.
     */
    if (!this.idleWanted) return

    const clip = clipsHere()?.clips.idle
    if (!clip) return
    this.idleShows = standing
      ? Math.min(1, this.idleShows + dt / IDLE_IN)
      : Math.max(0, this.idleShows - dt / IDLE_OUT)
    if (this.idleShows === 0) return
    this.idleAt = (this.idleAt + dt) % clip.seconds
    poseClip(this.body, clip, this.idleAt, this.idleShows, true)
  }

  update(dt: number) {
    /*
     * Every frame starts from the middle. The clips move the body in x
     * and z and `restPose` only puts the height back, so without this a
     * sway would still be there once they are walking.
     */
    this.clearEmoteDrift()
    if (this.emoting) {
      this.emoteSince += dt
      if (this.emoteOut !== null) {
        this.emoteOut += dt
        if (this.emoteOut >= CLIP_FADE_OUT) {
          this.emoting = null
          this.emoteOut = null
          this.clearEmoteDrift()
        } else {
          poseEmote(this.book, this.body, this.emoting, this.emoteSince,
                    this.emoteOut / CLIP_FADE_OUT, this.emoteLoops)
          this.layIdle(dt, false)
          return
        }
      } else {
        poseEmote(this.book, this.body, this.emoting, this.emoteSince, 0,
                  this.emoteLoops)
        this.layIdle(dt, false)
        return
      }
    }
    this.since += dt
    this.phase += rateFor(this.motion, this.speed) * dt
    if (this.phase > Math.PI * 2) this.phase -= Math.PI * 2
    poseBody(this.book, this.body, this.motion, this.phase, {
      since: this.since,
      speed: this.speed,
    })
    const arm = this.body.piece.right_upper_arm
    const fore = this.body.piece.right_forearm
    /* A hand with a Tool in it is not the standing clip's to move. */
    const armWas = this.holding ? arm?.quaternion.clone() : undefined
    const foreWas = this.holding ? fore?.quaternion.clone() : undefined
    this.layIdle(dt, this.motion === 'idle')
    if (armWas) arm?.quaternion.copy(armWas)
    if (foreWas) fore?.quaternion.copy(foreWas)
    if (this.holding) {
      /* The right arm forward, over whatever the motion did, the same way
         the old rig lays a hold over a clip. */
      /*
       * The two add up to a right angle on purpose: -1.20 at the
       * shoulder and -0.37 more at the elbow put the FOREARM level,
       * and the forearm is where the Tool is (`rightHand` hangs off
       * it). It was -1.35 and -0.35, which is -1.70 at the hand and
       * points a Tool at the floor. The blocky rig has one arm part
       * and a flat -pi/2, so nobody had to add anything up before.
       */
      if (arm) arm.rotation.x = -1.20
      if (fore) fore.rotation.x = -0.37
      /* Walking sets its own height, and planting would undo its bounce. */
      if (this.motion !== 'walk' && this.motion !== 'run') plantFeet(this.body)
    }
  }

  fade(amount: number) {
    const held = Math.max(0, Math.min(1, amount))
    for (const pieces of Object.values(PIECES_OF)) {
      for (const piece of pieces) {
        for (const mesh of meshesOf(this.body, piece)) {
          const material = mesh.material as THREE.MeshStandardMaterial
          material.transparent = held < 0.999
          material.opacity = held
          material.depthWrite = held > 0.999
        }
      }
    }
  }

  dispose() {
    for (const point of [...this.worn.keys()]) this.takeOff(point)
    this.sheetTexture.dispose()
    this.lowerTexture.dispose()
    this.headSkin?.dispose()
    for (const pieces of Object.values(PIECES_OF)) {
      for (const piece of pieces) {
        for (const mesh of meshesOf(this.body, piece)) {
          mesh.geometry.dispose()
          ;(mesh.material as THREE.Material).dispose()
        }
      }
    }
    this.object.removeFromParent()
  }
}

/**
 * A texture's own picture, for drawing with a brush.
 *
 * Everything the site puts on a body arrived as an image or a canvas, so
 * this is a read of `texture.image` and not a render. A texture that is
 * neither (a render target, a compressed one) returns null and is skipped,
 * which is better than drawing something wrong.
 */
function pictureOf(texture: THREE.Texture): HTMLImageElement | HTMLCanvasElement | null {
  const art = texture.image as unknown
  if (art instanceof HTMLImageElement || art instanceof HTMLCanvasElement) return art
  return null
}

/** Build one, bundles and all. */
export async function makeK6Body(
  want: Partial<Record<EquipSlot, string>> = {},
  { base = '/k6/bundles', detail = 'high' as 'high' | 'low', allowUnreleased = false } = {},
): Promise<K6Body> {
  const book = await loadBundles(base)
  const body = await buildBody(book, want, { base, detail, allowUnreleased })
  /*
   * Started, not waited for.
   *
   * The clips are 440KB and only an emote needs them, so making every
   * avatar on a page wait for them to draw would be paying for dancing
   * on pages where nobody dances. Until it lands, poseEmote falls back
   * to the procedural ones, which is also what happens for ever if
   * the file is missing. warmClips never throws.
   */
  void warmClips()
  return new K6Body(book, body)
}
