/*
 * The picture of somebody, taken from their avatar.
 *
 * Staw: a profile picture is a shot centred on the head, from the front. So
 * it is not something anybody uploads - it is what their avatar looks like,
 * taken again whenever the avatar changes.
 *
 * Drawn in the browser, like every other picture on this site, for the same
 * reason: the browser already has everything needed to look at the thing, so
 * it looks at it once and keeps the picture. No server renders avatars.
 *
 * It uses the engine's own `headshot` for the camera, so the crop here and
 * the crop in the editor are the same crop. Two ideas of where somebody's
 * face is would be two different people.
 */
import * as THREE from 'three'
import { MANNEQUIN_BODY } from './mannequin'
import {
  makeAvatar, type Avatar, headshot, loadMesh, releaseMesh, wearTexture, formatOf,
  frameMesh, lightForLooking, lookFrom, dressFrom,
  COVERS, PLACES, BODY, PART_FOR_SLOT,
  type Clothing, type WornLook, type Missing, type WornFit, type BodyPart,
} from '@/engine'

/** What a portrait is drawn at. Square, because every frame it goes in is. */
/*
 * How big a card is drawn.
 *
 * 512 in a browser, and the build-time renderer turns it up.
 *
 * `antialias: true` is asked for below and a real GPU honours it. The
 * machine that bakes the cards into the site runs software GL, where
 * MSAA is quietly ignored - so the cards came out with stair-stepped
 * shoulders and shipped that way, because a baked picture keeps the
 * quality of whatever drew it. Staw, looking at them: "everything looks
 * so pixeled".
 *
 * Drawing bigger and shrinking afterwards gives clean edges without
 * asking the hardware for anything, so the bake no longer depends on
 * what the baking machine can do. Nothing changes in a browser.
 */
const SIDE = Number(
  (globalThis as { KOB_CARD_SIDE?: number }).KOB_CARD_SIDE,
) || 512

/*
 * The slot-to-socket mapping is `SOCKET_FOR` in the engine now. It was
 * copied here with a comment saying it mirrored `AvatarStage`, which it
 * did - and a mirror is a second place to change.
 */

/**
 * What somebody is wearing.
 *
 * The engine's `WornLook`, under the name the website has always called
 * it. Kept as an alias rather than renamed everywhere: this name is in
 * thirty-odd files and the type is the same type, so a rename would be a
 * large diff that changes nothing.
 */
export type PortraitLook = WornLook

/**
 * Draws somebody's head and shoulders.
 *
 * Transparent, like every other card: a portrait goes on a dark page, a
 * light card and a chat line, and a shape on nothing works on all three
 * where a painted square works on one.
 *
 * Everything it builds, it frees. A renderer left alive holds a WebGL
 * context and a browser gives out a handful; taking five portraits in a
 * session and leaking each one is a page that quietly stops drawing.
 */
/**
 * How far round a standing figure is turned, in radians.
 *
 * About eighteen degrees. Enough to read as a shoulder rather than a
 * slab, not so far that a logo on the front of a shirt goes round the
 * corner. `AvatarStage` starts its camera at the same angle so the flat
 * picture and the live one are the same pose.
 */
export const THREE_QUARTER = -0.32

export async function drawPortrait(
  look: PortraitLook,
  avatarUrl = '/k6/k6.glb',
  /*
   * How much of the person is in the picture.
   *
   * 'head' is the profile picture. 'body' is the whole figure, which is
   * what a card for a shirt wants - a shirt photographed as a headshot is a
   * picture of a head with a collar in it, which is what the first version
   * of this produced and it was useless on sight.
   */
  /*
   * 'head' is a profile picture, 'body' the whole figure, and a garment
   * name frames the parts that garment covers - Staw's "take the shot
   * centred on the piece of clothing on the mannequin". A shirt
   * photographed from head to toe is a card where the shirt is a third of
   * the picture and the legs are another third, next to nineteen other
   * cards with the same legs in them.
   */
  frame: 'head' | 'body' | 'worn' | Clothing | BodyPart = 'head',
  /*
   * Told about anything the look asked for that is not in the picture.
   *
   * A caller that is going to keep the picture uses this to decide not to:
   * a face saved while the hair was still failing to load is stored as
   * current and never asked about again.
   */
  onMissing?: (miss: Missing) => void,
): Promise<Blob | null> {
  let renderer: THREE.WebGLRenderer | null = null
  let body: Avatar | null = null
  let undress: (() => void) | null = null

  try {
    /* Whichever rig is current, so a card and the live stage are the
       same body rather than drifting apart the day one of them flips. */
    body = await makeAvatar(avatarUrl, { bundles: look.bundles ?? null })

    /*
     * The engine dresses it. This loop used to live here and in
     * `AvatarStage`, and the two had drifted - one had lost the real mesh
     * format and the maker's placement, so an accessory came out missing
     * or in the wrong spot and a portrait stopped being a picture of the
     * avatar. `dressFrom` is the one copy now.
     */
    undress = await dressFrom(body, look, () => true, onMissing)

    const scene = new THREE.Scene()
    scene.add(body.object)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8d95a6, 2.0))
    const sun = new THREE.DirectionalLight(0xffffff, 2.4)
    sun.position.set(4, 10, 8)
    scene.add(sun)

    const canvas = document.createElement('canvas')
    canvas.width = SIDE
    canvas.height = SIDE
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(SIDE, SIDE, false)

    /*
     * An accessory, worn, with nobody in it.
     *
     * Staw asked for the accessory card to be "the worn front view, without
     * the dummy". Both halves of that matter. Worn, because a hat on its
     * own is a shape and a hat on a head is a hat - the socket decides which
     * way up it sits, how far forward and at what size, and a model drawn
     * on nothing has none of that. Without the dummy, because twenty
     * accessories on twenty grey mannequins are twenty pictures of a grey
     * mannequin with something small on it.
     *
     * So the body is dressed and then hidden. Hidden rather than removed:
     * the accessory hangs off a bone, and taking the bone away takes the
     * placement with it.
     *
     * The box is measured over the meshes that are *not* the body's own
     * parts, which is the accessory and nothing else - a card is drawn with
     * one thing on, so there is nothing else it could be. `setFromObject`
     * would include the hidden body, which is why it is not used here.
     */
    if (frame === 'worn') {
      for (const mesh of body.bodyMeshes()) mesh.visible = false
    }

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200)
    if (frame === 'worn') {
      const own = new Set<THREE.Object3D>(body.bodyMeshes())
      const box = new THREE.Box3()
      body.object.updateWorldMatrix(true, true)
      body.object.traverse((child) => {
        const mesh = child as THREE.Mesh
        if (!mesh.geometry || own.has(child)) return
        box.expandByObject(mesh)
      })

      if (box.isEmpty()) {
        /* Nothing went on. A card of an empty scene is a transparent
           square, so the caller gets nothing and keeps whatever it had. */
        return null
      }

      const middle = box.getCenter(new THREE.Vector3())
      const size = box.getSize(new THREE.Vector3())
      const half = Math.tan((camera.fov * Math.PI) / 360)
      /* Straight on from the front, and the same 1.18 margin every other
         framing in this file uses. */
      const away = Math.max((size.y / 2) / half, (Math.max(size.x, size.z) / 2) / half) * 1.18
      camera.position.set(middle.x, middle.y, middle.z + away)
      camera.lookAt(middle)
    } else if (frame === 'head') {
      const shot = headshot()
      camera.fov = shot.fov
      camera.position.copy(shot.position)
      camera.lookAt(shot.middle)
    } else if (frame === 'shirt' || frame === 'trousers' || frame in BODY) {
      /*
       * Framed on what the garment covers, read from the same table the
       * wrapping reads - so a change to the body's proportions moves the
       * camera with it rather than leaving a crop that was right once.
       *
       * One body part frames the same way, on a list of one. Staw, on a
       * Roblox card: "its zoomed around that part of it". A right arm
       * drawn at whole-body size is a grey person twelve times over, and
       * the arm is the thing being sold. The maths below already takes a
       * list and measures it, so a limb is simply the shortest list.
       */
      const covered: readonly BodyPart[] = frame === 'shirt' || frame === 'trousers'
        ? COVERS[frame]
        : [frame as BodyPart]
      const top = Math.max(...covered.map((part) => PLACES[part].middle[1] + BODY[part].h / 2))
      const floor = Math.min(...covered.map((part) => PLACES[part].middle[1] - BODY[part].h / 2))
      const tall = top - floor

      /*
       * How wide the covered parts actually reach, measured, rather than
       * the widest single part multiplied by a number somebody picked.
       *
       * A shirt covers the torso and both arms, and those together are
       * nearly twice the torso - so "the widest part times 2.6" was both
       * wrong and not obviously wrong, and the card came out with an arm
       * off the edge. Measuring is the same work and cannot drift.
       */
      const wide = Math.max(...covered.map(
        (part) => Math.abs(PLACES[part].middle[0]) * 2 + BODY[part].w,
      ))

      const middle = new THREE.Vector3(0, (top + floor) / 2, 0)
      const half = Math.tan((camera.fov * Math.PI) / 360)
      // Both directions, the further answer winning, and a margin that is
      // the same everywhere a body is framed in this file.
      const away = Math.max((tall / 2) / half, (wide / 2) / half) * 1.18
      camera.position.set(middle.x, middle.y, middle.z + away)
      camera.lookAt(middle)
    } else {
      /*
       * The same framing the stage uses, for the same reason: the sphere
       * around a standing figure has a radius half its *diagonal*, about a
       * third more than its height, so framing on it leaves the body a
       * third smaller than the picture it is in. Staw, on the flat one:
       * "when on 2d its still too small".
       *
       * Asked in both directions and the further answer wins. The picture
       * is square, so the aspect is one and the width question is the plain
       * one - written out anyway, because this is the frame that would be
       * wrong first if a portrait ever stops being square.
       */
      /*
       * Turned a little, so it is a person standing there rather than a
       * passport photograph of a whole body.
       *
       * Staw: "i want u to add a slight angle from the avatar 2d & 3d".
       * The body turns rather than the camera, because this is the one
       * frame where nothing is being measured against the body's own
       * facing - a garment card has to be square on to the thing it is
       * selling, a headshot has to be a headshot, and both of those are
       * other branches. The box below is taken after the turn, so the
       * frame still fits what is actually drawn.
       */
      body.object.rotation.y = THREE_QUARTER

      const whole = new THREE.Box3().setFromObject(body.object)
      const middle = whole.getCenter(new THREE.Vector3())
      const size = whole.getSize(new THREE.Vector3())
      const half = Math.tan((camera.fov * Math.PI) / 360)
      const across = Math.max(size.x, size.z)
      // 1.18, and the lift is small: the camera looks very slightly down, so
      // the feet are the far corner and 1.1 cut them off.
      const away = Math.max((size.y / 2) / half, (across / 2) / half) * 1.18
      camera.position.set(middle.x, middle.y + away * 0.02, middle.z + away)
      camera.lookAt(middle)
    }
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)

    return await new Promise<Blob | null>((done) => {
      canvas.toBlob(done, 'image/webp', 0.9)
    })
  } catch {
    return null
  } finally {
    undress?.()
    body?.dispose()
    /* Lost as well as disposed. `dispose` frees three's own objects and
       leaves the WebGL context to the collector, and a browser allows
       only a dozen or so at once. One card at a time is fine until a
       page draws twelve of them, which is exactly what an avatar page
       full of limbs does now that 0425 cleared the stored previews. */
    renderer?.forceContextLoss()
    renderer?.dispose()
  }
}

/**
 * A card for something you wear, drawn the way it will be seen.
 *
 * Staw's rule, and the reason this exists at all: **clothes go on a body.**
 * A shirt laid out flat is its template - a cross of panels - and nobody
 * looking at that can tell what the shirt is. An accessory is a model and is
 * shown as the model. A face is already a picture of itself and needs
 * nothing drawn.
 *
 * The body it goes on is bare and grey on purpose: a shirt photographed on
 * somebody's own avatar would be a card that changes when they change their
 * skin colour, and two shirts would be unreadable side by side.
 */
/**
 * The mannequin, with one limb in Kobblon blue.
 *
 * A fresh object every time rather than writing into a shared one:
 * `MANNEQUIN_BODY` is a module constant that half this file reads, so a
 * card marking a limb in place would mark every card drawn after it
 * until the tab closed. That is this project's oldest bug in a new hat,
 * and it costs one object to not have it.
 */
function markPart(part: BodyPart): Record<string, string> {
  return { ...MANNEQUIN_BODY, [part]: '#2f6bff' }
}

export async function drawItemCard(item: {
  kind: string
  slot: string
  imageUrl?: string | null
  meshUrl?: string | null
  meshFormat?: string | null
  textureUrl?: string | null
  /** The mannequin's face. Without it the card is a headless body. */
  faceUrl?: string | null
  /** Which shape in the engine, for a body part. */
  shape?: string | null
  /** Which body bundle, for a limb that comes from one. */
  bundleKey?: string | null
  /**
   * Draw the whole body in this bundle rather than the one slot.
   *
   * The shop sells a bundle as one thing, so its card is the body you
   * get. The avatar page sells nothing and lists limbs, so there each
   * card is its own limb and this stays off.
   */
  wholeBundle?: boolean
  /**
   * How its maker placed it.
   *
   * It did not matter while an accessory's card was the model on its own -
   * a placement is relative to a socket and there was no socket. Now that
   * the card is the thing worn, this is the difference between the hat the
   * maker set up and the same hat sitting wherever the socket happens to
   * put it.
   */
  fit?: WornFit | null
}, avatarUrl = '/k6/k6.glb'): Promise<Blob | null> {
  // A face is its own card. Drawing a body to show one would hide it.
  if (item.kind === 'face') return null

  // The one mannequin. It was a body of its own here, slightly different
  // from the one the item page drew, so a shirt's card and that shirt on its
  // page were two different people.
  const plain = MANNEQUIN_BODY

  /*
   * Clothes on the body, everything else on its own. An accessory worn by a
   * grey mannequin is a picture of a mannequin: the hat is a tenth of it,
   * and twenty of those in a grid are twenty identical grey people.
   */
  const onBody = item.kind === 'shirt' || item.kind === 'trousers' || item.kind === 'tdecal'

  /*
   * A body part is the body, so its card is the mannequin built that shape
   * and nothing else on it.
   *
   * Framed on the part rather than head to toe: a torso drawn as a whole
   * figure is a card where the one thing that differs from the plain body
   * is a third of the picture, which is how a shirt card read before Staw
   * said to centre the shot on the piece.
   */
  if (item.kind === 'bodypart') {
    /*
     * A limb from a bundle has no shape and no model to draw. What it
     * looks like is decided by the bundle, so the mannequin wears that
     * bundle in this one slot and the default body everywhere else.
     *
     * This one slot and not all six on purpose. A bundle's shop row is
     * its torso, and Kobbert and Kobella differ in exactly the torso,
     * so the card shows the thing that is actually different. Dressing
     * the whole mannequin in the bundle would make every limb's card
     * on the avatar page the same picture.
     */
    if (item.bundleKey) {
      const key = item.bundleKey
      const whole = {
        head: key, torso: key, left_arm: key,
        right_arm: key, left_leg: key, right_leg: key,
      }
      const part = PART_FOR_SLOT[item.slot as keyof typeof PART_FOR_SLOT] ?? null
      return drawPortrait(
        {
          /*
           * The limb being sold is coloured and the rest of the body is
           * not. Staw: "add a texture to the body part we wanna look at".
           *
           * Six cards of the same grey person differ only in a shape
           * nobody can see at card size, which is what his Roblox
           * reference marks with a checker. Kobblon's blue on a pale
           * body says the same thing in one glance and needs no second
           * sheet to be built, loaded and kept in step with the rig.
           */
          body: item.wholeBundle || !part ? plain : markPart(part),
          bundles: item.wholeBundle ? whole : { [item.slot]: key },
          pieces: [{ slot: 'face', imageUrl: item.faceUrl ?? null }],
        },
        avatarUrl,
        /*
         * The whole figure for a bundle, and close on the limb for a
         * limb.
         *
         * A torso used to frame like a shirt, which puts the camera close
         * enough that the top of the head is cut off by the edge of the
         * card. On a garment that is right, because the garment IS the
         * torso. On a body part it reads as a mistake: a headless person
         * next to six cards of whole ones.
         */
        'body',
      )
    }
    if (!item.shape) return null
    const shaped = PART_FOR_SLOT[item.slot as keyof typeof PART_FOR_SLOT] ?? null
    return drawPortrait(
      {
        body: shaped ? markPart(shaped) : plain,
        pieces: [
          { slot: 'face', imageUrl: item.faceUrl ?? null },
          { slot: item.slot, kind: 'bodypart', shape: item.shape },
        ],
      },
      avatarUrl,
      // Same reason as the bundle above: close on the part being sold.
      shaped ?? 'body',
    )
  }

  if (onBody) {
    return drawPortrait(
      {
        body: plain,
        pieces: [
          // The face it always wears, so a card is a person wearing a shirt
          // rather than a headless shape in one. Handed in by whoever is
          // drawing, because this file does not talk to the database.
          { slot: 'face', imageUrl: item.faceUrl ?? null },
          { slot: item.slot, imageUrl: item.imageUrl },
        ],
      },
      avatarUrl,
      /*
       * Centred on the garment, and for a t-decal on the torso alone.
       *
       * A t-decal used to frame like a shirt. A shirt covers the torso
       * AND both arms, so the frame has to take in all three, and the
       * decal - which only ever sits on the torso's front - came out a
       * postage stamp in the middle of a dummy. Four of them in a row in
       * the Catalog and you could not tell one from another.
       *
       * Staw's rule, and he asked for it to be remembered: "every
       * preview about one specific thing must be centered on it". The
       * torso is the thing a t-decal is on, so the torso is the frame.
       */
      item.kind === 'tdecal' ? 'Torso' : (item.kind as Clothing),
    )
  }

  if (!item.meshUrl) return null

  /*
   * An accessory is worn, so its card is it worn - on an invisible body,
   * framed from the front. Staw: the accessory preview should be "the worn
   * front view, without the dummy".
   *
   * It falls back to the model on its own if that comes to nothing: a
   * socket the engine does not know, a mesh that will not attach. A card of
   * the thing from a three-quarter angle is worse than a worn one and far
   * better than none.
   */
  const worn = await drawPortrait(
    {
      body: plain,
      pieces: [{
        slot: item.slot,
        meshUrl: item.meshUrl,
        textureUrl: item.textureUrl ?? null,
        meshFormat: (item.meshFormat as 'obj' | 'gltf' | undefined)
          ?? formatOf(item.meshUrl),
        fit: item.fit ?? null,
      }],
    },
    avatarUrl,
    'worn',
  ).catch(() => null)
  if (worn) return worn

  return drawModelCard(
    item.meshUrl, item.textureUrl ?? null,
    (item.meshFormat as 'obj' | 'gltf' | undefined) ?? formatOf(item.meshUrl),
  )
}

/** A model on nothing, framed to fill the card. */
async function drawModelCard(
  meshUrl: string, textureUrl: string | null,
  format: 'obj' | 'gltf' = formatOf(meshUrl),
): Promise<Blob | null> {
  let renderer: THREE.WebGLRenderer | null = null
  let model: THREE.Object3D | null = null
  const textures: THREE.Texture[] = []
  try {
    model = await loadMesh(meshUrl, format)
    if (textureUrl) {
      const skin = await new THREE.TextureLoader().loadAsync(textureUrl).catch(() => null)
      if (skin) {
        textures.push(skin)
        wearTexture(model, skin, format)
      }
    }

    const scene = new THREE.Scene()
    scene.add(model)
    lightForLooking(scene)

    const canvas = document.createElement('canvas')
    canvas.width = SIDE
    canvas.height = SIDE
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setClearColor(0x000000, 0)
    renderer.setSize(SIDE, SIDE, false)

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200)
    const { middle, away } = frameMesh(model, camera)
    camera.position.copy(lookFrom(middle, away))
    camera.lookAt(middle)
    renderer.render(scene, camera)

    return await new Promise<Blob | null>((done) => {
      canvas.toBlob(done, 'image/webp', 0.9)
    })
  } catch {
    return null
  } finally {
    if (model) releaseMesh(model)
    for (const one of textures) one.dispose()
    /* Lost as well as disposed. `dispose` frees three's own objects and
       leaves the WebGL context to the collector, and a browser allows
       only a dozen or so at once. One card at a time is fine until a
       page draws twelve of them, which is exactly what an avatar page
       full of limbs does now that 0425 cleared the stored previews. */
    renderer?.forceContextLoss()
    renderer?.dispose()
  }
}
