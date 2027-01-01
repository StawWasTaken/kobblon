/*
 * Your avatar: the body is the page, and the wardrobe stands beside it.
 *
 * Staw asked for a complete redesign - "i want it to look the best possible,
 * with the most useful features possible, and keep it as unique as possible
 * from roblox" - and the honest problem with what was here is that it was
 * Roblox's shape: a stamp of your avatar in the corner, tabs across the top
 * of a grid, and the grid doing all the talking.
 *
 * So it is turned inside out. The body is the biggest thing on the screen
 * and it stays that way; the drawers are a rail of icons down the side
 * rather than a row of words above a grid; and the things you own are a
 * panel beside the body rather than the page the body sits on. Under the
 * figure is the one row that was missing: what you have on, as pictures,
 * each with a cross - the list of names it replaces was the only place on
 * this page you had to read rather than look.
 *
 * The four buttons over the stage are the useful part, and none of them are
 * decoration:
 *
 *   Undress   everything off in one press, which took eleven before.
 *   Shuffle   one thing per socket, at random, out of what you own. It is
 *             the fastest way to find out you own something you forgot.
 *   Keep      save what you have on as an outfit, without leaving the body.
 *   Redraw    take the profile picture again, for when one did not draw.
 *
 * What is drawn is `AvatarStage`, the same component a profile and a profile
 * picture use. Not a preview of what everybody else will see - the thing
 * everybody else sees.
 */
import { Pages } from '@/components/ui/Pages'
import { usePaged } from '@/hooks/usePaged'
import { useEffect, useMemo, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import {
  faShirt, faStore, faXmark, faFaceSmile, faHatCowboy, faPalette, faFolder, faArrowsRotate,
  faEyeDropper,
  faPersonRays,
  faCircleNotch, faCheck, faPlus, faShuffle, faCamera, faMagnifyingGlass,
  faEraser, faBookmark, faImage, faCube, faClock,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Slab } from '@/components/ui/Slab'
import { Input } from '@/components/ui/Input'
import { Dialog } from '@/components/ui/Dialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { Tooltip } from '@/components/ui/Tooltip'
import { useToast } from '@/components/ui/Toast'
import { Icon } from '@/components/brand/Icon'
import { AvatarStage, type AvatarLook } from '@/components/avatar/AvatarStage'
import { ViewSwitch } from '@/components/avatar/ViewSwitch'
import { Tabs } from '@/components/ui/Tabs'
import { ColourPicker } from '@/components/ui/ColourPicker'
import { useFlatPicture } from '@/components/avatar/useFlatPicture'
import type { PortraitLook } from '@/lib/portrait'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  wornBy, getBody, myAvatarItems, wearAvatarItem, takeOffItem, setBodyColours,
  catalogUrl, assetUrl, refreshPortrait, saveOutfit,
} from '@/lib/api'
import { K6_PARTS } from '@/engine'
import type { AvatarItem, AvatarPiece, AvatarSlot } from '@/types/db'
import type { K6Part } from '@/engine'
import { forgetHeadshot } from '@/lib/headshots'
import { Outfits } from '@/components/avatar/Outfits'
import { Recommended } from '@/components/catalog/Recommended'
import { avatarKindLabels } from '@/lib/kinds'
import { WornPicture } from '@/components/catalog/WornPicture'
import { cn } from '@/lib/cn'
import { BodyPicker, readsAsBare } from '@/components/avatar/BodyPicker'
import { Studio } from '@/components/avatar/Studio'

/** The drawers, in the order somebody opens them. */
const DRAWERS = [
  { id: 'clothing', label: 'Clothing', icon: faShirt },
  /*
   * "Accessories" does not fit a tile and truncating it mid-word is what
   * made the rail look cheap, so the tile says the short one and the
   * tooltip and the heading say the whole word.
   */
  { id: 'accessories', label: 'Accessories', short: 'Extras', icon: faHatCowboy },
  // Staw's own smiling face rather than Font Awesome's smiley.
  { id: 'face', label: 'Face', icon: faFaceSmile, ours: 'reaction-smile' as const },
  /*
   * The colours. It says "Skin" rather than "Body" now, because a body part
   * is a body thing too and one drawer called Body holding the colours and
   * not the parts is the sort of thing somebody looks at once and does not
   * look at twice. Staw: "i want a new category called body parts separate
   * from the skin colour & other categories".
   */
  { id: 'body', label: 'Skin', icon: faPalette },
  { id: 'bodyparts', label: 'Body parts', short: 'Parts', icon: faPersonRays, ours: 'body' as const },
  // Saved looks, which are not a kind of thing you own but a way of putting
  // the things you own back on.
  { id: 'outfits', label: 'Outfits', icon: faFolder, ours: 'avatar' as const },
] as const

type Drawer = (typeof DRAWERS)[number]['id']

/** The six slots a body is made of. */
const BODY_SLOTS: AvatarSlot[] = [
  'head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg',
]

/**
 * The sub-divisions inside a drawer.
 *
 * Staw: "id like multiple subdivisions for clothing: shirts, trousers,
 * tdecals / then later we'll separate acessories with hats, front
 * accessories, back accessories, etc (unless you can do it now properly)".
 *
 * It can be done now properly, because the wardrobe already stores a slot
 * on every item and the slots are exactly the divisions he is describing.
 * Nothing is guessed from a name; `Everything` is first so the drawer
 * opens the way it always did.
 *
 * A division with nothing in it is not drawn. A row of empty categories is
 * a wardrobe telling somebody about the shape of the database.
 */
const PARTS: Partial<Record<Drawer, {
  id: string; label: string; slots: AvatarSlot[]
  /** One card per bundle rather than one per limb. */
  whole?: boolean
}[]>> = {
  clothing: [
    { id: 'shirt', label: 'Shirts', slots: ['shirt'] },
    { id: 'trousers', label: 'Trousers', slots: ['trousers'] },
    { id: 'tdecal', label: 'T-decals', slots: ['tdecal'] },
  ],
  /*
   * Staw: "its per LIMB, like for right leg theres all of your right
   * legs". A body is six slots and you swap one at a time, so the
   * drawer divides the way the body does.
   */
  bodyparts: [
    /*
     * Staw: "make that they appear as body bundles (so all together into
     * one item ... like on roblox)". Six limbs of Kobbert next to six of
     * Kobella is twelve tiles of the same two bodies.
     *
     * So Bodies is one tile per bundle, and the six limb divisions below
     * it stay exactly as they were, because swapping one arm is the
     * thing he asked these drawers for in the first place. Both, the way
     * Roblox has bundles and parts.
     */
    { id: 'bundles', label: 'Bodies', slots: BODY_SLOTS, whole: true },
    { id: 'head', label: 'Heads', slots: ['head'] },
    { id: 'torso', label: 'Torsos', slots: ['torso'] },
    { id: 'left_arm', label: 'Left arms', slots: ['left_arm'] },
    { id: 'right_arm', label: 'Right arms', slots: ['right_arm'] },
    { id: 'left_leg', label: 'Left legs', slots: ['left_leg'] },
    { id: 'right_leg', label: 'Right legs', slots: ['right_leg'] },
  ],
  accessories: [
    { id: 'hat', label: 'Hats', slots: ['hat'] },
    { id: 'hair', label: 'Hair', slots: ['hair'] },
    { id: 'front', label: 'Front', slots: ['front'] },
    { id: 'back', label: 'Back', slots: ['back'] },
    { id: 'neck', label: 'Neck', slots: ['neck'] },
    { id: 'waist', label: 'Waist', slots: ['waist'] },
    { id: 'hands', label: 'Hands', slots: ['leftHand', 'rightHand'] },
  ],
}

/** Which drawer each kind of thing lives in. */
const DRAWER_OF: Record<string, Drawer> = {
  shirt: 'clothing', trousers: 'clothing', tdecal: 'clothing',
  accessory: 'accessories', hair: 'accessories', face: 'face',
  bodypart: 'bodyparts',
}

/**
 * The colours a body starts with, and a shelf of ones to choose from.
 *
 * A short list rather than a colour wheel: every avatar on Kobblon being
 * one of thirty colours is a look, and every avatar being any of sixteen
 * million is a muddle. Staw can lengthen it; nobody has to maintain a
 * picker.
 */
/*
 * Staw's five, and only these: "you keep everything except the colours of
 * the skin section and replace them by the new ones". The row they replace
 * was a yellow ramp of my own picking and read as six shades of one person.
 */
const SKIN = ['#53463e', '#87674f', '#b39b8b', '#d29a72', '#ebb591']
/*
 * Three shelves rather than one row of sixteen.
 *
 * Staw asked for "a bit more colours", and the answer to that is not a
 * longer row - a row of forty is a row nobody scans. Grouped by what they
 * are for, because somebody choosing a colour is usually choosing a mood
 * first and a hue second.
 */
const BRIGHT = [
  '#1b34e8', '#3a50ff', '#4f8cff', '#00c2d6', '#1cae71', '#25d68c',
  '#8ee34a', '#e8c91b', '#ffb020', '#ff8a1b', '#ff0033', '#ff4d7e',
  '#d74bd6', '#9b1be8', '#6b4bff',
]

const QUIET = [
  '#f4f6ff', '#dfe3ef', '#c9cedb', '#a7aec0', '#8d95a6', '#6b7488',
  '#c7b9a3', '#a8907a', '#8a5230', '#5e3620', '#7f8f6b', '#5c6e58',
]

/*
 * Deep, and not black. Staw: "dont put real black into the skin colours" -
 * and he is right about what it does, which is nothing: a part at #000000
 * takes no light at all, so it reads as a hole in the body rather than as
 * a dark leg. The darkest here still has a colour in it.
 */
const DARK = [
  '#4a5166', '#363c50', '#2a2f45', '#1c2033', '#171a26', '#0d1349',
  '#1a1420', '#241c16',
]

/*
 * A new body's colours, and the skin on it is one of the five above rather
 * than a colour the shelf no longer offers: a default nobody can choose
 * again is a body you cannot put back the way you found it.
 */
const DEFAULT_BODY: Record<string, string> = {
  Head: '#ebb591', Torso: '#1b34e8', LeftArm: '#ebb591',
  RightArm: '#ebb591', LeftLeg: '#2a2f45', RightLeg: '#2a2f45',
}

const PART_LABELS: Record<K6Part, string> = {
  Head: 'Head', Torso: 'Torso', LeftArm: 'Left arm',
  RightArm: 'Right arm', LeftLeg: 'Left leg', RightLeg: 'Right leg',
}

export default function MyAvatar() {
  useTitle('My Avatar')
  const { profile, refreshProfile } = useAuth()
  const say = useToast()

  const [drawer, setDrawer] = useState<Drawer>('clothing')
  const [term, setTerm] = useState('')
  /** Which sub-division of the open drawer, or null for all of it. */
  const [part, setPart] = useState<string | null>(null)
  const [keeping, setKeeping] = useState(false)
  /** Which way the body is being looked at: in three dimensions, or flat. */
  /*
   * Flat first. Staw: "i want it to actually be displaying 2d by default
   * (basically like other avatar items)". Everything else you own is a
   * picture, so the body is one too until somebody asks to turn it.
   */
  const [mode, setMode] = useState<'picture' | 'body'>('picture')
  /*
   * What the stage is drawn under.
   *
   * A mesh or a texture that did not arrive leaves a piece missing, and
   * nothing on the page asks for it again - the stage has already decided
   * what it has. Bumping this builds the stage afresh, which is the only
   * honest way to offer a redraw: Staw asked for the same line the
   * Workspace has, "Avatar isn't loading correctly? Redraw".
   */
  const [drawnAs, setDrawnAs] = useState(0)
  const [outfitName, setOutfitName] = useState('')
  /*
   * Which parts a swatch would paint. More than one, because "both arms"
   * is one thought and used to be two trips through the colours.
   */
  const [parts, setParts] = useState<K6Part[]>([])
  /*
   * The colours are a popup now, opened by the part you pressed.
   *
   * Staw: "i want the body colours to be like polytoria; like u click on
   * the body part then the thing appears". The shelves used to live beside
   * the figure, dimmed until something was chosen, which made two thirds of
   * the panel a thing to ignore. Press a leg, the colours come to you.
   */
  const [painting, setPainting] = useState(false)
  const [custom, setCustom] = useState('#ffffff')
  const [picked, setPicked] = useState<'preset' | 'custom'>('preset')
  const [busy, setBusy] = useState<string | null>(null)

  const worn = useAsync(
    async () => (profile ? wornBy(profile.id) : []),
    [profile?.id],
  )
  /*
   * Which bundle fills each limb, asked of the server rather than worked
   * out from `worn` here. A limb can be worn and taken down, sold off or
   * pulled back into an unreleased bundle, and every one of those leaves
   * a worn row that reads fine and must not be drawn. `body_of` answers
   * all six or none, and null means Kobbert, which is also what the rig
   * falls back to.
   */
  const bundles = useAsync(
    async () => (profile ? await getBody(profile.id) : null),
    [profile?.id],
  )
  const owned = useAsync(
    async () => (profile ? myAvatarItems() : []),
    [profile?.id],
  )

  /*
   * What the stage is handed, built from what the server says rather than
   * from what this page thinks it just did. Every change reloads, so the
   * body on screen is the body in the database - which is the difference
   * between a page that shows your avatar and a page that shows its own
   * idea of it.
   */
  const look = useMemo<AvatarLook>(() => {
    const pieces = (worn.data ?? [])
      .filter((p): p is AvatarPiece & { slot: string } => !!p.slot)
      .map((p) => ({
        slot: p.slot,
        itemId: p.item_id,
        kind: p.kind ?? '',
        name: p.item_name,
        imageUrl: catalogUrl(p.image_path, p.image_bucket ?? undefined),
        meshUrl: null as string | null,
        meshFormat: p.mesh_format,
        textureUrl: null as string | null,
        /** A body part is a shape the engine builds, not an address to sign. */
        shape: p.shape ?? null,
        fit: p.fit ?? null,
      }))
    return {
      body: worn.data?.[0]?.body ?? DEFAULT_BODY,
      bundles: bundles.data ?? null,
      pieces,
    }
  }, [worn.data, bundles.data])

  /*
   * Models need signing for, which is a request each, so it happens after
   * the body is already on screen rather than holding it back. A person with
   * no accessories - most people - never waits for this at all.
   */
  const [models, setModels] = useState<Record<string, { mesh: string; skin: string | null }>>({})
  /*
   * `useEffect`, and it was `useMemo`. A memo runs for its value, so the
   * cleanup it returned was simply the memo's value and was never called:
   * `live` stayed true for ever and a signing that finished after this page
   * was gone still called `setModels`. The same family as everything else in
   * CLAUDE.md - a guard that exists, is checked, and is never turned off.
   */
  useEffect(() => {
    let live = true
    void (async () => {
      const wanted = (worn.data ?? []).filter((p) => p.mesh_path)
      for (const piece of wanted) {
        // Kept by item and not by slot. Two hats are two models, and a
        // record keyed by "hat" holds one of them - so the second hat was
        // drawn wearing the first one's mesh.
        if (!live || !piece.item_id || models[piece.item_id]) continue
        const [mesh, skin] = await Promise.all([
          assetUrl(piece.mesh_path!).catch(() => null),
          piece.texture_path ? assetUrl(piece.texture_path).catch(() => null) : null,
        ])
        if (live && mesh) setModels((had) => ({ ...had, [piece.item_id!]: { mesh, skin } }))
      }
    })()
    return () => { live = false }
  }, [worn.data])

  const dressed = useMemo<AvatarLook>(() => ({
    body: look.body,
    pieces: look.pieces.map((piece) => {
      const model = piece.itemId ? models[piece.itemId] : undefined
      return model ? { ...piece, meshUrl: model.mesh, textureUrl: model.skin } : piece
    }),
  }), [look, models])

  /*
   * The flat version, drawn only when somebody asks for it, and drawn from
   * the same look the stage is showing rather than from a second one this
   * page assembles.
   */
  const flat = useFlatPicture(dressed as unknown as PortraitLook, mode === 'picture')

  const after = async (what: string, doIt: () => Promise<void>) => {
    setBusy(what)
    try {
      await doIt()
      worn.reload()
      owned.reload()
      /*
       * The profile picture is this avatar's head, so it is taken again
       * whenever the avatar changes. Deliberately not awaited: it is a
       * render and an upload, and nobody should watch a spinner for a
       * picture of themselves they are not currently looking at.
       *
       * Nothing fails because of it either. A portrait that did not draw
       * leaves the one they had, which is out of date for a moment rather
       * than broken.
       */
      void takePortrait()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  /*
   * Read fresh rather than from what is on screen: this runs right after a
   * change, and the look held above is the one from before it. Asking the
   * server is the difference between a portrait of what somebody just did
   * and a portrait of what they had done before that.
   */
  const takePortrait = async () => {
    if (!profile) return

    /*
     * Whatever was drawn for them in this browser is wrong from this moment
     * on - it is the face from before they put the hat on. Forgotten here so
     * the next picture of them draws again, which matters most for the
     * account that has nothing stored at all and is being drawn on sight.
     */
    forgetHeadshot(profile.id)

    /*
     * The picture is taken from what the database says they are wearing, not
     * from a look this page builds. This page used to build one - leaving
     * out the mesh format and the placement - so the picture was a different
     * avatar from the one above it.
     */
    const drawn = await refreshPortrait(profile.id).catch(() => null)

    /*
     * Telling the rest of the site. The picture was being saved and nothing
     * on screen was being told, so every avatar - the top bar, the sidebar,
     * every comment - kept the old one until the page was reloaded. Which
     * read as "the picture does not update", and was really "the picture
     * updated and nobody said".
     */
    if (drawn) {
      await refreshProfile().catch(() => null)
      return
    }

    /*
     * And when it genuinely did not draw, that is said rather than
     * swallowed. It is cosmetic and nothing else fails because of it, but a
     * silent failure here is exactly what sent somebody looking for a bug in
     * the avatar.
     */
    say('Your picture could not be redrawn. Your avatar is saved.', 'info')
  }

  /*
   * Paints everything chosen in one go, and refuses the one body that reads
   * as nobody wearing anything.
   *
   * The refusal is said here so somebody hears it in the moment, and it is
   * said again in `set_body_colours`, where it is actually a rule. A page
   * that is the only thing stopping something is not stopping it.
   */
  const paint = (colour: string): boolean => {
    if (!parts.length) return false
    const next = { ...(look.body ?? DEFAULT_BODY) }
    for (const which of parts) next[which] = colour
    /*
     * Trousers on means any colour scheme, including one colour everywhere.
     *
     * 0127 made that the rule in the database and this page went on refusing
     * it anyway - the server had been corrected and the page in front of it
     * had not, so the feature was fixed and nobody could use it. A client
     * check that is stricter than the server is a client check that is
     * wrong; this one now matches the rule exactly, and the server still has
     * the final say because a page is a suggestion.
     */
    if (readsAsBare(next) && !slotsOn.has('trousers')) {
      say('One colour from head to foot reads as wearing nothing. Put trousers on first, or keep a part different.', 'error')
      return false
    }
    void after('paint', () => setBodyColours(next))
    return true
  }

  /** Paint what is chosen, then put the popup away. */
  const dab = (colour: string) => {
    /* Only put the popup away if the paint was allowed. A refusal with the
       colours gone is a toast about a panel nobody can see. */
    if (paint(colour)) setPainting(false)
  }

  /** Take some parts and bring the colours up for them. */
  const open = (which: K6Part[]) => {
    setParts(which)
    setCustom(look.body?.[which[0]] ?? '#ffffff')
    setPicked('preset')
    setPainting(true)
  }

  /*
   * What is on, by item rather than by slot.
   *
   * It was a map of slot to item, which said what one slot held - and a
   * socket holds as many as somebody likes now, so that map answered the
   * wrong question and would have shown one of two hats as off while it was
   * on. The slots are kept separately for the one thing that is still about
   * slots: whether trousers are on.
   */
  const onNow = useMemo(
    () => new Set((worn.data ?? []).map((piece) => piece.item_id).filter(Boolean) as string[]),
    [worn.data],
  )
  const slotsOn = useMemo(
    () => new Set((worn.data ?? []).map((piece) => piece.slot).filter(Boolean) as string[]),
    [worn.data],
  )

  const wearing = (worn.data ?? []).filter((p) => p.slot && p.item_id)

  /** Everything you own that belongs in the open drawer, narrowed by the box. */
  /** Everything in the open drawer, before the divisions narrow it. */
  const drawerItems = (owned.data ?? []).filter((item) => DRAWER_OF[item.kind] === drawer)

  /*
   * Only the divisions that have something in them, with their counts, so
   * the row says what is there rather than what could be.
   */
  const divisions = (PARTS[drawer] ?? [])
    .map((one) => ({
      ...one,
      /*
       * What the chip will actually show when pressed, which for
       * Bodies is the bundles alone. It counted the same way before
       * and happened to be right only because the shelf dropped
       * everything keyless too; now that the default view keeps loose
       * limbs, the two have to be worked out the same way on purpose
       * rather than by coincidence.
       */
      how_many: one.whole
        ? new Set(drawerItems
            .filter((item) => item.bundle_key)
            .map((item) => item.bundle_key)).size
        : drawerItems.filter((item) => one.slots.includes(item.slot)).length,
    }))
    .filter((one) => one.how_many > 0)

  const open_part = divisions.find((one) => one.id === part) ?? null

  /*
   * A bundle is one tile, and the tile is its torso.
   *
   * The same choice 0426 made on the server for the shop, for the same
   * reason it gave: the torso is the limb Kobbert and Kobella actually
   * differ in, so picking any other one would show two tiles that are
   * the same picture. Falling back to whatever limb comes first keeps a
   * half-built bundle visible rather than silently dropping it.
   */
  const asBundles = (list: AvatarItem[], keepLoose: boolean) => {
    const byKey = new Map<string, AvatarItem>()
    /*
     * A limb that belongs to no bundle is its own tile.
     *
     * This used to `continue` past anything without a bundle_key, and
     * that is the "only one body shows" bug Staw has been looking at.
     *
     * Only two bundles exist: kobbert and kobella, six items each.
     * Every other body part in the database, 169 of them, has a null
     * key. So collapsing the drawer threw all of them away and drew
     * the one or two bundles the person owned. Somebody with Kobbert
     * and a shelf of arms and legs saw a single tile and concluded
     * their wardrobe had eaten everything.
     *
     * The guard above was meant to stop exactly this. It asks
     * `drawerItems.some(...)`, so one keyed item anywhere turns the
     * collapse on for all of them, and the comment next to it worried
     * about the case where NOTHING has a key while the real case is
     * the mixture. A guard that exists, is deliberate, and watches the
     * wrong event, which is the second trap in CLAUDE.md.
     *
     * Keyless items keep their own identity rather than being dropped
     * or lumped together, so the drawer shows two bundles and then
     * every loose limb after them.
     *
     * `keepLoose` is off for the Bodies chip, which means bodies and
     * should not list single arms, and on for the drawer's own default
     * view, which means everything. That difference is the whole
     * reason the chip exists next to the limb chips.
     */
    const loose: AvatarItem[] = []
    for (const item of list) {
      const key = item.bundle_key
      if (!key) { loose.push(item); continue }
      const have = byKey.get(key)
      if (!have || (item.slot === 'torso' && have.slot !== 'torso')) byKey.set(key, item)
    }
    return keepLoose ? [...byKey.values(), ...loose] : [...byKey.values()]
  }

  /*
   * Everything in the body drawer collapses too, not only the Bodies
   * division. Opening a drawer to the twelve tiles he complained about
   * and finding the bundles behind a chip would be answering half of it.
   */
  /*
   * And only once the server is actually sending bundle keys.
   *
   * `my_avatar_items` gained `bundle_key` in 0427. Before that every
   * key was undefined, so collapsing would have emptied the drawer.
   *
   * `some` is the right test now that `asBundles` keeps keyless items:
   * it asks whether collapsing is worth doing at all, and nothing is
   * lost when the answer is yes for only part of the shelf. It was the
   * wrong test while keyless items were dropped, because one keyed
   * item turned the collapse on for a shelf that was mostly keyless.
   * Said here because the two lines only make sense together.
   */
  const haveKeys = drawerItems.some((item) => item.bundle_key)
  const whole = drawer === 'bodyparts' && haveKeys && (open_part?.whole ?? !open_part)

  const shelf = (whole
    ? asBundles(drawerItems, !open_part)
    : drawerItems.filter((item) => !open_part || open_part.slots.includes(item.slot)))
    .filter((item) => !term.trim()
      || item.name.toLowerCase().includes(term.trim().toLowerCase()))

  /*
   * Pages in the drawer.
   *
   * Somebody with three hundred hats had three hundred tiles under the
   * body, and the body is the thing you came to look at. Twenty-four a
   * page keeps the drawer a drawer.
   */
  const paged = usePaged(shelf, 24)

  /** How many things each drawer holds, for the number on the rail. */
  const counts = useMemo(() => {
    const all: Partial<Record<Drawer, number>> = {}
    for (const item of owned.data ?? []) {
      const which = DRAWER_OF[item.kind]
      if (which) all[which] = (all[which] ?? 0) + 1
    }
    return all
  }, [owned.data])

  /** Everything off, in one press. It was eleven. */
  const undress = () => void after('undress', async () => {
    for (const piece of wearing) await takeOffItem(piece.item_id!)
  })

  /**
   * One thing per socket, at random, out of what you own.
   *
   * Grouped by slot and one picked from each, rather than picking items at
   * random and hoping: picking at random gives three hats and no trousers,
   * which is not an outfit, it is a bag.
   */
  const shuffle = () => void after('shuffle', async () => {
    const bySlot = new Map<string, AvatarItem[]>()
    for (const item of owned.data ?? []) {
      if (!item.slot) continue
      bySlot.set(item.slot, [...(bySlot.get(item.slot) ?? []), item])
    }
    if (!bySlot.size) throw new Error('There is nothing in your wardrobe to shuffle.')

    for (const piece of wearing) await takeOffItem(piece.item_id!)
    for (const [, options] of bySlot) {
      const picked = options[Math.floor(Math.random() * options.length)]
      await wearAvatarItem(picked.id)
    }
  })

  const keep = async () => {
    setBusy('keep')
    try {
      await saveOutfit(outfitName.trim(), null)
      say('Kept. It is in your outfits.', 'success')
      setOutfitName('')
      setKeeping(false)
      setDrawer('outfits')
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not save.', 'error')
    } finally {
      setBusy(null)
    }
  }

  if (!profile) return null

  return (
    <Page width="wide" className="space-y-5">
      <PageHeader
        tone="line"
        title="My Avatar"
        lead="Dress it up. Whatever you put on comes with you into every World!"
        icon={faShirt}
        actions={
          <>
            <Button to="/catalog" variant="subtle" icon={faStore}>The Catalog</Button>
            {!profile?.is_guest && (
              <Button to="/create/avatar" icon={faPlus}>Make something</Button>
            )}
          </>
        }
      />

      {/*
        * Two columns: the body, and everything that goes on it.
        *
        * It was three - a column of big square drawer tiles, the stage, the
        * wardrobe - and the rail was a sixth of the page spent on six
        * words. The drawers are a strip across the top of the wardrobe now,
        * which is where a console puts them, and the width that bought
        * pays for the grid underneath.
        *
        * The stage is capped rather than taking the slack: at full width it
        * was twice the wardrobe and the page read as one enormous avatar
        * with a list beside it.
        */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(20rem,34rem)_minmax(20rem,1fr)]">
        {/* ------------------------------------------------------- the body */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-20">
          {/*
            * Things sitting over the stage rather than stacked under it.
            *
            * Staw: "i also want stuff that can be a slightly over the avatar
            * area - so its aesthetic yk". A card with a hard rule across it
            * and a band of thumbnails underneath is a form. The same two
            * pieces floating over the lower edge of the picture is a place -
            * and it is the difference he means by making it look like a
            * game rather than a settings page.
            *
            * So the card does **not** clip: `overflow-hidden` here would saw
            * off the half of the Wearing panel that hangs below it, which is
            * the half that makes it read as floating. The padding at the
            * bottom is what the panel hangs into.
            */}
          {/*
            * The stage, and under it the bar.
            *
            * What was here floated two panels over the lower half of the
            * picture - the things you have on, and a column of tools - and
            * on a phone that is the bug Staw was sent: six things on at
            * fourteen pixels each wrap to two rows, and the body is behind
            * them. "I cant see my avatar."
            *
            * So nothing sits on the figure any more except the one small
            * switch that decides how the figure is drawn. What you have on
            * and what you can do to it are a bar under the viewport, the
            * way a console puts its controls under what you are looking
            * at - which is also the direction Staw wants this platform to
            * read in: Xbox and Steam, not a toybox.
            */}
          <div className="overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-card">
            <div className="relative">
              {/*
                * The whole frame is the viewport.
                *
                * Staw: "the avatar viewport isnt of the full area we can
                * see it". It was a square stage centred inside a wider
                * backdrop, so two strips of the picture were not the stage
                * at all - a drag there did nothing and the figure was
                * smaller than the room it was standing in. `fill` lets the
                * stage take the box; its camera already fits the body to
                * whatever aspect it is handed.
                */}
              {/* Portrait on a phone, landscape from `sm` up. A standing
                  figure in a 4:3 box on a 390px screen is a small figure
                  with air either side of it; the room a phone has is
                  vertical. */}
              {/* And never more than half the screen on a phone, so the
                  bar under it is on screen without scrolling: a viewport
                  you have to scroll past to reach its own controls is the
                  same bug in a politer shape. */}
              <Studio className="aspect-[3/4] max-h-[48svh] w-full sm:max-h-none sm:aspect-[4/3]">
                {worn.loading
                  ? <Skeleton className="h-full w-full" />
                  : (
                    <AvatarStage
                      key={drawnAs}
                      look={dressed}
                      handled
                      fill
                      turning={mode === 'body'}
                      className={cn('h-full w-full', mode === 'picture' && 'invisible')}
                    />
                  )}

                {/*
                  * Flat, when somebody asks for it: the same two-way switch
                  * the Catalog and the profile use. Drawn over the stage
                  * rather than instead of it, so turning 3D back on does
                  * not cost a second load of the body.
                  */}
                {/*
                  * The flat one is drawn into a square and the stage is
                  * 4:3, so `object-contain` on the frame fitted the picture
                  * to the frame's *height* - which made the flat body
                  * noticeably bigger than the live one and shifted it up.
                  * Pressing 2D should change how the body is drawn and
                  * nothing else about where it is. Contained in a square of
                  * the frame's height, it is the same body in the same
                  * place.
                  */}
                {mode === 'picture' && (
                  /*
                    * Room round the picture, and more of it at the bottom
                    * where the 2D/3D switch sits. The flat body was drawn
                    * edge to edge in the frame, so its feet met the bar
                    * under the stage and the switch lay across its shins -
                    * Staw: "make that the 2d image isnt cut by the ui".
                    */
                  <div className="absolute inset-0 grid place-items-center p-3 pb-14">
                    {flat
                      ? (
                        <img
                          src={flat}
                          alt=""
                          className="max-h-full max-w-full object-contain"
                        />
                      )
                      : <p className="text-sm text-muted">Drawing…</p>}
                  </div>
                )}

                <ViewSwitch
                  ways={[
                    { value: 'picture' as const, icon: faImage, label: '2D' },
                    { value: 'body' as const, icon: faCube, label: '3D' },
                  ]}
                  value={mode}
                  onChange={setMode}
                />
              </Studio>
            </div>

            {/*
              * The bar: what you have on, and what you can do to it.
              *
              * One row, under the picture and never over it. The things
              * you are wearing scroll sideways rather than wrapping, so
              * the bar is the same height with two things on and with
              * twelve - a panel that grows downwards as you dress is a
              * layout that moves while you use it.
              */}
            <div className="flex items-center gap-3 border-t-2 border-ink-line p-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-display text-tiny font-extrabold uppercase tracking-wider text-muted">
                    Wearing
                  </p>
                  {!!wearing.length && (
                    <span className="rounded-full bg-ink-hover px-1.5 py-0.5 text-mark font-extrabold leading-none text-white/50">
                      {wearing.length}
                    </span>
                  )}
                </div>

                {!wearing.length ? (
                  <p className="mt-1.5 text-xs text-muted">Nothing on.</p>
                ) : (
                  <ul className="mt-2 flex gap-2 overflow-x-auto pb-1 kob-scroll">
                    {/* Keyed by the item, because two hats are two rows and
                        a key of "hat" would make them one. The cross takes
                        that one off rather than emptying the socket. */}
                    {wearing.map((piece) => (
                      <li key={piece.item_id} className="shrink-0">
                        <Tooltip label={piece.item_name ?? 'Something'} side="top">
                          <button
                            type="button"
                            aria-label={`Take off ${piece.item_name ?? 'this'}`}
                            disabled={busy === `off:${piece.item_id}`}
                            onClick={() => void after(
                              `off:${piece.item_id}`,
                              () => takeOffItem(piece.item_id!),
                            )}
                            className="group relative grid h-12 w-12 place-items-center overflow-hidden kob-cut border-2 border-ink-line bg-media p-1 transition-colors hover:border-danger"
                          >
                            <WornPicture item={{ ...piece, id: piece.item_id ?? '' }} />
                            <span className="absolute inset-0 grid place-items-center bg-ink/75 opacity-0 transition-opacity group-hover:opacity-100">
                              <Glyph icon={faXmark} className="text-danger" />
                            </span>
                          </button>
                        </Tooltip>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* The four tools, at the end of the bar. They were a floating
                  column on the picture; a control that sits on top of the
                  thing it changes is a control somebody presses by
                  accident. */}
              <div className="flex shrink-0 items-center gap-1 self-start">
                <StageButton
                  label="Take everything off"
                  icon={faEraser}
                  busy={busy === 'undress'}
                  disabled={!wearing.length}
                  onClick={undress}
                />
                <StageButton
                  label="Shuffle what you own"
                  icon={faShuffle}
                  busy={busy === 'shuffle'}
                  disabled={!owned.data?.length}
                  onClick={shuffle}
                />
                <StageButton
                  label="Keep this as an outfit"
                  icon={faBookmark}
                  disabled={!wearing.length}
                  onClick={() => setKeeping(true)}
                />
                <StageButton
                  label="Take my picture again"
                  icon={faCamera}
                  busy={busy === 'portrait'}
                  onClick={() => void after('portrait', async () => {})}
                />
                {/* Redraw, as a tool rather than a row of its own.
                    Staw: "too much wordy". A whole strip under the stage
                    asking "Avatar isn't loading correctly?" is a question
                    the page puts to you every time you open it. */}
                <StageButton
                  label="Draw it again"
                  icon={faArrowsRotate}
                  busy={busy === 'redraw'}
                  onClick={() => void after('redraw', async () => {
                    setDrawnAs((was) => was + 1)
                  })}
                />
              </div>
            </div>

          </div>

        </div>

        {/* --------------------------------------------------- the wardrobe */}
        <div className="min-w-0 space-y-3">
        {/*
          * One box for the wardrobe, with the drawers on its own strip.
          *
          * Staw: "a layout that concentrates lots in a sort of stylish
          * way". It was a loose count and a search box floating over a
          * framed row of drawers over a framed row of divisions over the
          * grid: four things stacked, three of them frames. The drawers
          * are the box's strip, the search is the one control at the end
          * of it, and what is left is the grid.
          */}
        <Slab
          flush
          bodyClassName="p-3.5"
          tabs={
            <nav
              aria-label="What to change"
              className="-my-1 flex min-w-0 flex-1 gap-0.5 overflow-x-auto kob-scroll"
            >
              {DRAWERS.map((one) => (
                <button
                  key={one.id}
                  type="button"
                  onClick={() => { setDrawer(one.id); setTerm(''); setPart(null) }}
                  aria-current={drawer === one.id}
                  className={cn(
                    /*
                     * The tab system, which is what a row of tabs on
                     * Kobblon is: a two pixel edge underneath that is
                     * white where you are and nothing where you are
                     * not. These were filled blue pills, which is the
                     * look the side rails just gave up for the same
                     * reason - one site, one way of saying "you are
                     * here".
                     */
                    'flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 transition-colors',
                    drawer === one.id
                      ? 'border-white text-white'
                      : 'border-transparent text-white/50 hover:text-white',
                  )}
                >
                  <Glyph
                    icon={one.icon}
                    name={'ours' in one ? one.ours : undefined}
                    className={cn('text-xs', drawer === one.id ? 'text-white' : 'text-white/40')}
                  />
                  <span className="font-display text-xs font-extrabold">{one.label}</span>
                  {!!counts[one.id] && (
                    <span className={cn(
                      'text-mark font-bold leading-none tabular-nums',
                      drawer === one.id ? 'text-white/60' : 'text-white/30',
                    )}>
                      {counts[one.id]}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          }
          aside={drawer !== 'body' && drawer !== 'outfits' ? (
            <div className="w-[7.5rem] sm:w-[10rem]">
              <Input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search"
                icon={faMagnifyingGlass}
              />
            </div>
          ) : undefined}
        >
          {/*
            * The divisions, as chips under the heading. Only drawn when
            * there is more than one thing to choose between - a single
            * chip saying "Shirts" beside a heading saying "Clothing" is a
            * control with one setting, which is a label pretending to be
            * a control.
            */}
          {divisions.length > 1 && (
            /* No frame of its own: it is already inside the wardrobe's
               box, and a bordered bar inside a bordered box is two edges
               a hand's width apart. */
            <div className="-mt-0.5 mb-3 flex gap-1 overflow-x-auto border-b-2 border-ink-line pb-3 kob-scroll">
              <Chip on={!part} onPick={() => setPart(null)} count={drawerItems.length}>
                Everything
              </Chip>
              {divisions.map((one) => (
                <Chip
                  key={one.id}
                  on={part === one.id}
                  onPick={() => setPart(part === one.id ? null : one.id)}
                  count={one.how_many}
                >
                  {one.label}
                </Chip>
              ))}
            </div>
          )}

          {drawer === 'outfits' ? (
            /*
             * Wearing one reloads what is on, draws the portrait again and
             * leaves the person looking at themselves in it - the same
             * `after` every other change on this page goes through, so an
             * outfit cannot end up on the body without the picture catching
             * up.
             */
            <Outfits onWear={() => void after('outfit', async () => {})} />
          ) : drawer === 'body' ? (
            /*
             * The body, big, and the colours in a popup over it.
             *
             * Staw: "i want the body colours to be like polytoria; like u
             * click on the body part then the thing appears". The figure is
             * the whole panel now and the swatches are the answer to a
             * press, which is the order the job actually happens in. The
             * groups under it ("both arms") open the same popup with more
             * than one part held, because that is most of what anybody does.
             */
            <Card className="p-4">
              {/*
                * The body, and nothing else. The colours arrive when you
                * press a part, the way Staw's reference does it - so the
                * panel is one thing to point at instead of a figure with a
                * wall of swatches waiting beside it.
                */}
              <div className="mx-auto max-w-sm">
                <div className="kob-cut-lg border-2 border-ink-line bg-ink-raised p-5">
                  <BodyPicker
                    colours={look.body ?? DEFAULT_BODY}
                    chosen={parts}
                    className="mx-auto max-w-[15rem]"
                    /* One press, one part, colours up. Pressing the part
                       that is already chosen opens them again rather than
                       letting go of it, because the choice only lasts as
                       long as the popup now. */
                    onChoose={(one) => open([one])}
                  />
                </div>

                <p className="mt-4 text-center text-xs text-muted">
                  Press a part to colour it. Or do a few at once:
                </p>

                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  <Quick onPick={() => open([...K6_PARTS])}>All of it</Quick>
                  <Quick onPick={() => open(['LeftArm', 'RightArm'])}>Both arms</Quick>
                  <Quick onPick={() => open(['LeftLeg', 'RightLeg'])}>Both legs</Quick>
                  <Quick onPick={() => open(['LeftLeg', 'RightLeg', 'Torso'])}>Legs and torso</Quick>
                </div>
              </div>
            </Card>
          ) : owned.loading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 [&>*]:max-w-[11rem]">
              {Array.from({ length: 9 }, (_, i) => (
                <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />
              ))}
            </div>
          ) : !shelf.length ? (
            term.trim() ? (
              <p className="py-6 text-center text-sm text-muted">
                Nothing here called that.
              </p>
            ) : (
              /* The sunglasses rather than the lighthouse: an empty drawer
                 is not a search that failed, it is a wardrobe nobody has
                 put anything in yet. */
              <EmptyState
                mood="style"
                title="Nothing here yet!"
                body="Everything you take from the Catalog turns up in this drawer. Go and grab something!"
                action={<Button to="/catalog" icon={faStore}>Open the Catalog</Button>}
              />
            )
          ) : (
            /*
             * Tiles of a size, however wide the panel is.
             *
             * Three columns stretched to fill gave 250 pixel tiles on a wide
             * screen, which made a shirt bigger than the person wearing it.
             * `auto-fill` adds columns instead of growing the ones there
             * are, and the cap stops the last row stretching when there are
             * only two of them.
             */
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 [&>*]:max-w-[11rem]">
              {paged.slice.map((item) => (
                <WornTile
                  key={item.id}
                  item={item}
                  wholeBundle={whole}
                  on={onNow.has(item.id)}
                  busy={busy === `wear:${item.id}`}
                  onToggle={() => void after(
                    `wear:${item.id}`,
                    () => (onNow.has(item.id)
                      ? takeOffItem(item.id)
                      : wearAvatarItem(item.id)),
                  )}
                />
              ))}
            </div>
          )}
          {paged.pages > 1 && (
            <div className="mt-4 flex justify-center">
              <Pages page={paged.page} pages={paged.pages} onGo={paged.go} size="sm" label="Pages of things" />
            </div>
          )}
        </Slab>
        </div>
      </div>

      {/*
        * Things to put on, at the foot of the page rather than squeezed
        * under the stage. Staw: "under that i want the catalog recommended
        * items" - it is still under the body, and now it has the width of
        * the page to be a row rather than three cards in a column.
        */}
      <Recommended layout="row" howMany={14} />

      {/*
        * The colours, over the body, for whatever was pressed.
        *
        * Two ways in, the same two Staw's reference has: the house colours,
        * which is what nearly everybody wants, and the wheel for the person
        * who has a hex in mind. Pressing a swatch paints and closes, because
        * the popup exists to answer one press.
        */}
      <Dialog
        open={painting}
        onClose={() => { setPainting(false); setParts([]) }}
        title={parts.length === 1 ? PART_LABELS[parts[0]] : `${parts.length} parts`}
        description={parts.length === 1
          ? 'Pick a colour for it.'
          : 'Pick a colour. They all change at once.'}
        size="sm"
      >
        <div className="space-y-4">
          <Tabs
            label="How to pick"
            value={picked}
            onChange={setPicked}
            options={[
              { value: 'preset' as const, label: 'Ours', icon: faPalette },
              { value: 'custom' as const, label: 'Any colour', icon: faEyeDropper },
            ]}
          />

          {picked === 'preset' ? (
            <div className="animate-pop-in space-y-4">
              <Shelf label="Skin" colours={SKIN} parts={parts} look={look} busy={busy} onPick={dab} />
              <Shelf label="Bright" colours={BRIGHT} parts={parts} look={look} busy={busy} onPick={dab} />
              <Shelf label="Quiet" colours={QUIET} parts={parts} look={look} busy={busy} onPick={dab} />
              <Shelf label="Deep" colours={DARK} parts={parts} look={look} busy={busy} onPick={dab} />
            </div>
          ) : (
            <div className="animate-pop-in space-y-4">
              <div className="flex items-center gap-3">
                <ColourPicker value={custom} onChange={setCustom} />
                <span className="text-sm font-bold uppercase tracking-wide text-muted">
                  {custom}
                </span>
              </div>
              <Button
                variant="yes"
                icon={faCheck}
                loading={busy === 'paint'}
                onClick={() => dab(custom)}
              >
                Paint it
              </Button>
            </div>
          )}
        </div>
      </Dialog>

      <Dialog
        open={keeping}
        onClose={() => setKeeping(false)}
        title="Keep this outfit"
        description="What you have on, kept under a name."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setKeeping(false)}>Cancel</Button>
            <Button
              variant="yes"
              icon={faCheck}
              loading={busy === 'keep'}
              disabled={!outfitName.trim()}
              onClick={() => void keep()}
            >
              Keep it
            </Button>
          </>
        }
      >
        <Input
          label="Name"
          value={outfitName}
          maxLength={60}
          onChange={(e) => setOutfitName(e.target.value)}
          placeholder="Saturday"
        />
      </Dialog>
    </Page>
  )
}

/** One of the four over the stage. */
function StageButton({ label, icon, busy, disabled, onClick }: {
  label: string
  icon: typeof faShuffle
  busy?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Tooltip label={label} side="top">
      <button
        type="button"
        aria-label={label}
        disabled={busy || disabled}
        onClick={onClick}
        className="grid h-10 w-10 place-items-center kob-cut border-2 border-ink-line bg-ink-raised text-sm text-white/80 transition-colors hover:bg-ink-hover hover:text-white disabled:opacity-40"
      >
        <Glyph icon={busy ? faCircleNotch : icon} className={cn(busy && 'animate-spin')} />
      </button>
    </Tooltip>
  )
}

/** One of the division chips under a drawer's heading. */
function Chip({ on, count, onPick, children }: {
  on: boolean
  count: number
  onPick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={on}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 px-3 py-1 text-mini font-bold',
        'transition-colors duration-150',
        on
          ? 'border-brand-deep border-b-[5px] bg-brand text-on-art'
          : 'border-transparent border-b-[5px] text-white/55 hover:bg-ink-hover hover:text-white',
      )}
    >
      {children}
      <span className={on ? 'text-on-art/60' : 'text-white/30'}>{count}</span>
    </button>
  )
}

function Quick({ onPick, children }: { onPick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onPick}
      className="rounded-lg bg-ink-hover px-2.5 py-1 text-mini font-bold text-white/70 transition-colors hover:text-white"
    >
      {children}
    </button>
  )
}

/** A labelled row of swatches. */
/*
 * No staggered entrance on any of these.
 *
 * Staw, on the direction the platform is going: polished and simple,
 * "without weird effects". A grid that deals itself out a tile at a time
 * reads young, and it is also the thing that makes a page feel slow - the
 * last tile of a long shelf arrived a third of a second after the first.
 */
function Shelf({ label, colours, parts, look, busy, onPick }: {
  label: string
  colours: string[]
  parts: K6Part[]
  look: AvatarLook
  busy: string | null
  onPick: (colour: string) => void
}) {
  return (
    <div className="space-y-2">
      <p className="font-display text-tiny font-extrabold uppercase tracking-wider text-muted">
        {label}
      </p>
      <Swatches
        colours={colours}
        current={parts.length === 1 ? look.body?.[parts[0]] : undefined}
        busy={busy === 'paint'}
        onPick={onPick}
      />
    </div>
  )
}

function Swatches({ colours, current, busy, onPick }: {
  colours: string[]
  current?: string
  busy?: boolean
  onPick: (colour: string) => void
}) {
  return (
    /*
      * As many across as the panel can take, rather than a wrapped row of
      * fixed squares. Staw: "the colours are going too long towards the
      * bottom" - which is what a two-wide column of forty swatches is.
      */
    <div className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-2">
      {colours.map((colour) => (
        <button
          key={colour}
          type="button"
          disabled={busy}
          onClick={() => onPick(colour)}
          title={colour}
          aria-label={colour}
          className={cn(
            'grid aspect-square w-full place-items-center rounded-xl border-2',
            'transition-transform duration-150 hover:scale-110 active:scale-95 disabled:opacity-50',
            current?.toLowerCase() === colour.toLowerCase()
              ? 'border-white'
              : 'border-ink-line',
          )}
          style={{ background: colour }}
        >
          {current?.toLowerCase() === colour.toLowerCase() && (
            <Glyph
              icon={faCheck}
              className="text-xs text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
            />
          )}
        </button>
      ))}
    </div>
  )
}

function WornTile({ item, on, busy, onToggle, wholeBundle = false }: {
  item: AvatarItem
  /** Draw the whole body this limb belongs to, not the limb. */
  wholeBundle?: boolean
  on: boolean
  busy: boolean
  onToggle: () => void
}) {
  /*
   * A limited, which the Catalog has always said and nowhere else did.
   * Staw: "we dont show the limited badge outside of the catalog". Both
   * states, because a limited that has closed is the rarer of the two and
   * saying nothing about it is the one case somebody actually cares about.
   */
  const limited = !!item.sells_until
  const closed = limited && new Date(item.sells_until!).getTime() <= Date.now()

  /*
   * A bundle tile is named for the body, not for the limb standing in
   * for it. The limb is called "Kobbert torso" and the tile beside five
   * others called "Kobbert ..." is exactly what Staw is looking at.
   *
   * The slot word is taken off the end rather than the bundle key being
   * used raw, because the key is `kobbert` and the name somebody wrote
   * is `Kobbert`, and his capitals are not mine to throw away. If the
   * name does not end in a slot word it is left alone: a bundle called
   * something that is not "<body> <limb>" is already its own name.
   */
  const shown = (() => {
    if (!wholeBundle) return item.name
    const cut = item.name.replace(
      /\s+(head|torso|left arm|right arm|left leg|right leg)$/i, '')
    return cut.trim() || item.name
  })()

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      title={item.name}
      className={cn(
        'group flex flex-col overflow-hidden kob-cut-lg border-2 bg-ink-card text-left',
        'transition-[border-color,transform] duration-150 active:scale-[0.97]',
        on ? 'border-brand' : 'border-ink-line hover:border-brand/60',
      )}
    >
      {/*
        * Inset rather than bleeding to the edge.
        *
        * Staw: "i hate it when your text is ugly and theres no spacing
        * between the cards edges & the text". The picture had no inset and
        * the name sat two pixels off the corner, which is what made a grid
        * of these read as cheap. The padding is the whole fix.
        */}
      <span className="relative block p-2">
        <span className="relative grid aspect-square place-items-center overflow-hidden rounded-xl bg-media">
          <WornPicture item={item} wholeBundle={wholeBundle} />
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-ink/60">
              <Glyph icon={faCircleNotch} className="animate-spin text-white/70" />
            </span>
          )}
        </span>
        {on && !busy && (
          <span className="absolute right-3.5 top-3.5 grid h-6 w-6 place-items-center rounded-lg bg-brand text-on-art">
            <Icon name="checkmark" tone="currentColor" className="h-3 w-3" />
          </span>
        )}
        {limited && (
          <span className={cn(
            'absolute bottom-3.5 left-3.5 inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5',
            'text-mark font-extrabold uppercase tracking-wide',
            closed ? 'bg-ink/85 text-white/60' : 'bg-warn/90 text-ink',
          )}>
            <Glyph icon={faClock} />
            {closed ? 'Closed' : 'Limited'}
          </span>
        )}
      </span>
      <span className="block px-3 pb-3 pt-0.5">
        <span className="block truncate text-xs font-bold leading-snug">{shown}</span>
        <span className="mt-0.5 block text-tiny text-muted">
          {wholeBundle ? 'Body' : (avatarKindLabels[item.kind] ?? item.kind)}
        </span>
      </span>
    </button>
  )
}
