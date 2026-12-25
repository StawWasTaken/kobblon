/*
 * The body, built from rigid limbs.
 *
 * The old rig is one skinned mesh with sixteen bones and twelve baked
 * clips. The new one is ten separate pieces with no skin, no bones and no
 * animation in them at all: a torso, a head, an upper arm and a forearm
 * each side, a thigh and a shin each side. Everything that used to be a
 * bone pose is a rotation of a piece about its own origin.
 *
 * Why that is not a downgrade: a piece can come from a different bundle
 * than the piece beside it, so somebody wearing Kobella's torso and
 * Kobbert's arms is one body and not a special case. A skinned mesh cannot
 * do that without one skeleton shared by every body anybody might build.
 *
 * What this module does and does not do. It assembles and it measures. It
 * does not animate, dress or wear anything - those sit on top, so that the
 * thing which decides where a limb *is* has one job and can be checked by
 * reading numbers off it.
 *
 * Two facts the whole file rests on, both checked against the exported
 * files rather than taken on trust:
 *
 *  - The models face **+Z** and the character's left is **+X**, which is
 *    what this engine already uses: `PLACES.LeftArm` sits at +2.7 and
 *    `front()` adds to Z. So nothing is rotated on the way in.
 *  - Hung on the joints below, the soles land exactly on y = 0 - the torso
 *    origin measures 1.18649 above the lowest point, which is
 *    `torso_height_above_ground` to five decimals. That agreement is the
 *    check that the joint chain is right, and it is worth re-running after
 *    any change to the models.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { K6_HEIGHT } from './units'

/** The six a player equips. One choice each, and that is what gets saved. */
export const EQUIP_SLOTS = [
  'head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg',
] as const
export type EquipSlot = (typeof EQUIP_SLOTS)[number]

/** The ten the body is actually made of. An arm is two of them. */
export type PieceSlot =
  | 'head' | 'torso'
  | 'left_upper_arm' | 'left_forearm' | 'right_upper_arm' | 'right_forearm'
  | 'left_thigh' | 'left_shin' | 'right_thigh' | 'right_shin'

export type Detail = 'high' | 'low'

type Trio = [number, number, number]

export type BundleBook = {
  torso_height_above_ground: number
  joints_relative_to_torso: Record<string, Trio>
  joints_relative_to_parent: Record<string, {
    parent: PieceSlot
    position: Trio
    hinge_axis: Trio
    bend_direction: number
  }>
  equip_slots: Record<EquipSlot, PieceSlot[]>
  face_area_uv: { u_min: number; u_max: number; v_min: number; v_max: number }
  clothing_template: { size: [number, number]; parts: Record<string, unknown> }
  bundles: Record<string, {
    name?: string
    released: boolean
    limbs: Record<PieceSlot, string>
  }>
  parts: Record<string, {
    slot: PieceSlot
    files: Record<Detail, string>
    triangles: Record<Detail, number>
  }>
}

/**
 * Everybody has Kobbert, so Kobbert is what a missing or refused choice
 * falls back to.
 *
 * Named here rather than written into each caller: a fallback that three
 * places each decide for themselves is three fallbacks.
 */
export const DEFAULT_BUNDLE = 'kobbert'

let book: Promise<BundleBook> | null = null
let bookFrom = ''

/**
 * The bundle book, fetched once a page.
 *
 * Keyed by where it came from, so a second caller asking for a different
 * base does not silently get the first one's answer. That is the oldest
 * trap in this project: a value decided before the thing that decides it
 * exists.
 */
export function loadBundles(base = '/k6/bundles'): Promise<BundleBook> {
  if (!book || bookFrom !== base) {
    bookFrom = base
    book = fetch(`${base}.json`).then((r) => {
      if (!r.ok) throw new Error(`No bundle book at ${base}.json`)
      return r.json() as Promise<BundleBook>
    })
  }
  return book
}

/** Forgets it, which only a test or a hot reload wants. */
export function forgetBundles() {
  book = null
  bookFrom = ''
  for (const one of pieces.values()) void one.catch(() => {})
  pieces.clear()
}

const pieces = new Map<string, Promise<THREE.Object3D>>()
const loader = new GLTFLoader()

/**
 * One limb file, fetched once however many bodies want it.
 *
 * Shared because most bodies are mostly Kobbert: twenty people on a page
 * is not twenty downloads of the same forearm. Each body gets a clone, so
 * nobody poses anybody else's arm.
 */
function loadPiece(url: string): Promise<THREE.Object3D> {
  let got = pieces.get(url)
  if (!got) {
    got = loader.loadAsync(url).then((gltf) => gltf.scene)
    pieces.set(url, got)
  }
  return got
}

export type Body = {
  /** The whole thing, scaled so it stands `K6_HEIGHT` tall. */
  root: THREE.Group
  /** Inside `root`, at model scale, so joint numbers can be used as given. */
  frame: THREE.Group
  /** Every piece by its slot, each turning about its own joint. */
  piece: Partial<Record<PieceSlot, THREE.Object3D>>
  /** What each equip slot was actually built from, after any fallback. */
  wearing: Record<EquipSlot, string>
  /** Model units to engine units. */
  scale: number
}

/**
 * Which bundle each slot asked for, by bundle id. Anything missing, unknown
 * or unreleased becomes Kobbert.
 *
 * `allowUnreleased` exists for the editor that has to show an unreleased
 * bundle to the people building it, and defaults to off. It is a
 * convenience and not a permission: the server decides what anybody may
 * wear, and a client that asks nicely is still a client.
 */
export function resolve(
  book: BundleBook,
  want: Partial<Record<EquipSlot, string>>,
  allowUnreleased = false,
): Record<EquipSlot, string> {
  const out = {} as Record<EquipSlot, string>
  for (const slot of EQUIP_SLOTS) {
    const asked = want[slot]
    const known = asked ? book.bundles[asked] : undefined
    out[slot] = known && (known.released || allowUnreleased) ? asked! : DEFAULT_BUNDLE
  }
  return out
}

/**
 * Build a body.
 *
 * The torso sits at the frame's origin and everything hangs off it, so the
 * numbers in `joints_relative_to_torso` and `joints_relative_to_parent` are
 * used exactly as the file gives them. The frame is then lifted by
 * `torso_height_above_ground` and the root scaled, which puts the soles on
 * y = 0 in engine units without a magic number anywhere.
 */
export async function buildBody(
  book: BundleBook,
  want: Partial<Record<EquipSlot, string>> = {},
  { detail = 'high' as Detail, base = '/k6/bundles', allowUnreleased = false } = {},
): Promise<Body> {
  const wearing = resolve(book, want, allowUnreleased)

  /* Which part id fills each of the ten, after the slot's bundle is known. */
  const wants: Partial<Record<PieceSlot, string>> = {}
  for (const slot of EQUIP_SLOTS) {
    for (const piece of book.equip_slots[slot]) {
      const id = book.bundles[wearing[slot]]?.limbs?.[piece]
        ?? book.bundles[DEFAULT_BUNDLE].limbs[piece]
      if (id) wants[piece] = id
    }
  }

  const loaded = await Promise.all(
    Object.entries(wants).map(async ([piece, id]) => {
      const part = book.parts[id]
      if (!part) throw new Error(`No such body part: ${id}`)
      const file = part.files[detail] ?? part.files.high
      /* The book's paths start at `models/`, beside the book itself. */
      const where = `${base}/${file.replace(/^models\//, '')}`
      return [piece as PieceSlot, (await loadPiece(where)).clone(true)] as const
    }),
  )

  const piece: Partial<Record<PieceSlot, THREE.Object3D>> = {}
  for (const [slot, object] of loaded) {
    object.name = slot
    ownMaterial(object)
    piece[slot] = object
  }

  const frame = new THREE.Group()
  frame.name = 'frame'
  if (piece.torso) frame.add(piece.torso)

  /* The pieces that hang off the torso, at their own joint. */
  for (const slot of [
    'head', 'left_upper_arm', 'right_upper_arm', 'left_thigh', 'right_thigh',
  ] as PieceSlot[]) {
    const one = piece[slot]
    const at = book.joints_relative_to_torso[slot]
    if (!one || !at) continue
    one.position.set(at[0], at[1], at[2])
    ;(piece.torso ?? frame).add(one)
  }

  /* The ones that hang off those: a forearm on its upper arm, a shin on
     its thigh. Their offsets are relative to the parent, not the torso. */
  for (const [slot, joint] of Object.entries(book.joints_relative_to_parent)) {
    const one = piece[slot as PieceSlot]
    const onto = piece[joint.parent]
    if (!one || !onto) continue
    one.position.set(joint.position[0], joint.position[1], joint.position[2])
    onto.add(one)
  }

  /*
   * Stand it on the floor, then scale the whole thing at the root.
   *
   * The lift is in model units inside the frame and the scale is outside
   * it, so every joint number in the book stays usable as written. Scaling
   * the frame instead would mean every offset needed dividing by a number
   * that lives somewhere else.
   */
  frame.position.y = book.torso_height_above_ground
  /*
   * Where standing is, so a pose that bobs or squashes has something to
   * come back to. Held on the frame rather than recomputed, because a
   * pose that measures the body it is in the middle of moving drifts.
   */
  frame.userData.stand = book.torso_height_above_ground

  const root = new THREE.Group()
  root.name = 'k6'
  root.add(frame)

  const scale = K6_HEIGHT / heightOf(root)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)

  return { root, frame, piece, wearing, scale }
}

/*
 * Give a piece a material of its very own.
 *
 * Two reasons, and both of them bite silently.
 *
 * The first is that **the limb files declare no materials at all**, so
 * three.js hands them the glTF default - which is `metalness: 1`. A metal
 * with no environment to reflect has no diffuse response, so the body
 * rendered black everywhere the key light did not strike it. It reads as a
 * lighting fault or a shadow bug, and it is neither: turning the lights up
 * leaves it exactly as black.
 *
 * The second is that `clone(true)` copies the tree and **shares the
 * material**. The limb files are fetched once and cloned per body, so one
 * material would be one material for everybody on the page: painting one
 * person's arm would paint every arm in the scene. That is the same shape
 * as every other bug in CLAUDE.md - a thing decided once, held, and used
 * where it is no longer the right answer.
 */
function ownMaterial(object: THREE.Object3D) {
  /* Its own size, in its own space, measured once. `plantFeet` needs the
     sole's position every frame and will not re-measure geometry for it. */
  const box = new THREE.Box3()
  object.updateMatrixWorld(true)
  box.setFromObject(object)
  object.userData.box = box

  /*
   * Its own meshes, listed while it still has only its own.
   *
   * This runs before the body is assembled, and that is the whole point.
   * Afterwards a piece's children are *other pieces* - the head hangs off
   * the torso, the forearm off the upper arm - so `traverse` from the torso
   * reaches the entire body. Painting "the torso" that way puts the shirt
   * on the head, which is exactly what it did.
   */
  const meshes: THREE.Mesh[] = []
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh) return
    const was = mesh.material as THREE.MeshStandardMaterial
    mesh.material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      /* Skin and plastic, not chrome. */
      metalness: 0,
      roughness: 0.82,
      map: was?.map ?? null,
    })
    meshes.push(mesh)
  })
  object.userData.meshes = meshes
}

/**
 * The meshes belonging to one piece, and no others.
 *
 * Always this rather than `traverse` from the piece: see `ownMaterial`.
 */
export function meshesOf(body: Body, slot: PieceSlot): THREE.Mesh[] {
  return (body.piece[slot]?.userData.meshes as THREE.Mesh[] | undefined) ?? []
}

/** Put a picture, or a plain colour, on one piece and nothing else. */
export function paintPiece(
  body: Body,
  slot: PieceSlot,
  { map = undefined as THREE.Texture | null | undefined, colour = undefined as string | undefined },
) {
  for (const mesh of meshesOf(body, slot)) {
    const material = mesh.material as THREE.MeshStandardMaterial
    if (map !== undefined) material.map = map
    if (colour !== undefined) material.color.set(colour)
    material.needsUpdate = true
  }
}

/** How tall the thing is right now, in whatever units it is in. */
export function heightOf(object: THREE.Object3D): number {
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  return box.max.y - box.min.y
}

/**
 * Bend a joint.
 *
 * The axis comes out of the book rather than being assumed, because the
 * elbows are not on a plain X: the arms hang outwards, so an elbow's hinge
 * is tilted about fourteen degrees and a plain X rotation splays the
 * forearm as it bends. Knees are a plain +X and go through the same path,
 * which keeps one way of doing it instead of two.
 *
 * A positive angle always bends the way a body bends, both sides, because
 * `bend_direction` carries the sign.
 */
export function bend(book: BundleBook, body: Body, slot: PieceSlot, angle: number) {
  const joint = book.joints_relative_to_parent[slot]
  const one = body.piece[slot]
  if (!joint || !one) return
  axis.set(joint.hinge_axis[0], joint.hinge_axis[1], joint.hinge_axis[2]).normalize()
  one.quaternion.setFromAxisAngle(axis, angle * joint.bend_direction)
}

const axis = new THREE.Vector3()

const undoRoot = new THREE.Matrix4()
const intoRoot = new THREE.Matrix4()
const corner = new THREE.Vector3()

/**
 * Put the lowest sole on the floor.
 *
 * A pose is a set of angles and says nothing about height, so a bent knee
 * lifts a foot and a straight one drops it through the ground. Measured,
 * the old guess was out by a lot: walking put a foot 0.094 under the floor
 * and 0.039 over it, and running floated the body a third of a unit clear.
 *
 * So the height is not guessed at all now. The legs decide it: whichever
 * sole is lowest is put at zero and the hips end up wherever that leaves
 * them. That is also where the bounce comes from, free and correct -
 * hips ride high over a straight stance leg and dip as the knee passes
 * under. A hand-written bob on top of this would be the same motion
 * counted twice.
 *
 * Done against the root's own space rather than the world, so it is right
 * for a body that has been moved, turned or scaled by whoever is holding
 * it.
 */
export function plantFeet(body: Body) {
  body.root.updateMatrixWorld(true)
  undoRoot.copy(body.root.matrixWorld).invert()

  let lowest = Infinity
  for (const slot of ['left_shin', 'right_shin'] as PieceSlot[]) {
    const one = body.piece[slot]
    const box = one?.userData.box as THREE.Box3 | undefined
    if (!one || !box) continue
    intoRoot.multiplyMatrices(undoRoot, one.matrixWorld)
    for (let i = 0; i < 8; i++) {
      corner.set(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      ).applyMatrix4(intoRoot)
      if (corner.y < lowest) lowest = corner.y
    }
  }

  if (lowest !== Infinity) body.frame.position.y -= lowest
}
