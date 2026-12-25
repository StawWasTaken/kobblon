import { useEffect, useRef, useState } from 'react'
import { cardFor } from '@/lib/api'
import { wornCard } from '@/lib/wornCard'
import { Missing } from '@/components/brand/Missing'
import { cn } from '@/lib/cn'

/**
 * The picture of a thing to wear.
 *
 * The saved card where there is one. Where there is not, and the thing is a
 * garment, it is drawn on the mannequin in this tab rather than falling back
 * to the template sheet - `cardFor` returns null for exactly that case now,
 * and this is what answers it.
 *
 * Everything else keeps its own picture, because a face is a face and an
 * accessory's model card is already a picture of the thing.
 */
export function WornPicture({
  item, saved: given, className, alt, wholeBundle = false,
}: {
  item: {
    id: string
    kind?: string | null
    slot?: string | null
    preview_path?: string | null
    mesh_preview_path?: string | null
    image_path?: string | null
    image_bucket?: string | null
    /** The sheet as an address, for a caller that has no path to give. */
    imageUrl?: string | null
    /** The model, for an accessory whose card was never drawn. */
    mesh_path?: string | null
    texture_path?: string | null
    mesh_format?: string | null
    /** The model as an address, where the caller already signed for it. */
    meshUrl?: string | null
    textureUrl?: string | null
    /** Which shape in the engine, for a body part. */
    shape?: string | null
    /** Which body bundle, for a limb that has no shape of its own. */
    bundle_key?: string | null
  }
  /**
   * Draw the whole body in this item's bundle rather than its one limb.
   *
   * On by the shop, off by the wardrobe. Staw: "on the catalog it shows
   * the whole body bundle like on roblox", and on the avatar page "its
   * per LIMB, like for right leg theres all of your right legs".
   */
  wholeBundle?: boolean
  /**
   * The card this caller has already worked out.
   *
   * For anything that resolved it before asking - a profile's worn pieces
   * carry `cardUrl` out of `buildLook` - so the saved card is used rather
   * than worked out a second time from fields this caller does not have.
   * Null is an answer: it means there is no card, and the mannequin is
   * drawn, which is what null means everywhere else here.
   */
  saved?: string | null
  className?: string
  alt?: string
}) {
  const saved = given !== undefined ? given : cardFor(item)
  const [made, setMade] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  /*
   * A saved card whose address is dead. Staw: "theres images that dont
   * load". An `<img>` with a src it cannot fetch draws the browser's torn
   * shards, which is a drawing nobody chose - so a load failure falls back to
   * the one `Missing` mark the rest of the site uses, and the thing gets
   * redrawn here from its model if it has one. Reset per item, so one dead
   * card does not mark the next one broken.
   */
  const [broke, setBroke] = useState(false)
  useEffect(() => { setBroke(false) }, [item.id, saved])

  /*
   * Nothing is drawn until it is nearly on screen.
   *
   * Staw: "i hate that it takes a couple of seconds to load". The saved
   * cards were already lazy - that is what `loading="lazy"` on an `<img>`
   * is for - but a card this component has to *draw* was asked for the
   * moment it mounted, visible or not. A Catalog page is sixty tiles and
   * eight of them are on screen, so the eight somebody is actually looking
   * at queued behind fifty-two they are not, each one a WebGL context.
   *
   * The same observer the shelf itself pages with, at the same 600px, so a
   * tile is drawn before it is scrolled to rather than as it arrives.
   */
  const box = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (near) return
    const mark = box.current
    /* No observer, no element: draw rather than never draw. A browser
       without IntersectionObserver gets what it used to get. */
    if (!mark || typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const eye = new IntersectionObserver((seen) => {
      if (seen.some((one) => one.isIntersecting)) setNear(true)
    }, { rootMargin: '600px' })
    eye.observe(mark)
    return () => eye.disconnect()
  }, [near])

  useEffect(() => {
    // Draw it ourselves when there is no saved card, or the saved one is dead.
    if (saved && !broke) return
    if (!near) return
    let live = true
    void wornCard(item, wholeBundle).then((url) => {
      if (!live) return
      setMade(url)
      setTried(true)
    })
    return () => { live = false }
  }, [saved, broke, item.id, near, wholeBundle])

  const picture = (saved && !broke ? saved : null) ?? made
  if (picture) {
    return (
      <span ref={box} className="block h-full w-full">
        <img
          src={picture}
          alt={alt ?? ''}
          loading="lazy"
          draggable={false}
          onError={() => setBroke(true)}
          className={cn('h-full w-full object-contain', className)}
        />
      </span>
    )
  }

  /*
   * Drawing and failing are the same mark now. Staw: "for when an image is
   * loading or doesnt load, use the image we use for image not loading".
   * A quiet square while it drew and the torn mark after were two drawings
   * for one absence, and the swap between them read as something breaking.
   */
  return (
    <span ref={box} className="block h-full w-full">
      <Missing why={tried ? undefined : undefined} className={className} />
    </span>
  )
}
