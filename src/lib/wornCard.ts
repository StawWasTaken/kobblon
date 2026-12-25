/*
 * The dummy, drawn here and now, for a garment that has no saved card.
 *
 * Staw: the previews for shirts and trousers go on a dummy even in 2D,
 * "cuz then people can steal it and reupload it". A saved card is drawn by
 * whoever made the thing, the first time they open Create - so everything
 * made before cards existed, and anything whose draw failed once, still had
 * its template sheet standing in. That sheet is the garment, at full size,
 * on a public page.
 *
 * So the fallback is not a picture any more, it is a drawing: the same
 * mannequin, the same framing, from the same `drawItemCard` the saved cards
 * come out of. Nothing is uploaded - whoever is looking is usually not the
 * person who made it and has no business writing to their folder.
 */
import { CARD_MARK } from './preview'
import { drawItemCard } from './portrait'
import { assetUrl, catalogUrl, mannequinFace } from './api'

/** One drawing per thing, for as long as the tab is open. */
const drawn = new Map<string, Promise<string | null>>()

/*
 * And one drawing per thing, for as long as the browser keeps it.
 *
 * Staw: "i hate that it takes a couple of seconds to load ... we dont NEED
 * to re-render them everytime". He is right, and the map above was only
 * ever per tab: every reload threw away forty drawings and redrew them, one
 * at a time, through a WebGL context each. That is the couple of seconds.
 *
 * So a finished card goes into the Cache Storage box and comes back out on
 * the next visit. Nothing is uploaded and nothing is shared between people
 * - this is one browser remembering what it already worked out.
 *
 * The key carries what the drawing was made from, so a maker replacing the
 * texture under an item gets a new key rather than yesterday's picture.
 * The version is in the name: when `drawItemCard` changes what it draws,
 * bump it and every stale card falls out of use at once. `v2` is the
 * accessory framing - worn on an invisible body rather than the model on
 * its own - and it is why that rule exists.
 */
/*
 * v3 is the new rig. Every card in a v2 box is a picture of the old
 * body, and a browser that has one would keep showing it for ever -
 * nothing about the item changed, so nothing about the key would.
 */
const BOX = 'kob-cards-v3'

function keyFor(item: {
  id: string
  kind?: string | null
  image_path?: string | null
  imageUrl?: string | null
  shape?: string | null
  bundle_key?: string | null
  mesh_path?: string | null
  meshUrl?: string | null
  texture_path?: string | null
  textureUrl?: string | null
}, whole = false): string {
  const from = [
    /*
     * Which drawing made it.
     *
     * `CARD_MARK` existed to say exactly this and was only ever put in the
     * name of a STORED preview, never in this key. So bumping it marked
     * the uploaded cards as a new generation and left every card already
     * in a person's browser untouched, for ever: the key is built from
     * what the item is made of, and changing how it is drawn changes none
     * of that.
     *
     * Staw, on the clothing cards: "the previews are just the same". Drawn
     * fresh they are not the same, and they are not wrong. His browser was
     * handing back what it drew under an older drawing and the key had no
     * way to know a newer one existed.
     *
     * With it here, bumping `CARD_MARK` does what its own doc has always
     * said it does: every cached card misses, and is drawn again.
     */
    CARD_MARK,
    item.kind ?? '',
    item.image_path ?? item.imageUrl ?? '',
    item.shape ?? '',
    item.bundle_key ?? '',
    whole ? 'whole' : '',
    item.mesh_path ?? item.meshUrl ?? '',
    item.texture_path ?? item.textureUrl ?? '',
  ].join('|')
  /* A made-up address, because Cache Storage is keyed by request and a
     request needs a URL. Nothing ever fetches it. */
  return `https://cards.kobblon.invalid/${item.id}?from=${encodeURIComponent(from)}`
}

/*
 * Every one of these can throw or simply not exist: a private window, a
 * browser with site data blocked, an insecure origin, a quota that is
 * full. None of that is a reason for a card not to draw, so each one
 * shrugs and the drawing happens as it did before.
 */
async function boxed(key: string): Promise<Blob | null> {
  try {
    if (typeof caches === 'undefined') return null
    const box = await caches.open(BOX)
    const had = await box.match(key)
    return had ? await had.blob() : null
  } catch {
    return null
  }
}

async function keep(key: string, blob: Blob): Promise<void> {
  try {
    if (typeof caches === 'undefined') return
    const box = await caches.open(BOX)
    await box.put(key, new Response(blob, {
      headers: { 'content-type': blob.type || 'image/png' },
    }))
  } catch {
    /* Out of room, or not allowed to keep anything. The card still drew. */
  }
}

/**
 * Throws away every card this browser has kept.
 *
 * Nothing calls it yet. It is here because a box with no way to empty it is
 * a box somebody has to clear by hand through developer tools, and the day
 * `drawItemCard` changes is the day that matters.
 */
export async function forgetEveryCard(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') await caches.delete(BOX)
  } catch {
    /* Nothing to clear, or not allowed to. */
  }
  for (const [, had] of drawn) {
    void had.then((url) => { if (url) URL.revokeObjectURL(url) }).catch(() => null)
  }
  drawn.clear()
}

/*
 * One at a time. Each drawing takes a WebGL context, a browser hands out
 * about sixteen, and a Catalog page is forty cards - all of them asking at
 * once is a grid where the first few draw and the rest come back null.
 */
let queue: Promise<unknown> = Promise.resolve()

function waitTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = queue.then(work, work)
  queue = mine.catch(() => null)
  return mine
}

export function wornCard(item: {
  id: string
  kind?: string | null
  slot?: string | null
  image_path?: string | null
  image_bucket?: string | null
  /**
   * The sheet, already an address.
   *
   * For a caller that resolved it before this was asked - a profile's
   * `PortraitLook` is the case: it carries `imageUrl` and never carried
   * the path it came from, so the panel beside somebody's avatar had
   * nothing to hand in here and drew a grey shirt instead. Taken only
   * when there is no path.
   */
  imageUrl?: string | null
  /** Which shape in the engine, for a body part. */
  shape?: string | null
  bundle_key?: string | null
  /**
   * The model, for an accessory with no card drawn for it.
   *
   * Staw: "accessories' previews dont load properly either". An accessory
   * is a mesh and nothing else - no sheet, no shape - so this function had
   * nothing to draw from and every one whose maker never opened Create
   * showed the torn mark for ever. A mesh is something to draw from, and
   * the card it comes out as is the same one `drawItemCard` makes.
   */
  mesh_path?: string | null
  texture_path?: string | null
  mesh_format?: string | null
  /**
   * The model as an address, for a caller that signed it already - a
   * profile's worn pieces carry `meshUrl`, the same way they carry
   * `imageUrl` and never carried the paths either came from.
   */
  meshUrl?: string | null
  textureUrl?: string | null
},
/**
 * Draw the whole body in this item's bundle rather than its one limb.
 *
 * The shop sells a bundle as one thing, so its card is the body you
 * get. An avatar page lists limbs, so there it is one limb a card.
 */
wholeBundle = false): Promise<string | null> {
  /* Part of the remembering, or a shop card and a wardrobe card for the
     same item would be handed each other's picture. */
  const held = `${item.id}${wholeBundle ? ':whole' : ''}`
  const had = drawn.get(held)
  if (had) return had

  const key = keyFor(item, wholeBundle)

  const making = (async () => {
    /*
     * Asked before the queue, not inside it. The queue exists because a
     * browser hands out about sixteen WebGL contexts and a Catalog page is
     * forty cards - but a card that is already drawn needs no context at
     * all, and making it wait behind thirty-nine real drawings is the
     * whole delay all over again.
     */
    const kept = await boxed(key)
    if (kept) return URL.createObjectURL(kept)
    return waitTurn(async () => {
      const picture = item.image_path
        ? catalogUrl(item.image_path, item.image_bucket ?? undefined)
        : item.imageUrl ?? null
      /*
       * A garment needs its sheet, a body part needs its shape, an accessory
       * needs its model; none can be drawn without the one thing it is made
       * of, and a thing with none of the three is not a drawing problem.
       *
       * A BUNDLE limb is the fourth thing, and leaving it out of this line
       * is why Staw's inventory is twelve placeholder squares.
       *
       * It has no picture, no `shape` and no mesh of its own: it is a name
       * the engine looks up in `/k6/bundles.json` and builds. So all four
       * tests here passed and the card returned null before reaching the
       * draw. The guard twenty lines below says `&& !item.bundle_key` and
       * is correct; this one was written first and never taught that
       * bundles exist, so the correct guard is unreachable.
       */
      if (!picture && !item.shape && !item.mesh_path && !item.meshUrl
          && !item.bundle_key) return null

      /*
       * Signed only when it is going to be used - one request per card, and
       * only for the cards that have nothing else to be drawn from.
       */
      const needsModel = !picture && !item.shape && !item.bundle_key
      const mesh = !needsModel
        ? null
        : item.meshUrl ?? (item.mesh_path
          ? await assetUrl(item.mesh_path).catch(() => null)
          : null)
      const skin = !mesh
        ? null
        : item.textureUrl ?? (item.texture_path
          ? await assetUrl(item.texture_path).catch(() => null)
          : null)
      if (!picture && !item.shape && !mesh && !item.bundle_key) return null

      const blob = await drawItemCard({
        kind: item.kind ?? 'shirt',
        slot: item.slot ?? item.kind ?? 'shirt',
        imageUrl: picture,
        shape: item.shape ?? null,
        bundleKey: item.bundle_key ?? null,
        wholeBundle,
        meshUrl: mesh,
        textureUrl: skin,
        meshFormat: item.mesh_format ?? null,
        faceUrl: await mannequinFace().catch(() => null),
      }).catch(() => null)

        if (!blob) return null
        void keep(key, blob)
        return URL.createObjectURL(blob)
    })
  })()

  drawn.set(held, making)
  return making
}

/** Forgets one, for the maker who has just changed the texture under it. */
export function forgetWornCard(id: string) {
  const had = drawn.get(id)
  drawn.delete(id)
  void had?.then((url) => { if (url) URL.revokeObjectURL(url) }).catch(() => null)
}
