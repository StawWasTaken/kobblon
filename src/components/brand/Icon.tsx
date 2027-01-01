import { useEffect, useState } from 'react'
import { asset } from '@/lib/asset'
import { cn } from '@/lib/cn'

/**
 * Kobblon's own icons.
 *
 * Staw drew these and uploaded them, and they arrived in two folders at the
 * repository root called `F-icons` and `workspace icons` - a space in a
 * served path, a name nothing explains, and nothing under `public/`, so none
 * of them were reachable from the site at all. They live at
 * `public/icons/ui` and `public/icons/workspace` now, and this is the one
 * place that knows their names.
 *
 * Why a registry rather than writing the path at each call: a typo in a path
 * is a picture that silently does not load, and there are fifty-eight of
 * them. A name that does not exist here is a build error instead.
 *
 * They are pictures and not glyphs, which has one consequence worth saying
 * out loud: they carry their own colours. `tone` exists for the places that
 * need one to match the text it sits beside - it paints the icon as a mask,
 * so the shape is kept and the colour is the one asked for. Left out, the
 * icon is drawn as Staw drew it.
 */

/** Everything in `public/icons/ui`. */
export const UI_ICONS = [
  'add-user', 'admin', 'announcement', 'assets', 'avatar', 'brix', 'broken-image',
  'chatbubble',
  'check-user', 'checkmark', 'circle-user', 'click', 'clock-user',
  'cross-user', 'discount',
  'favourite-stroke', 'favourite', 'gear', 'gif', 'heart-user', 'laurel-quest-stroke',
  'laurel-quest', 'microphone', 'mute-microphone', 'notification', 'people',
  'reaction-angry', 'reaction-fire', 'reaction-happy-grin', 'reaction-heart-eyes',
  'reaction-heart',
  'reaction-laugh', 'reaction-sad', 'reaction-shocked', 'reaction-skull',
  'klub', 'klub-badge', 'badge',
  /* Staw's own sticker mark: a peeling square with a face on it. The
     sticker button wore the first sticker in the list, which made the
     control change its picture depending on what was in the drawer. */
  'sticker',
  /* Staw's own Flicks mark, for the feed of pictures and clips people
     took in a World. The Font Awesome film strip stays behind it as the
     fallback, the way every other one of his marks is set up. */
  'flicks',
  'reaction-smile', 'reaction-sunglasses', 'reaction-winky-grin',
  'remove-user', 'report',
  /* Somebody with no account yet. A guest is a person on Kobblon who has
     not signed up, so the mark is a person with the face left blank
     rather than a different creature. */
  'guest',
  /* A person with the Klub mark beside them: somebody who has Klub, as
     opposed to `klub` and `klub-badge` which are the thing itself. */
  'klubmember',
  /* A person with a play mark beside them. `playing` is the same idea for
     a crowd in a World; this one is for a single person. */
  'play-user',
  /* Staw's own: a face with a plus beside it. The one mark for "add a
     reaction", wherever reactions are added - posts, announcements, a
     World, a thought. */
  'add-reaction',
  /* Somebody with a play mark beside them: people in a World right now, as
     opposed to people who have been in it, which is the eye. */
  'playing',
  /* Staw's own: two people with a play mark beside them. A party is people
     who are going somewhere together, which is exactly that drawing. */
  'party',
  /* A page with a magnifying glass over it: what an overview is, here and
     anywhere else one turns up. Staw drew it for the Creator Hub's front
     page and the rule is general - every overview wears this. */
  'overview',
  'search-user', 'send', 'thumbs-down-stroke',
  'thumbs-down', 'thumbs-up-stroke', 'thumbs-up', 'user', 'users', 'voice-user',
  /*
   * The Workspace itself: the Kobblon K holding a hammer.
   *
   * It is the mark for leaving the website and opening the desktop
   * application - "Edit in the Workspace" on a World, "Open in the
   * Workspace" on a build. A `ui` drawing and not a `workspace/` one,
   * even though it is named after the application, because the
   * `workspace/` folder is kinds of thing *inside* a World and this is
   * the application you open. It is a flat white mask like the rest of
   * this folder, so it takes the colour of whatever it sits in.
   */
  'workspace',
  /*
   * Staw's own drawing of an asset, added for the boards.
   */
  /*
   * Staw's own, drawn for the Catalog shelves: a pair of trousers and a
   * figure for body parts. Font Awesome's free set has no trousers at all -
   * the shelf wore a running person, then a pair of socks - and its body
   * marks are all people rather than parts. Ours say the thing.
   */
  'pants', 'body',
] as const

/**
 * Everything in `public/icons/workspace`.
 *
 * Drawn for the Workspace, and the website uses the ones that mean something
 * here too - a Decal in Create is the same thing as a Decal in the
 * Workspace, and two drawings of it would be two ideas of what it is.
 */
/*
 * Staw's set, redrawn in the forge red, landed from their round 118.
 *
 * Every one of the fifteen that were here before is a new drawing - we
 * hashed them, not one file matched. The rest are services and script
 * kinds the engine does not have yet; the applications session asked
 * for them anyway, because the alternative is thirteen drawings sitting
 * on a disk until the engine catches up, which is how art gets lost.
 *
 * `light` and `lighting` are the same drawing. Their read was that a
 * Point light and the Lighting service are different things and `light`
 * should stay; Staw's answer was that they are the same, so the one
 * file is served under both names and their Explorer keeps an icon on
 * Point light nodes with nothing to change.
 *
 * The four `menu_*` tools are deliberately not here. They are buttons
 * on the editor's ribbon rather than kinds of thing in a World, and
 * they live in `packages/shell/tools` on the applications side.
 *
 * This list is the only written-down record of what the folder holds,
 * so a name here with no file behind it is a broken image that the type
 * would happily let anybody reference. Names and files land together.
 */
export const WORKSPACE_ICONS = [
  'astralsettings', 'chatservice', 'cylinder', 'decal', 'group', 'light',
  'lighting', 'localscript', 'materialstorage', 'meshpart',
  'modulescript', 'part', 'players', 'script', 'serverscriptservice',
  'serverstorage', 'sky', 'sound', 'soundservice', 'spawn', 'sphere',
  'startergui', 'starterpack', 'starterplayer', 'starterteams', 'texture',
  'truss', 'wedge', 'world',
] as const

export type UiIcon = (typeof UI_ICONS)[number]
export type WorkspaceIcon = (typeof WORKSPACE_ICONS)[number]
export type KobIcon = UiIcon | `workspace/${WorkspaceIcon}`

/** Where one lives, which is the only place this is written down. */
/**
 * The default size, for whichever axis the caller did not name.
 *
 * The default is `h-[1em] w-[1em]`, and Tailwind emits arbitrary values
 * after the scale ones - so `h-9` passed in sat *earlier* in the stylesheet
 * and lost to it. Every icon on the site that asked for a size was drawn at
 * one line of text instead, which reads as "the icons are small" rather than
 * as a bug, and that is how it survived. `cn` here joins classes, it does
 * not merge them, so the default is left off instead.
 *
 * Per axis, and that part is not a detail: dropping both the moment either
 * one was named is what made the sidebar's icons disappear. They pass
 * `w-5` and nothing else, so they had a width, no height, and nothing to
 * paint a mask onto.
 */
function missingSize(className?: string) {
  const says = (axis: string) =>
    !!className && new RegExp(`(^|\\s)(${axis}|size)-`).test(className)

  /*
   * An aspect ratio counts as having said it.
   *
   * These paint as a mask on an **empty span**, so unlike an `<svg>`
   * they have no intrinsic size and something must give them one.
   * That default is right, but it used to land even when the caller
   * had set a width and an `aspect-` to derive the height from - and
   * `h-[1em]` wins against `aspect-square`, because a ratio only
   * applies to an axis that is still auto.
   *
   * The sound page asked for 38% of a square and got 117 by 16: the
   * note was there every time Staw said it was missing. Nothing about
   * the call site looked wrong, which is the part worth remembering.
   */
  const ratio = !!className && /(^|\s)aspect-/.test(className)
  return cn(
    !says('h') && !(ratio && says('w')) && 'h-[1em]',
    !says('w') && !(ratio && says('h')) && 'w-[1em]',
  )
}

export function iconUrl(name: KobIcon) {
  return asset(`/icons/${name.startsWith('workspace/') ? name : `ui/${name}`}.png`)
}

/**
 * The bits of a face that are not the face's colour.
 *
 * Staw: red in the eyes of the heart-eyes one, a pink tongue on the winky
 * one. Both are a problem at first glance, because these icons are one
 * silhouette and a mask takes one colour - the hearts are holes in the
 * face and the tongue is an island inside the mouth, neither is a shape
 * that can be addressed.
 *
 * So they were cut out of the originals into masks of their own, by what
 * they actually are in the picture: the hearts are the two enclosed holes
 * at eye height, the tongue is the one white island that is not joined to
 * the rest. Found rather than traced, which is why they line up exactly -
 * nothing was drawn twice.
 *
 * They are painted on top, and only when the face is being painted its own
 * colour. An unpressed face takes the colour of the sentence around it and
 * a red eye in a grey face is one detail shouting in a quiet row.
 */
/*
 * The blue the tears are, taken off Staw's own drawings of the redrawn
 * joy and sad faces rather than picked: he painted them #5DADEC and
 * #5CA7E0, which are the same blue to anybody looking at a 20px face, so
 * they are one value here. One set, one blue.
 */
const TEAR_BLUE = '#5DADEC'

/*
 * The holes in a face, filled.
 *
 * A reaction is one silhouette painted through a mask, so the mouth and the
 * eyes are whatever is behind the icon - black on a card, white on paper,
 * and on white it falls apart. Staw: "i want that the reactions ... have
 * their mouth, or other holes filled with the kobblon black colour".
 *
 * So each face has a companion mask holding its outer boundary filled
 * (`tools/icons/fill-reaction-holes.py`), painted in Kobblon's black under
 * the face itself. The flame is left out: one colour, no holes.
 */
const HOLES = new Set<string>([
  'reaction-smile', 'reaction-laugh', 'reaction-happy-grin', 'reaction-winky-grin',
  'reaction-heart-eyes', 'reaction-sunglasses', 'reaction-shocked', 'reaction-sad',
  'reaction-angry', 'reaction-skull',
  /*
   * Not the heart. Staw drew his own and it is one solid shape that runs
   * to the edge of its own picture - so the flood fill that finds an
   * enclosed background finds nothing to get around, calls the whole heart
   * an interior, and paints it Kobblon black over the red. A shape with no
   * hole in it does not belong on this list.
   */
])

const DETAILS: Partial<Record<UiIcon, { part: string; colour: string }[]>> = {
  'reaction-heart-eyes': [{ part: 'reaction-heart-eyes-eyes', colour: '#DF1F2D' }],
  'reaction-winky-grin': [{ part: 'reaction-winky-grin-tongue', colour: '#FF6F9C' }],
  /*
   * Tears, which were not in the drawings at all - Staw: "update the sad &
   * laughing reactions ... you gonna do that for the tears too". So they
   * are drawn rather than cut out, in `tools/icons/draw-reaction-details.py`,
   * and drawn as their own files so his faces are untouched and the tears
   * can be their own colour while the face stays yellow.
   */
  'reaction-sad': [{ part: 'reaction-sad-tears', colour: TEAR_BLUE }],
  'reaction-laugh': [{ part: 'reaction-laugh-tears', colour: TEAR_BLUE }],
}

/**
 * The Workspace marks that are a silhouette rather than a picture.
 *
 * Staw drew Spawn as black on transparent - "default black, you can use
 * colour overlays to change it" - where the other fifteen are coloured
 * drawings. Drawn as it is, on a dark panel, it is a black shape on a
 * black background: there, correct, and invisible. So it takes the
 * colour of the text around it unless a caller says otherwise, which is
 * what every other flat drawing on the platform does, and the mask keeps
 * the hole in the middle a hole.
 */
const FLAT_MARKS = new Set<string>(['workspace/spawn'])


/**
 * A mask that is not painted until the browser has the picture.
 *
 * A masked span with its fill already set and its mask still downloading
 * is **a solid rectangle of that colour**, because an unresolved mask
 * masks nothing. On a fast local server nobody ever sees it; over the
 * network it is a flash, and if the request fails it never goes away.
 * Staw saw it on the live About page: a red rounded square behind the
 * heart-eyes face, which is the hearts layer painted without its mask.
 *
 * So each layer waits for its own image. The face underneath carries the
 * shape, so a detail arriving a moment later reads as the face filling in
 * rather than as a square appearing.
 */
function useMaskReady(url: string) {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(false)
    let wanted = true
    const picture = new Image()
    picture.onload = () => { if (wanted) setReady(true) }
    /* A mask that will never arrive is left unpainted rather than drawn as
       a block: a missing eye is a face, a red square is a bug. */
    picture.src = url
    /* Already in the cache: `onload` does not fire again for a complete
       image in some browsers, so the state is taken from the image. */
    if (picture.complete && picture.naturalWidth > 0) setReady(true)
    return () => { wanted = false }
  }, [url])

  return ready
}

/** One painted layer of an icon: a colour, through a mask, once it is here. */
function Layer({ url, colour, shrink }: {
  url: string
  colour: string
  /**
   * Draw this layer a touch smaller than the box.
   *
   * Only the fill behind a face wants it, and it wants it badly. The
   * fill is that face's whole silhouette painted in Kobblon black, and
   * the face is painted over it - but both are masks with soft edges, so
   * the black reaches a pixel or two past the yellow all the way round.
   * On a dark card that halo reads as a dark square drawn around the
   * sticker, which is what Staw kept pointing at. Pulled in by a couple
   * of percent the fill ends inside the face and the halo has nowhere to
   * show, while the mouth and the eyes - which are nowhere near the edge
   * - are still filled.
   */
  shrink?: boolean
}) {
  const ready = useMaskReady(url)
  return (
    <span
      aria-hidden
      className="absolute inset-0"
      style={{
        backgroundColor: ready ? colour : 'transparent',
        maskImage: `url(${url})`,
        WebkitMaskImage: `url(${url})`,
        maskSize: shrink ? '94%' : 'contain',
        WebkitMaskSize: shrink ? '94%' : 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
    />
  )
}

export function Icon({
  name, label, title, tone, style, className,
}: {
  name: KobIcon
  /**
   * Read out when the icon is the whole of the meaning. Left out, it is
   * hidden from a screen reader - which is right beside a word that already
   * says it, and wrong on its own.
   */
  label?: string
  /** The hover tooltip the browser draws, where a call site wants one. */
  title?: string
  /**
   * What colour to paint it.
   *
   * **`currentColor` by default, and that is the important part.** These
   * are white line art, so drawn as they are they vanish on a light
   * background - Staw, in capitals: "FOR THE BRIX YOU KEPT ITS WHITENESS
   * AND AGAINST WHITE BACKGROUND WE DONT SEE IT". Taking the colour of the
   * text they sit in is the only default that cannot do that, in either
   * theme, on any card.
   *
   * `tone={null}` draws the file as it is, colours and all. That is for
   * the ones that are pictures rather than glyphs: the Workspace's
   * coloured parts, and the reaction faces when they are meant to be
   * yellow rather than the colour of the sentence around them.
   */
  tone?: string | null
  style?: React.CSSProperties
  className?: string
}) {
  const url = iconUrl(name)
  const ready = useMaskReady(url)
  /*
   * Undefined means "nobody said", which is the case that was wrong.
   * `null` is somebody saying "as drawn", which is a different answer and
   * has to stay available.
   */
  const paint = tone === undefined
    /*
     * The Workspace's are pictures - a green cylinder, a red part - and
     * painting one flat would throw away the thing that tells them apart
     * at a glance. They are as drawn unless a caller asks otherwise.
     */
    ? (name.startsWith('workspace/') && !FLAT_MARKS.has(name) ? null : 'currentColor')
    : tone

  /*
   * Painted as a mask rather than tinted with a filter. A filter has to be
   * worked out per colour and comes out approximately right; a mask keeps
   * the shape exactly and takes any colour the design system has.
   */
  if (paint) {
    const details = paint === 'currentColor' ? undefined : DETAILS[name as UiIcon]
    const holes = paint === 'currentColor' ? false : HOLES.has(name)

    const face = (
      <span
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        title={title}
        className={cn('inline-block align-[-0.125em]', missingSize(className), className)}
        style={{
          ...style,
          /* Transparent until the mask is here, for the reason in
             `useMaskReady`: a fill with no mask is a rectangle. */
          backgroundColor: ready
            ? (paint === 'currentColor' ? 'currentColor' : paint)
            : 'transparent',
          maskImage: `url(${url})`,
          WebkitMaskImage: `url(${url})`,
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
        }}
      />
    )

    if (!details && !holes) return face

    return (
      <span
        className={cn('relative inline-block align-[-0.125em]', missingSize(className), className)}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        title={title}
        style={style}
      >
        {/* Kobblon's black behind the face, so a mouth is a mouth rather
            than a window onto the page. */}
        {holes && (
          <Layer
            url={asset(`/icons/ui/${name}-fill.png`)}
            colour="rgb(var(--art-ink))"
            shrink
          />
        )}

        {/*
          * The face itself, stretched to the wrapper rather than sized by
          * the class the caller passed - that class is on the wrapper now,
          * and sizing both would be the icon drawn at its own size inside
          * a box of the asked-for one.
          */}
        <Layer url={url} colour={paint} />
        {(details ?? []).map((one) => (
          <Layer
            key={one.part}
            url={asset(`/icons/ui/${one.part}.png`)}
            colour={one.colour}
          />
        ))}
      </span>
    )
  }

  return (
    <img
      src={url}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      title={title}
      style={style}
      draggable={false}
      className={cn('inline-block select-none align-[-0.125em] object-contain', missingSize(className), className)}
    />
  )
}
