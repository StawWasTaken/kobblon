import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import { Picture } from '@/components/brand/Picture'
import { WornPicture } from '@/components/catalog/WornPicture'
import { Price } from '@/components/brand/Currency'
import { avatarTag, avatarKindLabels } from '@/lib/kinds'
import { Avatar } from '@/components/ui/Avatar'
import { WorldStats } from '@/components/worlds/WorldStats'
import {
  faMagnifyingGlass, faXmark, faShirt, faClockRotateLeft, faArrowRight,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { listWorlds, listPeople, avatarShelf } from '@/lib/api'
import type { World, Profile, AvatarItem } from '@/types/db'
import { avatarOf, nameOf } from '@/lib/avatars'
import { profileLink, worldLink } from '@/lib/links'
import { worldEmblem } from '@/lib/worldart'
import { cn } from '@/lib/cn'

/**
 * The same tabs the search page opens on, so the two always agree.
 *
 * The marks are Kobblon's own where Kobblon has one - Staw's rule: "if
 * fontawesome has an overview icon but we also do then prioritze ours".
 * People wears `search-user`, which is the drawing made for exactly this.
 * The Catalog keeps a glyph, because there is no shirt in the set.
 */
export const searchScopes: {
  tab: string
  label: string
  icon: IconDefinition
  art?: KobIcon
}[] = [
  { tab: 'spaces', label: 'Worlds', icon: faShirt, art: 'workspace/world' },
  { tab: 'people', label: 'People', icon: faShirt, art: 'search-user' },
  { tab: 'catalog', label: 'Catalog', icon: faShirt },
  { tab: 'communities', label: 'Communities', icon: faShirt, art: 'users' },
  { tab: 'create', label: 'Creator Marketplace', icon: faShirt, art: 'assets' },
]

/**
 * Each kind of thing is searched where it lives: Worlds in Discover,
 * people on People, Communities on Communities, content in the
 * marketplace, things to wear in the Catalog. The bar hands you over to
 * the right one with your words already in its box, rather than showing
 * five thin copies of those pages on one results screen.
 */
const destinations: Record<string, (query: string) => string> = {
  spaces: (q) => `/discover?q=${encodeURIComponent(q)}`,
  people: (q) => `/people?q=${encodeURIComponent(q)}`,
  communities: (q) => `/communities?q=${encodeURIComponent(q)}`,
  create: (q) => `/create/marketplace?q=${encodeURIComponent(q)}`,
  catalog: (q) => `/catalog?q=${encodeURIComponent(q)}`,
}

/** The last few things somebody looked for, in this browser and nowhere else. */
const RECENT = 'kobblon:searched'
/** A search is kept five days, then it ages out on its own. */
const KEEP = 5 * 24 * 60 * 60 * 1000

type Searched = { term: string; at: number }

/**
 * The stored list, newest first, with anything older than five days dropped
 * on the way out.
 *
 * Staw: "make it so you can remove old searches (and they also get removed
 * automatically after 5 days)". The second half lives here - nothing has to
 * run on a timer, because the only moment a stale search matters is when the
 * list is about to be shown, and that is exactly when this is asked.
 */
function searched(): Searched[] {
  try {
    const held = JSON.parse(localStorage.getItem(RECENT) ?? '[]')
    if (!Array.isArray(held)) return []
    const now = Date.now()
    return held
      // An older build kept bare strings; carry them over dated to now, so
      // they get the full five days rather than vanishing the moment they load.
      .map((one): Searched | null =>
        typeof one === 'string'
          ? { term: one, at: now }
          : one && typeof one.term === 'string' && typeof one.at === 'number'
            ? { term: one.term, at: one.at }
            : null)
      .filter((one): one is Searched => !!one && now - one.at < KEEP)
      .slice(0, 5)
  } catch {
    return []
  }
}

function save(list: Searched[]) {
  try {
    localStorage.setItem(RECENT, JSON.stringify(list.slice(0, 5)))
  } catch {
    /* A browser with storage switched off still searches. */
  }
}

/** The terms alone, which is what the list draws. */
function recent(): string[] {
  return searched().map((one) => one.term)
}

function remember(term: string) {
  const had = searched().filter((one) => one.term !== term)
  save([{ term, at: Date.now() }, ...had])
}

/** Take one off by hand, and hand back what is left to redraw. */
function forget(term: string): string[] {
  const left = searched().filter((one) => one.term !== term)
  save(left)
  return left.map((one) => one.term)
}

/** The part of a name somebody actually typed, in the brand colour. */
function Marked({ text, term }: { text: string; term: string }) {
  const at = text.toLowerCase().indexOf(term.toLowerCase())
  if (at < 0 || !term) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-extrabold text-brand-bright">
        {text.slice(at, at + term.length)}
      </mark>
      {text.slice(at + term.length)}
    </>
  )
}

/**
 * The search bar, which answers before it hands you over.
 *
 * It used to be five rows saying "your words, in Worlds" and nothing
 * else: every search cost a page load before you found out whether the
 * thing you were looking for existed. Staw: "maybe we do like roblox for
 * the worlds when you type something that looks like the name of a world
 * then it shows multiple matching world results yk?".
 *
 * So the first thing in the list is the answer - the Worlds and the
 * people whose names match, with their pictures - and the five scopes
 * are underneath for when what you want is the whole list. With an empty
 * box it offers what you looked for last instead, which costs nothing
 * and is right surprisingly often.
 */
export function SearchBar({ className }: { className?: string }) {
  const navigate = useNavigate()
  const [term, setTerm] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [worlds, setWorlds] = useState<World[]>([])
  const [people, setPeople] = useState<Profile[]>([])
  const [items, setItems] = useState<AvatarItem[]>([])
  const [looking, setLooking] = useState(false)
  const [lately, setLately] = useState<string[]>([])
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [])

  /*
   * What matches, asked for while somebody is still typing.
   *
   * Two hundred milliseconds after the last keystroke, not on every one:
   * a four-letter word is four requests otherwise, and the first three
   * are answers to questions nobody finished asking. `alive` drops a
   * reply that arrives after the word has moved on, which is the one way
   * this goes wrong - a slow request for "ob" landing on top of the
   * results for "obby".
   */
  useEffect(() => {
    const wanted = term.trim()
    if (wanted.length < 2) {
      setWorlds([])
      setPeople([])
      setItems([])
      setLooking(false)
      return
    }

    let alive = true
    setLooking(true)
    const timer = window.setTimeout(() => {
      void Promise.all([
        listWorlds({ search: wanted, sort: 'trending', limit: 4 }).catch(() => []),
        listPeople({ search: wanted, limit: 3 }).then((got) => got.people).catch(() => []),
        /* Staw: "make it so in the search bar it also proposes matching
           results from the catalog". Three, like the people - the Worlds
           get four because a World is what most searches are for. */
        avatarShelf(null, wanted, 3).catch(() => []),
      ]).then(([foundWorlds, foundPeople, foundItems]) => {
        if (!alive) return
        setWorlds(foundWorlds)
        setPeople(foundPeople)
        setItems(foundItems)
        setLooking(false)
      })
    }, 200)

    return () => { alive = false; window.clearTimeout(timer) }
  }, [term])

  const query = term.trim()
  const showing = open && (query.length > 0 || lately.length > 0)

  /*
   * One flat list of everything the arrow keys walk through, in the order
   * it is drawn. Built rather than tracked, so the keyboard and the eye
   * cannot disagree about what is third.
   */
  type Row =
    | { kind: 'world'; world: World }
    | { kind: 'person'; person: Profile }
    | { kind: 'item'; item: AvatarItem }
    | { kind: 'scope'; tab: string }
    | { kind: 'recent'; text: string }

  const rows: Row[] = query
    ? [
      ...worlds.map((world) => ({ kind: 'world', world }) as Row),
      ...people.map((person) => ({ kind: 'person', person }) as Row),
      ...items.map((item) => ({ kind: 'item', item }) as Row),
      ...searchScopes.map((scope) => ({ kind: 'scope', tab: scope.tab }) as Row),
    ]
    : lately.map((text) => ({ kind: 'recent', text }) as Row)

  const take = (row: Row) => {
    setOpen(false)
    if (row.kind === 'world') {
      remember(query)
      navigate(worldLink(row.world))
      return
    }
    if (row.kind === 'person') {
      remember(query)
      navigate(profileLink(row.person))
      return
    }
    if (row.kind === 'item') {
      remember(query)
      navigate(`/catalog/${avatarTag(row.item.kind, row.item.content_id)}`)
      return
    }
    if (row.kind === 'recent') {
      setTerm(row.text)
      setOpen(true)
      return
    }
    if (!query) return
    remember(query)
    navigate((destinations[row.tab] ?? destinations.spaces)(query))
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || !rows.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % rows.length) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + rows.length) % rows.length) }
    if (e.key === 'Escape') setOpen(false)
  }

  const row = (one: Row, i: number, inside: React.ReactNode) => (
    <li key={`${one.kind}-${i}`}>
      <button
        type="button"
        role="option"
        aria-selected={i === active}
        onMouseEnter={() => setActive(i)}
        onClick={() => take(one)}
        className={cn(
          'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors',
          i === active ? 'bg-ink-hover' : 'hover:bg-ink-hover',
        )}
      >
        {inside}
      </button>
    </li>
  )

  const label = (text: string) => (
    <li className="px-3 pb-1 pt-2 font-display text-mark font-extrabold uppercase tracking-[0.16em] text-white/30">
      {text}
    </li>
  )

  let n = -1

  return (
    <div ref={root} className={cn('relative', className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          const chosen = rows[active]
          if (chosen) take(chosen)
          else if (query) { remember(query); setOpen(false); navigate(destinations.spaces(query)) }
        }}
      >
        <label htmlFor="app-search" className="sr-only">Search Kobblon</label>
        <Glyph
          icon={faMagnifyingGlass}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-onbrand/50"
        />
        <input
          id="app-search"
          value={term}
          onChange={(e) => { setTerm(e.target.value); setOpen(true); setActive(0) }}
          onFocus={() => { setLately(recent()); setOpen(true) }}
          onKeyDown={onKeyDown}
          placeholder="Search"
          autoComplete="off"
          role="combobox"
          aria-expanded={showing}
          aria-controls="search-scopes"
          className={cn(
            'h-9 w-full border-2 border-onbrand/15 bg-field pl-9 pr-9 text-sm text-onbrand placeholder:text-onbrand/45 transition-colors focus:border-brand',
            // Open, the box and its results are one piece: the bottom goes
            // square and the whole frame turns brand, so the stroke runs
            // straight down into the list below without a seam or a gap.
            showing ? 'rounded-t-lg rounded-b-none border-brand' : 'rounded-lg',
          )}
        />
        {term && (
          <button
            type="button"
            onClick={() => { setTerm(''); setOpen(false) }}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-onbrand/45 hover:text-onbrand"
          >
            <Glyph icon={faXmark} />
          </button>
        )}
      </form>

      {showing && (
        <ul
          id="search-scopes"
          role="listbox"
          className="kob-face absolute left-0 right-0 top-full z-50 max-h-[26rem] animate-pop-in overflow-y-auto rounded-b-2xl rounded-t-none border-2 border-t-0 border-brand bg-ink-card p-1.5 shadow-pop kob-scroll"
        >
          {!query && !!lately.length && label('You looked for')}
          {!query && lately.map((text) => {
            n += 1
            const i = n
            return (
              <li
                key={`recent-${i}`}
                className={cn(
                  'group/recent flex items-center rounded-xl pr-1 transition-colors',
                  i === active ? 'bg-ink-hover' : 'hover:bg-ink-hover',
                )}
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => take({ kind: 'recent', text })}
                  className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left text-sm"
                >
                  <Glyph icon={faClockRotateLeft} className="w-4 shrink-0 text-white/30" />
                  <span className="min-w-0 flex-1 truncate font-bold">{text}</span>
                </button>
                {/* Off the list by hand - shown on hover and whenever the
                    keyboard lands on the row, so it is reachable without a
                    mouse. Staw: "make it so you can remove old searches". */}
                <button
                  type="button"
                  aria-label={`Forget “${text}”`}
                  onMouseEnter={() => setActive(i)}
                  onClick={(e) => { e.stopPropagation(); setLately(forget(text)) }}
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-lg text-white/35 transition hover:bg-ink-raised hover:text-white',
                    'opacity-0 group-hover/recent:opacity-100 focus-visible:opacity-100',
                    i === active && 'opacity-100',
                  )}
                >
                  <Glyph icon={faXmark} className="text-xs" />
                </button>
              </li>
            )
          })}

          {!!query && !!worlds.length && label('Worlds')}
          {!!query && worlds.map((world) => {
            n += 1
            return row({ kind: 'world', world }, n, (
              <>
                {/* The emblem drawn the one way it is everywhere - the
                    generated fallback rather than a hole when a World has
                    no picture yet - a bit bigger than a line of text so a
                    row is a thing you recognise, not a label. */}
                <span className="relative size-11 shrink-0 overflow-hidden rounded-xl border-2 border-b-[3px] border-ink-line bg-media">
                  <Picture src={worldEmblem(world)} alt="" className="h-full w-full" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold leading-tight">
                    <Marked text={world.name} term={query} />
                  </span>
                  {/* The two numbers off the card itself: how people rated
                      it, and how many are in it right now. Staw's screenshot
                      of a World card is what this is - the 78% and the live
                      count, in the search as on the shelf. */}
                  <WorldStats world={world} className="mt-0.5" />
                </span>
              </>
            ))
          })}

          {!!query && !!people.length && label('People')}
          {!!query && people.map((person) => {
            n += 1
            return row({ kind: 'person', person }, n, (
              <>
                <Avatar src={avatarOf(person)} personId={person.id} name={nameOf(person)} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    <Marked text={nameOf(person)} term={query} />
                  </span>
                  <span className="block truncate text-xs text-muted">@{person.username}</span>
                </span>
              </>
            ))
          })}

          {!!query && !!items.length && label('Catalog')}
          {!!query && items.map((item) => {
            n += 1
            return row({ kind: 'item', item }, n, (
              <>
                {/* The item as it is worn, which is how every other shelf
                    on the site draws one - a flat file would be a
                    different picture of the same thing in the one place
                    somebody is comparing them. */}
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-b-[3px] border-ink-line bg-media">
                  <WornPicture item={item} className="select-none" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold leading-tight">
                    <Marked text={item.name} term={query} />
                  </span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                    <span className="truncate">{avatarKindLabels[item.kind] ?? item.kind}</span>
                    <Price amount={item.price} className="shrink-0 text-mini font-bold" />
                  </span>
                </span>
              </>
            ))
          })}

          {!!query && looking && !worlds.length && !people.length && !items.length && (
            <li className="px-3 py-2 text-xs text-muted">Looking…</li>
          )}

          {!!query && label('Search all of')}
          {!!query && searchScopes.map((scope) => {
            n += 1
            return row({ kind: 'scope', tab: scope.tab }, n, (
              <>
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-ink-line bg-ink-raised">
                  {scope.art
                    /* `tone`, or a Workspace drawing keeps its own
                       colours and the red planet shouts out of a row of
                       grey marks. The website tints; only the Workspace
                       keeps the picture. */
                    ? <Icon name={scope.art} tone="currentColor" className="w-4 text-white/45" />
                    : <Glyph icon={scope.icon} className="text-white/45" />}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-bold">{query}</span>
                  <span className="text-muted"> in {scope.label}</span>
                </span>
                <Glyph icon={faArrowRight} className="shrink-0 text-xs text-white/25" />
              </>
            ))
          })}
        </ul>
      )}
    </div>
  )
}
