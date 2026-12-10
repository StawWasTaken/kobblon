import { useEffect, useMemo, useRef, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'

export type EmojiGroup = {
  name: string
  slug: string
  emojis: { emoji: string; name: string; slug: string; emoji_version: string }[]
}

/*
 * The emoji list, loaded once for the whole tab.
 *
 * It is a few hundred kilobytes of names, so it is imported when somebody
 * first wants it rather than carried in the bundle - and held afterwards,
 * because the card and the `:` suggestions both read it and loading it
 * twice would be a second copy of the same megabyte.
 *
 * One rule carried over from the applications' card and worth keeping: the
 * list is ahead of the drawings. Anything newer than Unicode 15 is left
 * out, because an emoji the machine cannot draw is a blank square somebody
 * presses and sends.
 */
let held: EmojiGroup[] | null = null
let loading: Promise<EmojiGroup[]> | null = null

export function loadEmoji(): Promise<EmojiGroup[]> {
  if (held) return Promise.resolve(held)
  if (loading) return loading
  loading = import('unicode-emoji-json/data-by-group.json')
    .then((all) => {
      const rows = Object.values(all.default ?? all) as EmojiGroup[]
      held = rows.map((group) => ({
        ...group,
        emojis: group.emojis.filter((one) => Number(one.emoji_version) <= 15),
      }))
      return held
    })
    .catch(() => {
      held = []
      return held
    })
  return loading
}

/** What is already in hand, for a list that cannot wait for a promise. */
export const emojiHeld = () => held

/**
 * The emoji card.
 *
 * The shape is the applications' card, class for class where a class means
 * the same thing on both sides: the card is part of the panel rather than
 * something floating over it, it has its own search and its own strip of
 * categories, and the cells are a grid that fills whatever width the
 * window is.
 *
 * The one deliberate difference is what is drawn in the cells. Theirs
 * draws Twemoji pictures; ours writes the character and lets the Twemoji
 * *font* draw it, which the whole website already loads for exactly this
 * reason. Same drawings, no element inserted into anybody's text.
 *
 * Everything here presses on `mousedown` with the default prevented. The
 * box has to keep the caret: an emoji inserted after the box has lost it
 * lands at the start of the message, or nowhere.
 */
/** The one emoji everybody pictures when they think of each category. */
const FACE: Record<string, string> = {
  'smileys-emotion': '😀',
  'people-body': '👋',
  'animals-nature': '🐻',
  'food-drink': '🍔',
  'travel-places': '🚀',
  activities: '⚽',
  objects: '💡',
  symbols: '❤️',
  flags: '🏁',
}

export function EmojiCard({ onPick, onClose }: {
  onPick: (emoji: string) => void
  onClose: () => void
}) {
  const [groups, setGroups] = useState<EmojiGroup[] | null>(emojiHeld())
  const [term, setTerm] = useState('')
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    void loadEmoji().then((all) => { if (live) setGroups(all) })
    return () => { live = false }
  }, [])

  const shown = useMemo(() => {
    if (!groups) return []
    const want = term.trim().toLowerCase()
    return groups
      .map((group) => ({
        ...group,
        emojis: want ? group.emojis.filter((one) => one.name.includes(want)) : group.emojis,
      }))
      .filter((group) => group.emojis.length)
  }, [groups, term])

  /** Which section the list is sitting in, so the rail says where you are. */
  const [here, setHere] = useState<string | null>(null)

  /* Pressing a category takes the list to it. Nothing is hidden: the other
     eight are still there, under and over it, which is how anybody who
     came for a category next to the one they pressed finds it. */
  const jump = (slug: string) => {
    const box = list.current
    const to = box?.querySelector<HTMLElement>(`[data-slug="${slug}"]`)
    if (!box || !to) return
    box.scrollTo({ top: to.offsetTop - box.offsetTop, behavior: 'smooth' })
    setHere(slug)
  }

  /* A search scrolls back to the top, or it looks like nothing happened
     when somebody types while the list is halfway down. */
  useEffect(() => { list.current?.scrollTo({ top: 0 }) }, [term])

  /* And the rail follows the list, not only the other way round: scroll
     into the animals and the bear lights up. Without this the rail is
     right once and then quietly lying. */
  useEffect(() => {
    const box = list.current
    if (!box) return
    const onScroll = () => {
      const tops = Array.from(box.querySelectorAll<HTMLElement>('[data-slug]'))
      const at = box.scrollTop + 8
      let found: string | null = null
      for (const one of tops) {
        if (one.offsetTop - box.offsetTop <= at) found = one.dataset.slug ?? null
      }
      setHere(found)
    }
    onScroll()
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => box.removeEventListener('scroll', onScroll)
  }, [shown])

  return (
    <div className="animate-pop-in flex h-[19rem] shrink-0 border-t border-ink-line">
      {/*
        * The categories, down the side, as pictures.
        *
        * Staw: "i dont want a horizontal scrOlLING bar with TEXT i want a
        * vertical ICON categories". A row of nine words above a grid of
        * emoji was a second thing to read before you could look at the
        * first, and it scrolled sideways, which is the one gesture nobody
        * makes on purpose. Each category wears the emoji everybody already
        * pictures when they think of it, and pressing one takes the list
        * to that section rather than hiding the other eight.
        */}
      {groups && groups.length > 0 && (
        <div className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-ink-line py-2 kob-scroll">
          {groups.map((group) => (
            <button
              key={group.slug}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => jump(group.slug)}
              title={group.name}
              aria-label={group.name}
              className={cn(
                'grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg leading-none transition-colors',
                here === group.slug
                  ? 'bg-brand/25'
                  : 'opacity-60 hover:bg-white/10 hover:opacity-100',
              )}
            >
              {FACE[group.slug] ?? group.emojis[0]?.emoji ?? '🙂'}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="px-2.5 pb-1.5 pt-2">
          <div className="flex items-center gap-2 rounded-lg border-2 border-ink-line bg-ink/40 px-2.5 py-1.5">
            <Glyph icon={faMagnifyingGlass} className="text-mini text-muted" />
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              /* Every key is stopped here: the dock listens for keys of its
                 own, and typing "k" into a search field should not trip one. */
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Escape') onClose()
              }}
              placeholder="Search emoji"
              aria-label="Search emoji"
              className="min-w-0 flex-1 bg-transparent text-note placeholder:text-muted focus:outline-none"
            />
          </div>
        </div>

        <div ref={list} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2.5 pb-2 kob-scroll">
          {!groups && <p className="p-4 text-center text-xs text-muted">Loading…</p>}
          {groups && !shown.length && (
            <p className="p-4 text-center text-xs text-muted">Nothing like that.</p>
          )}
          {shown.map((group) => (
            <section key={group.slug} data-slug={group.slug} className="mb-1.5">
              {/* Stuck to the top while its own emoji scroll past, so the
                  name of what you are looking at is always on screen. */}
              <p className="sticky top-0 z-10 bg-ink-card/95 px-0.5 pb-1 pt-1 text-mini font-extrabold uppercase tracking-wide text-muted backdrop-blur">
                {group.name}
              </p>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1">
                {group.emojis.map((one) => (
                  <button
                    key={one.slug}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onPick(one.emoji)}
                    title={one.name}
                    className="grid h-10 place-items-center rounded-lg text-[1.35rem] leading-none transition-colors hover:bg-white/10"
                  >
                    {one.emoji}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
