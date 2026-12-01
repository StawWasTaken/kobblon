import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import { Avatar } from '@/components/ui/Avatar'
import {
  faMagnifyingGlass, faXmark, faShirt, faClockRotateLeft, faArrowRight,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { listWorlds, listPeople } from '@/lib/api'
import type { World, Profile } from '@/types/db'
import { avatarOf, nameOf } from '@/lib/avatars'
import { profileLink, worldLink } from '@/lib/links'
import { formatCount } from '@/lib/format'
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
  { tab: 'spaces', label: 'Worlds', icon: faShirt, art: 'world' },
  { tab: 'people', label: 'People', icon: faShirt, art: 'search-user' },
  { tab: 'create', label: 'Creator Marketplace', icon: faShirt, art: 'assets' },
  { tab: 'catalog', label: 'Catalog', icon: faShirt },
  { tab: 'communities', label: 'Communities', icon: faShirt, art: 'users' },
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

function remember(term: string) {
  try {
    const had = recent()
    const next = [term, ...had.filter((one) => one !== term)].slice(0, 5)
    localStorage.setItem(RECENT, JSON.stringify(next))
  } catch {
    /* A browser with storage switched off still searches. */
  }
}

function recent(): string[] {
  try {
    const held = JSON.parse(localStorage.getItem(RECENT) ?? '[]')
    return Array.isArray(held) ? held.filter((one) => typeof one === 'string').slice(0, 5) : []
  } catch {
    return []
  }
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
      setLooking(false)
      return
    }

    let alive = true
    setLooking(true)
    const timer = window.setTimeout(() => {
      void Promise.all([
        listWorlds({ search: wanted, sort: 'trending', limit: 4 }).catch(() => []),
        listPeople({ search: wanted, limit: 3 }).catch(() => []),
      ]).then(([foundWorlds, foundPeople]) => {
        if (!alive) return
        setWorlds(foundWorlds)
        setPeople(foundPeople)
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
    | { kind: 'scope'; tab: string }
    | { kind: 'recent'; text: string }

  const rows: Row[] = query
    ? [
      ...worlds.map((world) => ({ kind: 'world', world }) as Row),
      ...people.map((person) => ({ kind: 'person', person }) as Row),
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
          className="h-9 w-full rounded-lg border-2 border-onbrand/15 bg-field pl-9 pr-9 text-sm text-onbrand placeholder:text-onbrand/45 transition-colors focus:border-brand-bright"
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
          className="kob-face absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[26rem] animate-pop-in overflow-y-auto rounded-2xl border-2 border-b-4 border-ink-line bg-ink-card p-1.5 shadow-pop kob-scroll"
        >
          {!query && !!lately.length && label('You looked for')}
          {!query && lately.map((text) => {
            n += 1
            return row({ kind: 'recent', text }, n, (
              <>
                <Glyph icon={faClockRotateLeft} className="w-4 shrink-0 text-white/30" />
                <span className="min-w-0 flex-1 truncate font-bold">{text}</span>
              </>
            ))
          })}

          {!!query && !!worlds.length && label('Worlds')}
          {!!query && worlds.map((world) => {
            n += 1
            return row({ kind: 'world', world }, n, (
              <>
                {world.emblem_url
                  ? (
                    <img
                      src={world.emblem_url}
                      alt=""
                      className="size-9 shrink-0 rounded-lg border-2 border-ink-line object-cover"
                    />
                  )
                  : (
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-ink-line bg-ink-raised">
                      <Icon name="world" className="w-4 text-white/35" />
                    </span>
                  )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    <Marked text={world.name} term={query} />
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {world.visit_count
                      ? `${formatCount(world.visit_count)} visits`
                      : 'A World'}
                  </span>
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

          {!!query && looking && !worlds.length && !people.length && (
            <li className="px-3 py-2 text-xs text-muted">Looking…</li>
          )}

          {!!query && label('Search all of')}
          {!!query && searchScopes.map((scope) => {
            n += 1
            return row({ kind: 'scope', tab: scope.tab }, n, (
              <>
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-ink-line bg-ink-raised">
                  {scope.art
                    ? <Icon name={scope.art} className="w-4 text-white/45" />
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
