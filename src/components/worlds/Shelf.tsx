import { Picture } from '@/components/brand/Picture'
import { Children } from 'react'
import { useRail } from '@/hooks/useRail'
import { Link } from 'react-router-dom'
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { worldLink } from '@/lib/links'
import { WorldStats } from '@/components/worlds/WorldStats'
import { WorldCard } from '@/components/worlds/WorldCard'
import { cn } from '@/lib/cn'
import { Slab } from '@/components/ui/Slab'
import { worldEmblem, worldThumbnail } from '@/lib/worldart'
import { WorldArt } from '@/components/worlds/WorldArt'
import type { World } from '@/types/db'

/**
 * A shelf of Worlds that slides sideways.
 *
 * Home had one of these and Discover had none, so the two pages about the
 * same Worlds looked like two products. It lives here now and both import
 * it, which is the rule for anything shared: built once, used twice.
 *
 * The heading is the link. A title with a chevron after it reads as "there
 * is more of this through here" without a second control saying so, and a
 * row that has no more to show simply does not get one.
 */
export function Shelf({ title, note, more, children, empty, inside, className }: {
  title: string
  note?: string
  more?: { to: string; label?: string } | { onClick: () => void; label?: string }
  children: React.ReactNode
  /*
   * What stands in for the shelf when it has nothing on it.
   *
   * Without this a quiet shelf drew its heading, then eighty pixels of
   * nothing, and then whatever the page put underneath saying the same
   * thing - a title over a hole. Home carried its own copy of this for
   * months while Discover had none; it belongs on the shelf both pages
   * use.
   */
  empty?: React.ReactNode
  /*
   * One section of a bigger card rather than a card of its own.
   *
   * Staw, on the home page: "for the homepage worlds make it so its one
   * card for the worlds+communities+ad". Eight boxes stacked with a gap
   * between each is eight borders down one page; inside one box the
   * shelves are divided by a rule and the page reads as a single thing
   * with parts, which is what the reference does.
   */
  inside?: boolean
  className?: string
}) {
  const { track, can, nudge, measure, scrollable } = useRail(children)
  const bare = !Children.toArray(children).length

  /*
   * The name of a shelf, underlined by hand.
   *
   * The same short crayon stroke the At Kobblon panels and the row
   * headings wear, so a shelf on Home and a panel on What is Kobblon are
   * plainly the same website. Decoration, so nothing reads it.
   */
  /*
   * The name of a shelf, on the strip of the box it names.
   *
   * It was a floating heading with a crayon stroke under it, which is
   * `docs/compact.md` rule one and rule five in one line: a heading in
   * the gap needs the gap, and a hand-drawn underline is decoration. A
   * shelf is a named box now, the same as every other named thing here.
   */
  const head = (
    <span className="inline-flex items-center gap-1.5">
      <span className="truncate">{title}</span>
      {more && <Glyph icon={faChevronRight} className="text-mini text-muted" />}
    </span>
  )

  const arrows = (
    <div className={cn('flex items-center gap-1', bare && 'hidden')}>
      {more && 'to' in more && (
        <Link to={more.to} className="mr-1.5 hidden text-xs font-bold text-link hover:underline sm:inline">
          {more.label ?? 'Show all'}
        </Link>
      )}
      {more && 'onClick' in more && (
        <button
          type="button"
          onClick={more.onClick}
          className="mr-1.5 hidden text-xs font-bold text-link hover:underline sm:inline"
        >
          {more.label ?? 'Show all'}
        </button>
      )}
      {/* Only where there is somewhere to go. A rail that fits on the
          screen has nothing to scroll, and two buttons over it that move
          nothing are a control lying about what the page does. */}
      {scrollable && ([-1, 1] as const).map((way) => (
        <button
          key={way}
          type="button"
          onClick={() => nudge(way)}
          disabled={way === -1 ? !can.left : !can.right}
          aria-label={way === -1 ? `Scroll ${title} left` : `Scroll ${title} right`}
          className="hidden h-7 w-7 place-items-center rounded-lg border-2 border-ink-line bg-ink-raised text-muted transition-colors hover:bg-ink-hover hover:text-white disabled:pointer-events-none disabled:opacity-35 sm:grid"
        >
          <Glyph icon={way === -1 ? faChevronLeft : faChevronRight} className="text-xs" />
        </button>
      ))}
    </div>
  )

  const named = !more ? head : 'to' in more ? (
    <Link to={more.to} className="min-w-0 uppercase hover:text-white">{head}</Link>
  ) : (
    <button type="button" onClick={more.onClick} className="min-w-0 uppercase hover:text-white">
      {head}
    </button>
  )

  const rail = bare && empty ? empty : (
    <div
      ref={track}
      onScroll={measure}
      /*
        * The room a hovered card needs.
        *
        * `WorldCard`'s hover panel reaches past the card on every side,
        * and `overflow-x-auto` clips it vertically as well - the
        * applications session found this from the outside and could not
        * fix it from there, correctly: the shelf is the thing that has to
        * know. Padding rather than `overflow-visible`, which a scroller
        * cannot have on one axis only.
        */
      className="-mx-3 -my-2 flex gap-3 overflow-x-auto px-3 pb-14 pt-2 kob-scroll"
    >
      {children}
    </div>
  )

  if (inside) {
    return (
      <section className={cn('border-b-2 border-ink-line/70 px-3 py-3 last:border-b-0', className)}>
        <div className="mb-2 flex items-center gap-2.5">
          {note && (
            <span className="hidden text-tiny font-bold uppercase tracking-wide text-white/30 lg:inline">
              {note}
            </span>
          )}
          <h2 className="order-first min-w-0 font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
            {named}
          </h2>
          <div className="ml-auto shrink-0">{arrows}</div>
        </div>
        {rail}
      </section>
    )
  }

  return (
    <Slab
      className={cn('mb-4', className)}
      bodyClassName="p-3"
      title={named}
      aside={
        <>
          {note && (
            <span className="mr-1 hidden text-tiny font-bold uppercase tracking-wide text-white/35 lg:inline">
              {note}
            </span>
          )}
          {arrows}
        </>
      }
    >
      {rail}
    </Slab>
  )
}

/**
 * One World on a shelf: the same drawing as everywhere else, at a width
 * that lets eight of them fit across.
 *
 * It used to be its own copy of the square tile. It is `WorldCard` with a
 * width on it now, so a shelf and a grid cannot drift apart again - which
 * is how the page ended up with two ways of drawing a World in the first
 * place.
 */
export function WorldTile({ world }: { world: World }) {
  return <WorldCard world={world} creator={false} className="w-[7.5rem] shrink-0 sm:w-36" />
}

/**
 * A World given the room to be looked at rather than scanned: the cover,
 * with its mark and its name over the bottom of it.
 *
 * The top of a page that is otherwise a wall of small squares. Four of them
 * across a desktop, one and a bit on a phone so it is plainly a row.
 */
export function WorldFeature({ world }: { world: World }) {
  return (
    <Link
      to={worldLink(world)}
      className="group relative block aspect-[16/9] w-72 shrink-0 overflow-hidden kob-cut border-2 border-ink-line bg-media transition-colors hover:border-brand sm:w-[22rem]"
    >
      {/* A World's first picture may be a video, and then it plays muted
          wherever the World is drawn wide. */}
      {world.cover_is_video && world.cover_url ? (
        <WorldArt world={world} alt={world.name} />
      ) : (
        <Picture
          src={worldThumbnail(world)}
          alt={world.name}
          className="h-full w-full"
          pictureClassName="transition-transform duration-500 group-hover:scale-[1.04]"
        />
      )}

      <span className="absolute inset-x-0 bottom-0 flex items-end gap-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-3 pt-6">
        <Picture
          src={worldEmblem(world)}
          alt={world.name}
          className="h-9 w-9 shrink-0 rounded-lg border-2 border-white/20"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-extrabold text-[#fff]">{world.name}</span>
          <WorldStats world={world} className="text-[#fff]/75" />
        </span>
      </span>
    </Link>
  )
}
