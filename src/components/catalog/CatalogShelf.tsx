/*
 * The shop, as a thing that can be mounted anywhere.
 *
 * It was a page. Staw's call, after looking at how the Roblox app does it:
 * buying something and putting it on are the same activity, and having them
 * on two pages means each one shows you half of it - you choose a shirt
 * without seeing yourself, then go somewhere else to find out how it looks.
 *
 * So the shelf is a component and the avatar page mounts it beside the body.
 * `/catalog` still exists and still works; it lands on the same shelf with
 * the Marketplace half showing.
 */
/*
 * The Catalog: everything you can put on an avatar.
 *
 * Kept apart from the Creator Marketplace on purpose, and the difference is
 * not cosmetic. A thing in the Marketplace is a file somebody uses to build
 * a World; a thing here is a thing you wear. They have different makers,
 * different prices and different rules about who may make one, and a single
 * shop selling both would be a filter nobody can name.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Byline } from '@/components/catalog/Byline'
import { WornPicture } from '@/components/catalog/WornPicture'
import {
  faShirt, faMagnifyingGlass, faPlus, faClock,
  faBasketShopping, faCheck, faStar, faSliders,
  faTag, faLayerGroup, faSocks, faHatCowboy, faGift, faHourglassHalf, faCrown,
  faScissors, faFaceSmile, faPersonRays, faFolder,
} from '@fortawesome/free-solid-svg-icons'
import type { KobIcon } from '@/components/brand/Icon'
import { OutfitStage } from '@/components/avatar/OutfitStage'
import { Recommended } from '@/components/catalog/Recommended'
import { CatalogWindow } from '@/components/catalog/CatalogWindow'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Slab } from '@/components/ui/Slab'
import { Pages } from '@/components/ui/Pages'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { BuyButton } from '@/components/money/BuyButton'
import { FreeCorner } from '@/components/brand/FreeBadge'
import { NameMarks } from '@/components/brand/Verified'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import {
  avatarShelf, houseAccount, buyAvatarItem, buyAvatarItems, wearAvatarItem, cardFor, itemOfTheDay,
  myFavouriteAvatarItems, favouriteAvatarItem,
  saleNow, priceNow, type CatalogSale,

  outfitShelf, buyOutfit, wearOutfit,
} from '@/lib/api'
import { useBasket, putInBasket, takeOutOfBasket, emptyBasket } from '@/hooks/useBasket'
import { BasketDialog } from '@/components/catalog/BasketDialog'
import { BuyDialog } from '@/components/catalog/BuyDialog'
import { FavouritesDialog } from '@/components/catalog/FavouritesDialog'
import type { ShelfOrder } from '@/lib/api'
import { avatarTag, outfitTag } from '@/lib/kinds'
import type { AvatarItem, AvatarKind } from '@/types/db'
import { cn } from '@/lib/cn'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { BrowseHero, ChipRail } from '@/components/browse/BrowseHero'
import { Door } from '@/components/create/HubShell'
import { ShelfRow } from '@/components/catalog/CatalogFront'

const SHELVES = [
  { value: 'all', label: 'Everything' },
  { value: 'shirt', label: 'Shirts' },
  { value: 'trousers', label: 'Trousers' },
  { value: 'tdecal', label: 'T-decals' },
  { value: 'accessory', label: 'Accessories' },
  { value: 'hair', label: 'Hair' },
  { value: 'face', label: 'Faces' },
  { value: 'bodypart', label: 'Body parts' },
  // Not a kind of thing but a shelf of its own: an outfit is several things
  // sold together, and buying one buys each piece you do not already have.
  { value: 'outfits', label: 'Outfits' },
] as const

/*
 * Shelves that are not a kind of thing.
 *
 * Staw asked for more categories, and the honest way to give them is not
 * to invent kinds the uploader cannot make. These are the three questions
 * people actually arrive with - what can I have for nothing, what is about
 * to close, what did the house make - each one a shelf rather than three
 * presses into the narrowing panel.
 */
/** How many the shelf asks for at a time. */
const SHELF_PAGE = 60

/*
 * Shelves that are not categories.
 *
 * Still real shelves - `askFor` answers for each of them and the label
 * at the top of a chosen shelf comes from here - they are simply not in
 * the rail any more. "Free stuff" is a part of the front page, and a
 * press on its heading lands here.
 */
const PICKS = [
  { value: 'free', label: 'Free stuff' },
  { value: 'limited', label: 'Limiteds' },
  { value: 'kobblon', label: 'By Kobblon' },
] as const

/** What a shelf actually asks the server for. */
function askFor(shelf: string): {
  kind: AvatarKind | null
  free: boolean
  limited: boolean
  maker: string | null
} {
  if (shelf === 'free') return { kind: null, free: true, limited: false, maker: null }
  if (shelf === 'limited') return { kind: null, free: false, limited: true, maker: null }
  if (shelf === 'kobblon') return { kind: null, free: false, limited: false, maker: 'kobblon' }
  return {
    kind: shelf === 'all' ? null : (shelf as AvatarKind),
    free: false,
    limited: false,
    maker: null,
  }
}

/**
 * One drawing per shelf, and the same drawing the avatar page uses.
 *
 * Staw: "you should use the same icons we used for the my avatar page
 * (except for outfits)". A shelf of hats in the Catalog and the Accessories
 * drawer on My Avatar are the same idea, and two glyphs for it is two ideas
 * of what it is. So Clothing, Accessories, Face and Body parts are that
 * page's marks, ours where that page uses ours.
 *
 * The three that are not on that page:
 *
 *   * **T-decals** take the Workspace's own Decal, which is what a decal is
 *     called and drawn as everywhere else on the platform.
 *   * **Outfits** take the My Avatar mark, per Staw: "i want u to use the
 *     icon of the avatar page for the outfits". An outfit is a whole avatar
 *     rather than one thing worn on one, so the page's own mark is the
 *     thing. The avatar page's Outfits drawer wears it too, so the two
 *     screens still say the same thing.
 *   * **Trousers** and **Body parts** are Staw's own drawings, because Font
 *     Awesome's free set has no trousers at all and its body marks are all
 *     people rather than parts. The glyph beside each is only the stand-in
 *     for a browser that cannot fetch the picture.
 */

const SHELF_ICONS: Record<string, { icon: IconDefinition; art?: KobIcon }> = {
  all: { icon: faLayerGroup },
  free: { icon: faGift },
  limited: { icon: faHourglassHalf },
  kobblon: { icon: faCrown },
  shirt: { icon: faShirt },
  trousers: { icon: faSocks, art: 'pants' },
  tdecal: { icon: faTag, art: 'workspace/decal' },
  accessory: { icon: faHatCowboy },
  hair: { icon: faScissors },
  face: { icon: faFaceSmile, art: 'reaction-smile' },
  bodypart: { icon: faPersonRays, art: 'body' },
  outfits: { icon: faFolder, art: 'avatar' },
}

/*
 * Words that are on nearly everything and so narrow nothing. Without this
 * the chip rail's first few are "the", "of" and "new", which is a row of
 * buttons that all return the whole shelf.
 */
/** What each price band asks the reader for, as [at least, at most]. */
const BANDS: Record<string, [string, string]> = {
  any: ['', ''],
  free: ['', ''],
  under: ['', '50'],
  mid: ['50', '250'],
  over: ['250', ''],
}

const NOT_A_KEYWORD = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'new', 'kobblon', 'item',
  'shirt', 'pants', 'top', 'this', 'that', 'from', 'all', 'one', 'two',
])

/**
 * The row of words under the search field.
 *
 * Taken from what is actually on the shelf rather than written down
 * somewhere, so it cannot offer a word that finds nothing - which is the
 * whole point of a suggestion. Most common first, ties broken by the word
 * so the row does not reshuffle itself between renders.
 */
function keywordsFrom(items: { name: string }[]): string[] {
  const seen = new Map<string, number>()
  for (const item of items) {
    for (const raw of item.name.toLowerCase().split(/[^a-z0-9]+/)) {
      if (raw.length < 3 || raw.length > 14) continue
      if (NOT_A_KEYWORD.has(raw)) continue
      seen.set(raw, (seen.get(raw) ?? 0) + 1)
    }
  }
  return [...seen.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18)
    .map(([word]) => word)
}

export function CatalogShelf({ onTook, compact, hero, actions }: {
  /** Told when something is bought or worn, so a page beside it can refresh. */
  onTook?: () => void
  /** Fewer columns, for the narrow half of the avatar page. */
  compact?: boolean
  /**
   * The shelf leads the page, so it carries the heading and the big search
   * field rather than having a page header above a second search box. Off
   * for the avatar page, where the shelf is a column beside the body.
   */
  hero?: boolean
  /** Buttons for the heading row, when the shelf is carrying one. */
  actions?: React.ReactNode
}) {
  const { profile } = useAuth()
  const say = useToast()

  /*
   * The term comes from the address, so the search box in the top bar lands
   * here with something already in it - and so a Catalog search is a link
   * somebody can send. Typing in the box on this page writes the address
   * back, which is what makes the back button work through a search.
   */
  const [params, setParams] = useSearchParams()
  const [shelf, setShelf] = useState<string>('all')
  const [term, setTerm] = useState(params.get('q') ?? '')
  /*
   * The maker comes from the address as well, for the same reason the term
   * does: a shop is a link somebody sends. `/catalog?by=kobblon` is what
   * the arrow on a profile's or a Community's shop hands over, and it is
   * matched against both a username and a Community slug by the server,
   * so one parameter carries either kind of maker.
   */
  const [maker, setMaker] = useState(params.get('by') ?? '')
  const [makerDraft, setMakerDraft] = useState(params.get('by') ?? '')
  const [order, setOrder] = useState<ShelfOrder>('newest')
  /*
   * The narrowing beyond a name, folded away until somebody asks for it.
   * Four controls on a shelf that most people scroll is four controls in
   * the way; behind a press they are there for the person who came looking
   * for a hat under forty Brix.
   */
  const [showFilters, setShowFilters] = useState(false)
  const [least, setLeast] = useState('')
  const [most, setMost] = useState('')
  const [onlyLimited, setOnlyLimited] = useState(false)
  const [onlyFree, setOnlyFree] = useState(false)
  /*
   * The favourites are their own card now rather than a state of the shelf.
   * Staw: "make that all the favourited items are in a popup card a bit
   * like the basket card". As a filter it cost you the shop to look at
   * them, and cost you them to get the shop back.
   */
  const [showStarred, setShowStarred] = useState(false)
  /** Whether the "Somebody…" field is open, which outlives an empty name. */
  const [pickingMaker, setPickingMaker] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const basket = useBasket()
  const [showBasket, setShowBasket] = useState(false)
  const [paying, setPaying] = useState(false)

  useEffect(() => { setTerm(params.get('q') ?? '') }, [params])

  useEffect(() => {
    const asked = params.get('by') ?? ''
    setMaker(asked)
    setMakerDraft(asked)
    // Kobblon is the dropdown's own option, so the field stays shut for it.
    if (asked) setPickingMaker(asked.toLowerCase() !== 'kobblon')
  }, [params])

  const settle = (next: string) => {
    setTerm(next)
    const now = new URLSearchParams(params)
    if (next.trim()) now.set('q', next.trim())
    else now.delete('q')
    setParams(now, { replace: true })
  }

  /**
   * Write the maker into the address, so the back button works through one
   * and the shelf somebody is looking at can be sent.
   */
  const settleMaker = (next: string) => {
    const want = next.trim()
    setMaker(want)
    const now = new URLSearchParams(params)
    if (want) now.set('by', want)
    else now.delete('by')
    setParams(now, { replace: true })
  }

  const by = maker.trim() || null

  const filters = useMemo(() => ({
    least: least.trim() === '' ? null : Math.max(0, Number(least) || 0),
    most: most.trim() === '' ? null : Math.max(0, Number(most) || 0),
    onlyLimited,
    onlyFree,
  }), [least, most, onlyLimited, onlyFree])

  const narrowed = !!filters.least || !!filters.most || onlyLimited || onlyFree

  /** Which of the three the "Made by" dropdown is sitting on. */
  const madeByChoice = maker.toLowerCase() === 'kobblon'
    ? 'kobblon'
    : (maker || pickingMaker) ? 'somebody' : 'anybody'

  /** Which price band the two numbers currently amount to. */
  const band = onlyFree
    ? 'free'
    : Object.keys(BANDS).find((key) => key !== 'any' && key !== 'free'
      && BANDS[key][0] === least && BANDS[key][1] === most) ?? 'any'

  /*
   * Whatever sale is on, asked once for the whole shelf rather than per card.
   * Every card shows what it will actually charge, which is the only thing a
   * price on a shelf is for.
   */
  const sale = useAsync(async () => saleNow(), [])

  /*
   * Outfits are a different reader and a different row, so the shelf asks
   * for them separately rather than one query learning two shapes.
   */
  const outfits = useAsync(
    async () => (shelf === 'outfits' ? outfitShelf(term || undefined, 40) : []),
    [shelf, term],
  )

  /*
   * The shelf keeps loading as it is scrolled.
   *
   * Staw: "the catalog keeps loading as you scroll down". Sixty at a time,
   * and the next sixty when the sentinel at the bottom comes into view.
   *
   * `asked` is the token this project's own notes say to carry. Every page
   * is a value decided before the thing that decides it can change: somebody
   * types two letters while page three is in the air, and without the token
   * that page lands in a list it has nothing to do with. The check is not
   * "is the current filter right", it is "does this answer still belong to
   * the question anybody is asking" - so every await is followed by a
   * comparison against the token, and a stale one is dropped.
   */
  const want = askFor(shelf)
  const query = useMemo(() => ({
    kind: want.kind,
    term,
    by: want.maker ?? by,
    order,
    filters: {
      ...filters,
      onlyFree: filters.onlyFree || want.free,
      onlyLimited: filters.onlyLimited || want.limited,
    },
  }), [want.kind, want.maker, want.free, want.limited, term, by, order, filters])

  const [rows, setRows] = useState<AvatarItem[]>([])
  const [ending, setEnding] = useState(false)
  const [opening, setOpening] = useState(true)
  const [failed, setFailed] = useState<string | null>(null)
  const asked = useRef(0)
  /*
   * Which page, rather than how much has piled up.
   *
   * This shelf scrolled for ever: sixty cards, then sixty more as the
   * sentinel came into view, until the page held everything the shop
   * sells. Staw: "theres too much infos/frames, buttons, etc at the same
   * place ... now that theres multiple pages then it looks better". So
   * one page at a time, and `Pages` already handles not knowing the
   * total - `more` is enough, and counting the shop is a second query
   * nobody needs.
   */
  const [at, setAt] = useState(0)
  /* Retrying has to be a thing the effect can see. Bumping the token alone
     only invalidates what is in flight; it never asks again. */
  const [again, setAgain] = useState(0)

  const page = useCallback(async (from: number, token: number) => {
    const got = await avatarShelf(
      query.kind, query.term, SHELF_PAGE, query.by, query.order, query.filters, from,
    )
    if (token !== asked.current) return null
    setEnding(got.length < SHELF_PAGE)
    return got
  }, [query])

  /* A new question starts again at the first page. Without this, asking
     something new on page four reads as an empty shop. */
  useEffect(() => { setAt(0) }, [query, shelf])

  /* The page you are on, fetched and put in place of the last one. */
  useEffect(() => {
    if (shelf === 'outfits') return
    const token = ++asked.current
    setRows([])
    setEnding(false)
    setFailed(null)
    setOpening(true)
    void (async () => {
      try {
        const got = await page(at * SHELF_PAGE, token)
        if (got) setRows(got)
      } catch (error) {
        if (token === asked.current) {
          setFailed(error instanceof Error ? error.message : 'The shelf did not load.')
        }
      } finally {
        if (token === asked.current) setOpening(false)
      }
    })()
  }, [page, shelf, again, at])

  /** The one thing the house has made cheaper today. */
  const deal = useAsync(async () => itemOfTheDay(), [])

  /*
   * The other two panes of the window. Asked only where the window is
   * drawn - the whole shop, with nothing typed - so a narrowed shelf is
   * not paying for three lists nobody is going to see.
   */
  const windowing = hero && !term && shelf === 'all'

  /*
   * The three rows on the front page, each its own request.
   *
   * Three and not one: "new" is the whole shop by date, "free" is the
   * whole shop by price, and "picked for you" is a different call
   * altogether. Asking once for sixty and splitting them here would
   * give whatever the newest sixty happen to contain, which is the
   * shop's stock talking rather than the shop.
   */
  const justIn = useAsync(
    async () => (windowing ? avatarShelf(null, undefined, 12, null, 'newest', {}) : []),
    [windowing],
  )
  const forNothing = useAsync(
    async () => (windowing ? avatarShelf(null, undefined, 12, null, 'newest', { onlyFree: true }) : []),
    [windowing],
  )
  /*
   * The KobKob Collection: everything with KobKob in its name.
   *
   * A term and not a saved list, because the collection is whatever
   * Staw calls KobKob. A new KobKob piece joins it by being named,
   * with nothing to remember to add it to.
   *
   * `avatar_shelf` matches the term with `ilike`, which is what makes
   * this work at all: the Bobhat is spelled "Kobkob" and the tracksuit
   * "KobKob", and a case-sensitive match would quietly show two of the
   * three.
   */
  /*
   * Which of the three the one strip is showing.
   *
   * The collection is a keyword that only runs for a few days: Staw
   * wants it "to last only for a few days and then itll be another
   * keyword thats used a lot". As a tab it costs nothing when it is
   * not there, and swapping it is one line here rather than a row to
   * add and remove.
   */
  const [strip, setStrip] = useState<'new' | 'free' | 'kobkob'>('new')

  /*
   * The collection is Kobblon's own KobKob things, and both halves
   * of that matter.
   *
   * Staw: "the kobkob collection includes more stuff than just
   * 'kobkob' cuz it just searches for 'kob' i think so make it so it
   * mist be a keyword 'kobkob' and by @kobblon".
   *
   * So it asks the house account for its id and passes it as madeBy.
   * A name match alone lets anybody put something in Kobblon's own
   * collection by calling it a KobKob, which is not a collection, it
   * is a word anybody can type.
   *
   * No house account means no collection rather than everybody's: if
   * that call fails, passing null would quietly widen the shelf to
   * the whole Catalog, which is the failure that hides itself.
   */
  const kobkob = useAsync(
    async () => {
      if (!windowing) return []
      const house = await houseAccount()
      if (!house) return []
      /* made_by is text, a username or a Community slug, not a uuid.
         Passing house.id matched nothing at all and emptied the
         collection, which looked exactly like "there is nothing in
         it" rather than like a mistake. */
      return avatarShelf(null, 'KobKob', 12, house.username, 'newest', {})
    },
    [windowing],
  )

  /* The shelves the one strip can show, in the order they are offered. */
  const STRIPS = [
    { key: 'new' as const, label: 'New stuff' },
    { key: 'free' as const, label: 'Free stuff' },
    { key: 'kobkob' as const, label: 'KobKob Collection' },
  ]

  /*
   * What the strip is holding right now. Picked here rather than in
   * the markup so the three shelves cannot drift apart in how they
   * load, open or say they are empty.
   */
  const shown = strip === 'free'
    ? {
        items: forNothing.data ?? [], loading: forNothing.loading,
        open: () => setShelf('free'),
        empty: 'Nothing free right now. Soon!',
      }
    : strip === 'kobkob'
      ? {
          items: kobkob.data ?? [], loading: kobkob.loading,
          /* The maker too, not just the word. Opening the collection
             in full has to mean the same thing the strip means, or
             "See all" quietly shows more than the collection is. */
          open: () => {
            setShelf('all')
            setTerm('KobKob')
            setMaker('kobblon')
            setMakerDraft('kobblon')
          },
          empty: 'The KobKob Collection is empty right now!',
        }
      : {
          items: justIn.data ?? [], loading: justIn.loading,
          open: () => setShelf('all'),
          empty: 'Nothing new today. Check back tomorrow!',
        }


  const things = {
    data: rows,
    loading: opening,
    error: failed,
    reload: () => setAgain((n) => n + 1),
  }

  /*
   * Read when the card is opened and not before. Somebody who never opens it
   * should not pay for the request, and somebody who does should not be
   * shown what was starred when the page loaded an hour ago.
   */
  const starred = useAsync(
    async () => (showStarred ? myFavouriteAvatarItems() : []),
    [showStarred],
  )

  /*
   * The suggestions are taken from the widest list this shelf has had, not
   * from the current one: narrowing to four items and then being offered
   * four words from those four is a dead end, and pressing one would always
   * return exactly what is already on screen.
   */
  const [railWords, setRailWords] = useState<string[]>([])
  useEffect(() => {
    if (term || by || narrowed) return
    const found = keywordsFrom(things.data ?? [])
    if (found.length) setRailWords(found)
  }, [things.data, term, by, narrowed])

  /**
   * Buying a whole outfit: every piece they do not already own, then it goes
   * on. The money, the two cuts and the all-or-nothing are the database's.
   */
  const takeOutfit = async (outfit: { id: string; name: string }) => {
    setBusy(outfit.id)
    try {
      const bought = await buyOutfit(outfit.id)
      await wearOutfit(outfit.id)
      say(bought > 0
        ? `${outfit.name} is yours and on. ${bought} new ${bought === 1 ? 'piece' : 'pieces'}.`
        : `${outfit.name} is on.`, 'success')
      outfits.reload()
      onTook?.()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  /*
   * Taking something puts it on straight away. Buying a hat and then being
   * sent somewhere else to wear it is two steps for one thought - and the
   * avatar page is where it goes if somebody changes their mind.
   */
  /*
   * Asked before the Brix move, the way the item page asks. A shelf card
   * was the one place on the site where a press spent money with nothing
   * in between, and the press is a small button in a grid of forty.
   *
   * Free, or already owned and so only being put on, goes straight through:
   * a dialog that always appears teaches people to press through dialogs,
   * which is the opposite of what one is for.
   */
  const [asking, setAsking] = useState<AvatarItem | null>(null)

  const ask = (item: AvatarItem) => {
    const costs = priceNow(item, sale.data ?? null)
    if (item.owned || costs <= 0) { void take(item); return }
    setAsking(item)
  }

  const take = async (item: AvatarItem) => {
    setBusy(item.id)
    try {
      if (!item.owned) await buyAvatarItem(item.id)
      await wearAvatarItem(item.id)
      say(item.price > 0 && !item.owned ? `Bought. ${item.name} is on.` : `${item.name} is on.`, 'success')
      things.reload()
      onTook?.()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not go through.', 'error')
    } finally {
      setBusy(null)
    }
  }

  /** Which shelf is open, by the word the rail shows for it. */
  /* Both lists, because Free stuff and Limiteds are shelves you can be
     on even though they are not categories - looking only at `SHELVES`
     titled all three of them "Everything". */
  const shelfLabel = [...SHELVES, ...PICKS]
    .find((one) => one.value === shelf)?.label ?? 'Everything'

  /** How many the shelf came to, which is the only count we can honestly give. */
  const howMany = (shelf === 'outfits' ? outfits.data : things.data)?.length ?? 0
  const counting = shelf === 'outfits' ? outfits.loading : things.loading

  /*
   * Everything that narrows the shelf, on one row and no longer in a card of
   * its own.
   *
   * It was four rows before a single item - the search, the chips, the
   * Favourites and Basket pair, the shelf tabs, then this in a bordered
   * panel. Staw: a shop where you scroll past five rows of controls to reach
   * the shop. The tabs are the rail now, the collecting pair is at the foot
   * of it, and these sit on the shelf's own heading line.
   */
  const narrowing = (
    <>
      <Select
        label="Made by"
        value={madeByChoice}
        onChange={(next) => {
          if (next === 'anybody') { settleMaker(''); setMakerDraft('') }
          else if (next === 'kobblon') { settleMaker('kobblon'); setMakerDraft('kobblon') }
          else { settleMaker(''); setMakerDraft('') }
          setPickingMaker(next === 'somebody')
        }}
        className="w-36"
        options={[
          { value: 'anybody', label: 'All creators' },
          { value: 'kobblon', label: 'Kobblon' },
          { value: 'somebody', label: 'A creator…' },
        ]}
      />

      {(pickingMaker || madeByChoice === 'somebody') && (
        <form
          onSubmit={(e) => { e.preventDefault(); settleMaker(makerDraft.trim()) }}
          className="flex items-center gap-1.5"
        >
          <span className="text-xs text-muted">@</span>
          <input
            value={makerDraft}
            onChange={(e) => setMakerDraft(e.target.value)}
            onBlur={() => settleMaker(makerDraft.trim())}
            placeholder="username or Community"
            aria-label="Made by which person or Community"
            className="h-9 w-44 kob-cut border-2 border-ink-line bg-ink-raised px-2.5 text-xs font-semibold placeholder:text-white/30 focus:border-brand focus:outline-none"
          />
        </form>
      )}

      <Select
        label="Price"
        value={band}
        onChange={(next) => {
          setOnlyFree(next === 'free')
          const [low, high] = BANDS[next] ?? ['', '']
          setLeast(low)
          setMost(high)
        }}
        className="w-36"
        options={[
          { value: 'any', label: 'Any price' },
          { value: 'free', label: 'Free' },
          { value: 'under', label: 'Under 50' },
          { value: 'mid', label: '50 – 250' },
          { value: 'over', label: '250 and up' },
        ]}
      />

      {/*
        * No "best rated": nothing rates an avatar item yet, and a sort
        * that quietly falls back to something else is worse than one
        * that is not offered, because it looks like it worked.
        */}
      <Select
        label="Order"
        value={order}
        onChange={(next) => setOrder(next as ShelfOrder)}
        className="w-36"
        options={[
          { value: 'newest', label: 'Newest' },
          { value: 'oldest', label: 'Oldest' },
          { value: 'taken', label: 'Most taken' },
          { value: 'cheapest', label: 'Cheapest' },
          { value: 'dearest', label: 'Dearest' },
        ]}
      />

      {/*
        * Only two, because the reader can only answer two. There is no
        * "regular only" behind it, so it is not offered.
        */}
      <Select
        label="Sale kind"
        value={onlyLimited ? 'limited' : 'any'}
        onChange={(next) => setOnlyLimited(next === 'limited')}
        className="w-36"
        options={[
          { value: 'any', label: 'Any kind' },
          { value: 'limited', label: 'Limiteds only' },
        ]}
      />

      <button
        type="button"
        onClick={() => setShowFilters(!showFilters)}
        aria-expanded={showFilters}
        className={cn(
          'inline-flex h-9 items-center gap-2 rounded-xl border-2 px-3 text-xs font-bold transition-colors',
          showFilters
            ? 'border-brand bg-brand/15 text-white'
            : 'border-ink-line text-white/65 hover:text-white',
        )}
      >
        <Glyph icon={faSliders} />
        Exact price
      </button>

      {(narrowed || by) && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setLeast(''); setMost(''); setOnlyFree(false); setOnlyLimited(false)
            setMaker(''); setMakerDraft(''); setPickingMaker(false)
          }}
        >
          Clear
        </Button>
      )}
    </>
  )

  /** The two exact numbers, folded away until somebody asks for them. */
  const exactPrice = showFilters && (
    <div className="mt-3 flex flex-wrap items-end gap-3 border-t-2 border-ink-line pt-3">
      {/*
        * Sized by a wrapper, not by a class on the Input.
        *
        * `cn` joins and does not merge, so `w-28` next to the field's
        * own `w-full` is decided by which lands later in the
        * stylesheet - and `w-full` won, which is why these two were
        * the width of the card.
        */}
      <div className="w-28">
        <Input
          label="At least"
          labelNote="Brix"
          type="number"
          min={0}
          value={least}
          onChange={(e) => setLeast(e.target.value)}
        />
      </div>
      <div className="w-28">
        <Input
          label="At most"
          labelNote="Brix"
          type="number"
          min={0}
          value={most}
          onChange={(e) => setMost(e.target.value)}
        />
      </div>
    </div>
  )

  /*
   * A sale says so, at the top, with when it ends.
   *
   * Said once here rather than on every card: a card shows the price it
   * will charge, and this says why that price is what it is. Without a
   * line like this a sale is a shop whose prices quietly changed.
   */
  const saleLine = sale.data && (
    <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border-2 border-space/40 bg-space/10 px-3.5 py-2.5 text-sm">
      {/* A sale, so it is `discount` and not a price tag. Staw, in
          capitals: "AND FOR DISCOUNTS ITS THIS ONE". */}
      <Glyph icon={faTag} name="discount" className="text-space-bright" />
      <span className="font-bold text-space-bright">
        {sale.data.percent_off}% off the Catalog
      </span>
      <span className="text-muted">
        until {new Date(sale.data.ends_at).toLocaleString(undefined, {
          day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
        })}
        . Limiteds keep their price.
      </span>
      {sale.data.note && <span className="text-white/70">{sale.data.note}</span>}
    </p>
  )

  /*
   * The basket and the favourites, at the foot of the rail.
   *
   * They belong beside the shop rather than behind a page header - both are
   * things you collect while shopping and want back without leaving - and a
   * row of their own above the shelf was the fourth row of controls.
   */
  /*
   * The two things you collect while shopping.
   *
   * Side by side, not stacked. They were `block` because they sat at
   * the foot of a rail one button wide; the rail is gone and two
   * full-width buttons in a column under a grid of doors read as two
   * more categories, which is the one thing they are not.
   */
  const collecting = profile && !profile.is_guest && (
    <>
      <Button variant="subtle" size="sm" icon={faStar} onClick={() => setShowStarred(true)}>
        Favourites
      </Button>
      <Button
        variant="subtle"
        size="sm"
        icon={faBasketShopping}
        onClick={() => setShowBasket(true)}
      >
        Basket{basket.length ? ` (${basket.length})` : ''}
      </Button>
    </>
  )

  /* One card, for all three rows on the front page. They show the same
     thing and must buy it the same way. */
  const cardFor2 = (one: AvatarItem) => (
    <ShelfCard
      item={one}
      busy={busy === one.id}
      canTake={!!profile && !profile.is_guest}
      inBasket={basket.some((each) => each.id === one.id)}
      onTake={() => ask(one)}
      sale={sale.data ?? null}
    />
  )

  /** The shelf itself, which is the thing the page is for. */
  const grid = shelf === 'outfits' ? (
    outfits.loading ? (
      <div className={cn('grid gap-4', compact
        ? 'grid-cols-2 xl:grid-cols-3'
        : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4')}>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
        ))}
      </div>
    ) : !outfits.data?.length ? (
      <EmptyState
        mood="style"
        title="No outfits yet"
        body="Put a look together on your avatar, save it, and sell it here."
        action={profile ? <Button to="/avatar" icon={faShirt}>My Avatar</Button> : undefined}
      />
    ) : (
      <div className={cn('grid gap-4', compact
        ? 'grid-cols-2 xl:grid-cols-3'
        : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4')}>
        {outfits.data.map((outfit) => (
          <OutfitShelfCard
            key={outfit.id}
            outfit={outfit}
            busy={busy === outfit.id}
            canTake={!!profile && !profile.is_guest}
            onTake={() => void takeOutfit(outfit)}
          />
        ))}
      </div>
    )
  ) : things.loading ? (
    <div className={cn('grid gap-4', compact
      ? 'grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5')}>
      {Array.from({ length: 10 }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
      ))}
    </div>
  ) : things.error ? (
    <ErrorState message={things.error} onRetry={things.reload} />
  ) : (things.data ?? []).length === 0 ? (
    <EmptyState
      /* Searched and found nothing is the lighthouse; a shelf nobody has
         filled yet is the Catalog's own. Two different situations that had
         been wearing one drawing. */
      mood={term ? 'noResults' : 'style'}
      title="Nothing on this shelf yet!"
      body={term ? 'Nothing by that name.' : 'Be the first to put something here.'}
      action={profile ? <Button to="/create/avatar" icon={faPlus}>Make one</Button> : undefined}
    />
  ) : (
    <div className={cn('grid gap-4', compact
      ? 'grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5')}>
      {(things.data ?? []).map((item) => (
        <ShelfCard
          key={item.id}
          item={item}
          busy={busy === item.id}
          canTake={!!profile && !profile.is_guest}
          inBasket={basket.some((one) => one.id === item.id)}
          onTake={() => ask(item)}
          sale={sale.data ?? null}
        />
      ))}
    </div>
  )

  /*
   * What sits under the grid: the thing the observer watches, the next
   * sixty arriving, and the line that says there is no more.
   *
   * The sentinel is only rendered while there is more to come, so a shelf
   * that has run out has nothing left watching the viewport.
   */
  const tailing = shelf !== 'outfits' && !things.loading && !!(things.data ?? []).length && (
    <div className="mt-5 flex justify-center">
      <Pages page={at} more={!ending} onGo={setAt} label="Pages of the Catalog" />
    </div>
  )

  return (
    <div className="space-y-5">
      {hero && (
        <BrowseHero
          title="Catalog"
          lead="Shirts, hair, faces, whole outfits. All made by people here. Go find something nobody else has!"
          icon={faShirt}
          actions={actions}
          value={term}
          onChange={settle}
          placeholder="Search the Catalog"
        >
          <ChipRail
            className="mt-4"
            words={railWords}
            value={term}
            onPick={settle}
          />
        </BrowseHero>
      )}

      {/*
        * On its own page the shelves are a rail down the side; mounted in a
        * panel beside an avatar they stay a row of tabs, because a rail
        * inside a column that is already narrow takes the shop's width.
        */}
      {hero ? (
        <div className="space-y-6">
          {/*
            * Categories as doors across the top, not a list down the side.
            *
            * Staw: "ive never said that for the top categories ontop of
            * everything that they should just be boringly lined up, no i
            * want them to be like in squares/rectangles ontop", and then
            * the question that settles it - "the creator hub redesign is
            * perfect(almost) why cant you make the catalog look good
            * too?".
            *
            * So they are the Hub's doors. The same component, not a
            * lookalike: a cut corner, a two pixel edge, a heavier
            * bottom edge, a mark in a tile and a word, and the edge
            * changes colour when you point at it. The one you are on
            * takes the brand edge.
            *
            * A rail down the side was the thing that made this page
            * read as a shop's admin panel. A shop opens with its
            * departments.
            */}
          {/*
            * One row of doors, and no sentence under any of them.
            *
            * The squares stay: Staw asked for them and they are the
            * Hub's own door, not a lookalike. What went is the line
            * under each. Nine doors explaining themselves filled the
            * whole first screen, so a shop opened on a menu with
            * descriptions and you had to scroll to reach a single
            * thing for sale. "Shirts" needs no "Tops of every sort".
            *
            * They size to their words rather than to a column count.
            * Nine equal columns cut "Everything" down to "E...", and a
            * door you cannot read is worse than a tall one. Each takes
            * the room its label needs and the row wraps when it runs
            * out, so the shelf still starts near the top.
            */}
          {/* gap-2 rather than 2.5: at 2.5 all nine came to one row
              plus Outfits on its own, which is the worst of both. */}
          <div className="flex flex-wrap gap-2">
            {SHELVES.map((one) => (
              <Door
                key={one.value}
                label={one.label}
                icon={SHELF_ICONS[one.value]?.icon ?? faShirt}
                ours={SHELF_ICONS[one.value]?.art}
                on={shelf === one.value}
                onClick={() => setShelf(one.value)}
              />
            ))}
          </div>

          {collecting && <div className="flex flex-wrap gap-2">{collecting}</div>}

          {saleLine}

          {/*
            * Picked for whoever is looking, before the shelf they came to
            * browse. Only with nothing typed and on the whole shop: a row
            * of suggestions over a shelf somebody has already narrowed is
            * the shop answering a question nobody asked.
            */}
          {/*
            * The window: what is cheap today, what is new, what is free.
            * Three panes of one block rather than a banner, which is the
            * shape both the shops Staw looked at use and neither of them
            * is ours.
            *
            * Only on the whole shop with nothing typed: it is not an
            * answer to "show me hats under forty Brix".
            */}
          {windowing && (
            <CatalogWindow
              className="mb-4"
              deal={deal.data ?? null}
              dealBusy={!!deal.data && busy === deal.data.id}
              loading={deal.loading}
              canTake={!!profile && !profile.is_guest}
              onTake={(one) => ask(one)}
            />
          )}

          {windowing && (
            /* Room under it. The shelf's own heading landing a few pixels
               below the last recommended card reads as one run-on block. */
            <div className="mb-5">
              <Recommended howMany={12} />
            </div>
          )}

          {/*
            * Everything that narrows the shelf in one box, which is what
            * Staw asked for: "need all of the search filters to be in a
            * same place". It was the shelf's name on one line, the
            * selects floating beside it, and the exact-price panel in a
            * second card under that.
            */}
          {/*
            * A heading and a row, not a card.
            *
            * The narrowing sat in a `Slab` inside `BrowseFrame`, which
            * put a titled box between the search and the shop. The
            * title is a line now and the controls sit under it. Staw,
            * on this page: keep it simple.
            */}
          {/*
            * The front page is the shelves; a shelf is the grid.
            *
            * The narrowing used to sit here on the way in, so five
            * controls and a count stood between the search and the
            * first thing anybody could buy. They belong to a shelf you
            * have chosen, which is the only place they can answer
            * anything.
            */}
          {windowing ? (
            /*
              * The front page: five named parts, in this order, and
              * nothing else. Staw listed them and this follows the
              * list, with one decision of mine on top of it.
              *
              * His order put the full mixed catalog second. It is last
              * here, because it is the only part that is a grid rather
              * than a row and it never ends - a paged grid in the
              * middle of the page means the three rows under it are
              * below a hundred cards and nobody ever sees them. Rows
              * first, then the endless thing.
              */
            <div className="space-y-7">
              {/*
                * Three shelves, one strip.
                *
                * Staw crossed the stack out: "its taking too much space
                * while it could be shrunk". New stuff, Free stuff and
                * the collection were 316px each and the same shape
                * three times over, so the page spent nearly a thousand
                * pixels before reaching the grid he actually ticked.
                *
                * The labels pick what the strip holds. Nothing is gone:
                * every shelf is still here and "See all" still opens
                * the one being shown.
                */}
              <ShelfRow
                title={STRIPS.find((one) => one.key === strip)?.label ?? 'New stuff'}
                tabs={STRIPS
                  .filter((one) => one.key !== 'kobkob' || kobkob.loading || !!kobkob.data?.length)
                  .map((one) => ({
                    label: one.label,
                    on: strip === one.key,
                    onClick: () => setStrip(one.key),
                  }))}
                items={shown.items}
                loading={shown.loading}
                onOpen={shown.open}
                card={cardFor2}
                empty={shown.empty}
              />

              {/* Everything, mixed, and the only grid on the page. */}
              <section>
                <div className="mb-2.5 flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
                    Everything
                  </h2>
                  <span className="text-xs text-muted">
                    {counting ? 'Looking…' : `${howMany} to look at`}
                  </span>
                </div>
                {grid}
                {tailing}
              </section>
            </div>
          ) : (
            <>
              <div className="mb-4">
                <div className="mb-2.5 flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
                    {shelfLabel}
                  </h2>
                  <span className="text-xs text-muted">
                    {counting ? 'Looking…' : `${howMany} to look at`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">{narrowing}</div>
                {exactPrice}
              </div>

              {grid}
              {tailing}
            </>
          )}

        </div>
      ) : (
        <>
          <Tabs
            value={shelf}
            onChange={setShelf}
            options={SHELVES.map((one) => ({ value: one.value, label: one.label }))}
          />

          {saleLine}

          <Slab bodyClassName="p-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* The avatar page mounts this shelf without a heading above
                  it, so the search has to live on the row instead. */}
              <Input
                className="max-w-xs flex-1"
                placeholder="Name"
                icon={faMagnifyingGlass}
                value={term}
                onChange={(e) => settle(e.target.value)}
              />
              {narrowing}
              {!things.error && (
                <span className="ml-auto text-xs text-muted">
                  {counting ? 'Looking…' : `${howMany} to look at`}
                </span>
              )}
            </div>
            {exactPrice}
          </Slab>

          {grid}
        </>
      )}

      <BuyDialog
        open={!!asking}
        onClose={() => setAsking(null)}
        onBuy={async () => {
          const one = asking
          setAsking(null)
          if (one) await take(one)
        }}
        busy={!!asking && busy === asking.id}
        name={asking?.name ?? ''}
        kind={asking?.kind ?? undefined}
        price={asking ? priceNow(asking, sale.data ?? null) : 0}
        item={asking}
        balance={profile?.pixels ?? 0}
        note={asking?.sells_until
          ? `A limited: it stops selling on ${new Date(asking.sells_until).toLocaleDateString()}.`
          : undefined}
      />

      <FavouritesDialog
        open={showStarred}
        onClose={() => setShowStarred(false)}
        items={starred.data ?? []}
        loading={starred.loading}
        busy={busy}
        canTake={!!profile && !profile.is_guest}
        onTake={(item) => ask(item)}
        onUnstar={(item) => { void favouriteAvatarItem(item.id, false) }}
      />

      <BasketDialog
        open={showBasket}
        onClose={() => setShowBasket(false)}
        lines={basket}
        paying={paying}
        balance={profile?.pixels ?? 0}
        onBuy={() => void (async () => {
          setPaying(true)
          try {
            const got = await buyAvatarItems(basket.map((one) => one.id))
            emptyBasket()
            setShowBasket(false)
            say(got === 1 ? 'Bought. It is yours.' : `Bought all ${got}.`, 'success')
            things.reload()
            onTook?.()
          } catch (error) {
            say(error instanceof Error ? error.message : 'That did not work.', 'error')
          } finally {
            setPaying(false)
          }
        })()}
      />
    </div>
  )
}


/**
 * An outfit on the shelf: what is in it, and what it costs *you*.
 *
 * `costs` is the reader's, not this card's arithmetic: it is the price of
 * the pieces this person does not already own, which is the only number
 * worth showing - two people looking at the same outfit owe different
 * amounts, and a card that says one number for both is wrong for one of
 * them.
 */
function OutfitShelfCard({ outfit, busy, canTake, onTake }: {
  outfit: {
    id: string
    content_id: number
    name: string
    price: number
    costs: number
    owned_already: number
    owner_username: string
    owner_display_name: string
    owner_is_verified: boolean
    owner_is_staff: boolean
    pieces: { slot: string; kind: string; name: string; content_id: number }[]
  }
  busy: boolean
  canTake: boolean
  onTake: () => void
}) {
  const pieces = Array.isArray(outfit.pieces) ? outfit.pieces : []

  return (
    <div className="flex flex-col overflow-hidden kob-cut border-2 border-ink-line bg-ink-card">
      {/*
        * The outfit itself, on a body, rather than a list of the names of
        * the things in it. Staw: "the outfits on the catalog should be in
        * 3d too". A shelf of four-line lists is a spreadsheet of clothes.
        *
        * The whole picture is the link to its own page; the button below
        * still buys it where it stands, because the shelf's job is to let
        * somebody take something without leaving the shelf.
        */}
      <Link
        to={`/catalog/outfit/${outfitTag(outfit.content_id)}`}
        aria-label={`Look at ${outfit.name}`}
        className="relative block"
      >
        <OutfitStage outfitId={outfit.id} className="aspect-[4/5] w-full" />
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link
          to={`/catalog/outfit/${outfitTag(outfit.content_id)}`}
          className="truncate text-sm font-bold hover:text-brand-bright"
        >
          {outfit.name}
        </Link>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="truncate">{outfit.owner_display_name}</span>
          <NameMarks
            username={outfit.owner_username}
            person={{
              is_verified: outfit.owner_is_verified,
              has_staff_badge: outfit.owner_is_staff,
            }}
            className="text-tiny"
          />
        </span>

        <p className="text-mini text-muted">
          {pieces.length} {pieces.length === 1 ? 'piece' : 'pieces'}
          {outfit.owned_already > 0 && <> · you have {outfit.owned_already}</>}
        </p>

        <BuyButton
          className="mt-auto"
          size="sm"
          price={outfit.costs}
          freeLabel="Wear it"
          loading={busy}
          disabled={!canTake}
          onClick={onTake}
        />
      </div>
    </div>
  )
}

export function ShelfCard({ item, busy, canTake, inBasket, onTake, sale }: {
  item: AvatarItem
  busy: boolean
  canTake: boolean
  /** Already put aside, so the control says "in your basket" and undoes it. */
  inBasket: boolean
  onTake: () => void
  /** Whatever sale is on, so a card says the price it will charge. */
  sale: CatalogSale | null
}) {
  // Only the basket line needs a plain address; the card itself draws.
  const picture = cardFor(item)
  const costs = priceNow(item, sale)
  const closed = !!item.sells_until
    && new Date(item.sells_until).getTime() <= Date.now()

  return (
    <div className="relative">
      {!item.price && <FreeCorner />}
      <div className={cn(
        'overflow-hidden kob-cut border-2 border-ink-line bg-ink-card',
        'transition-colors hover:border-brand/60',
      )}>
        {/*
          * The picture and the name open the item's page; the buy button
          * stays a button. A card where everything is a link is a card where
          * buying something is one slip away.
          */}
        <Link
          to={`/catalog/${avatarTag(item.kind, item.content_id)}`}
          draggable={false}
          className="relative grid aspect-square place-items-center overflow-hidden bg-media">
          {/*
            * WornPicture rather than an img: a garment with no saved card
            * is drawn on the mannequin here rather than showing the template
            * sheet, and the torn mark is its own fallback inside.
            */}
          <WornPicture item={item} className="select-none" wholeBundle />

          {/* Down in the corner, which is where Staw asked for it. */}
          {item.sells_until && (
            <span className={cn(
              'absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5',
              'text-tiny font-bold uppercase tracking-wide backdrop-blur-sm',
              closed ? 'bg-ink/85 text-white/60' : 'bg-warn/90 text-ink',
            )}>
              <Glyph icon={faClock} />
              {closed ? 'Closed' : 'Limited'}
            </span>
          )}
        </Link>
        <div className="space-y-2 p-3">
          <h3 className="truncate text-sm font-bold">
            <Link
              to={`/catalog/${avatarTag(item.kind, item.content_id)}`}
              className="transition-colors hover:text-link"
            >
              {item.name}
            </Link>
          </h3>
          <Byline item={item} className="text-xs" />
          {closed && !item.owned ? (
            <Button block size="sm" disabled>Closed</Button>
          ) : (
            <div className="flex items-center gap-1.5">
              <BuyButton
                className="flex-1"
                size="sm"
                price={costs}
                owned={item.owned}
                ownedLabel="Wear it"
                freeLabel="Take it"
                loading={busy}
                disabled={!canTake}
                onClick={onTake}
              />
              {/*
                * Putting something aside is not buying it, so it is its own
                * small control beside the one that spends Brix rather than a
                * second full-width button next to it.
                */}
              {!item.owned && (
                <button
                  type="button"
                  aria-label={inBasket ? `Take ${item.name} out of your basket` : `Put ${item.name} in your basket`}
                  aria-pressed={inBasket}
                  disabled={!canTake}
                  onClick={() => (inBasket
                    ? takeOutOfBasket(item.id)
                    : putInBasket({
                      id: item.id,
                      name: item.name,
                      kind: item.kind,
                      price: costs,
                      picture,
                    }))}
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 text-xs transition-colors',
                    'disabled:cursor-not-allowed disabled:opacity-40',
                    inBasket
                      ? 'border-brand bg-brand/15 text-white'
                      : 'border-ink-line text-white/55 hover:border-brand/60 hover:text-white',
                  )}
                >
                  <Glyph icon={inBasket ? faCheck : faBasketShopping} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
