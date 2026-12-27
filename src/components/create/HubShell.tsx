import { Link, NavLink } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { KobIcon } from '@/components/brand/Icon'

/**
 * The Hub's shell, which is no longer a wall of nine down the side.
 *
 * Staw, for the third time: "you still didnt redesign the whole creator
 * hub, youve just modernized it, its still the same layout & design",
 * and "didnt respect my two rules i gave u about not overcrowded, space
 * & DESIGN".
 *
 * He is right, and the rail was the proof. Eight rooms, each with a
 * mark, a name and a note, pinned beside every page for ever: that is
 * twenty-four things to read before the page you asked for begins, and
 * it is the same sidebar-and-content shape the Hub has always had. A
 * nicer rail is still a rail.
 *
 * So the Hub has a front door now. `/create` is the rooms themselves,
 * big and spaced out, and nothing else is competing with them. Once you
 * are in a room there is this bar instead: the way back, where you are,
 * and one press to any other room. Eight rooms are still one press
 * away, which is what the rail was for, and none of them is on screen
 * while you work.
 */
export function HubBar({ title, icon, action }: {
  title: string
  icon: IconDefinition
  /** The one thing to do in this room, if there is one. */
  action?: React.ReactNode
}) {
  return (
    <div className="mb-5 flex items-center gap-3">
      {/* Back only where the rail is not: on a phone it is the one way
          out of a room, on a desktop the rail is already there. */}
      <Link
        to="/create"
        className="grid h-10 w-10 shrink-0 place-items-center kob-cut border-2 border-ink-line bg-ink-raised text-muted transition-colors hover:border-forge hover:text-white lg:hidden"
        aria-label="Back to the Creator Hub"
      >
        <Glyph icon={faArrowLeft} />
      </Link>

      <span className="grid h-10 w-10 shrink-0 place-items-center kob-cut border-2 border-forge-deep bg-forge text-on-art">
        <Glyph icon={icon} />
      </span>

      <h1 className="min-w-0 flex-1 truncate font-display text-xl font-extrabold">{title}</h1>

      {action}

    </div>
  )
}

/**
 * A door on the Hub's front page.
 *
 * Big on purpose. The rail drew these at twenty-eight pixels with a note
 * in grey under them, which is a list; at this size with this much air
 * round it, it is a place you walk into.
 */
export function Door({
  to, onClick, on, label, note, icon, ours, count, tone = 'blue',
}: {
  /** Where it goes. A door that picks something takes `onClick` instead. */
  to?: string
  /**
   * Pressed rather than followed.
   *
   * The Catalog's categories are these same doors, and they change
   * what is on the page rather than go anywhere. Staw: "ive never said
   * that for the top categories ontop of everything that they should
   * just be boringly lined up, no i want them to be like in
   * squares/rectangles ontop" - and then, about the Hub, "why cant you
   * make the catalog look good too?". So it is literally the Hub's
   * door, not a second thing that looks like one.
   */
  onClick?: () => void
  /** Chosen, for a door that picks rather than goes. */
  on?: boolean
  label: string
  /**
   * The line under the label. Optional, and the Catalog leaves it out.
   *
   * Nine doors each explaining themselves is nine explanations before
   * a single thing for sale. Staw, on the pages that do this: "lots of
   * explanations, and etc THIS IS NOT A DESIGN". A door saying Shirts
   * does not need "Tops of every sort" under it.
   *
   * Without one the door goes short and lays the mark beside the word
   * instead of above it, so a row of them is a row and not a wall.
   */
  note?: string
  icon: IconDefinition
  /** One of Staw's drawings instead of the Font Awesome one. */
  ours?: KobIcon
  count?: string
  /** Red is making something, blue is everything else. */
  tone?: 'blue' | 'red'
}) {
  const Tag = (to ? NavLink : 'button') as React.ElementType
  return (
    <Tag
      {...(to ? { to, end: true } : { type: 'button', onClick, 'aria-pressed': on })}
      /*
       * Flat, like every other card here.
       *
       * Staw: "theres a lot of effects in ur new design, so it doesnt
       * fit the rest of the website". He is right. This had a blurred
       * light in the corner, a lift on hover and a mark that grew, none
       * of which anything else on Kobblon does. A card on this site is
       * a cut corner, a two pixel edge, a heavier bottom edge, and the
       * edge changes colour when you point at it. That is the whole
       * vocabulary and a door is not an exception to it.
       *
       * The design is the size and the space round it, not the motion.
       */
      className={cn(
        'group relative kob-cut-lg border-2 border-b-[5px] transition-colors',
        note
          ? 'flex flex-col gap-3 p-5'
          /*
           * Sized to the label and nothing more, so the Catalog's nine
           * fit on one line instead of wrapping onto two.
           *
           * Staw on the whole top of that page: "too much blah blah,
           * too complicated, too messy" and "we DONT need so much
           * lists". Nine doors over two rows at 144px tall is the list
           * he means. One row of the same nine is 52.
           *
           * The min-width went with it. It was there to stop a short
           * label looking lost in a grid cell, and there is no grid
           * here any more.
           */
          : 'flex items-center gap-1.5 px-2 py-1.5',
        tone === 'red'
          ? 'border-forge-deep bg-forge text-on-art hover:bg-forge-bright'
          : on
            ? 'border-brand bg-brand/10'
            : 'border-ink-line bg-ink-raised hover:border-brand',
        !to && 'text-left',
      )}
    >
      <span
        className={cn(
          'grid shrink-0 place-items-center kob-cut',
          note ? 'h-12 w-12 text-lg' : 'h-5 w-5 text-mini',
          tone === 'red'
            ? 'border-2 border-white/30 bg-white/15 text-white'
            : 'border-2 border-brand-deep bg-brand/20 text-brand-bright',
        )}
      >
        <Glyph icon={icon} name={ours} />
      </span>

      <span className="min-w-0">
        <span className={cn(
          'block font-display font-extrabold leading-tight',
          /* text-sm without a note: nine of these have to sit on one
             line in the Catalog, and at text-base they came to about
             1125px, which is exactly one row too wide. */
          note ? 'text-lg' : 'text-sm',
        )}>
          {label}
        </span>
        {!!note && (
          <span className={cn('mt-0.5 block text-sm', tone === 'red' ? 'text-white/80' : 'text-muted')}>
            {note}
          </span>
        )}
      </span>

      {/* The number sits in the corner rather than under the words. At
          the foot of the card it left a hole in every door that has no
          number to show, and four doors of the same height with a hole
          in three of them is the crowding complaint in miniature. */}
      {count !== undefined && (
        <span
          className={cn(
            'absolute right-4 top-4 font-display text-2xl font-extrabold leading-none',
            tone === 'red' ? 'text-white/90' : 'text-white',
          )}
        >
          {count}
        </span>
      )}
    </Tag>
  )
}

/**
 * The front page's welcome.
 *
 * One line, big, and it says the person's name. Not a banner with a
 * button in the corner and a paragraph under it.
 */
export function HubWelcome({ name, aside }: { name?: string | null; aside?: React.ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
      {/*
        * The line and nothing else.
        *
        * It opened with the Workspace mark and a CREATOR HUB eyebrow
        * over it, which is what the rail says two inches to the left.
        * Saying it twice on one screen is the crowding, in small.
        */}
      <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
        {name ? `What are we making, ${name}?` : 'What are we making?'}
      </h1>
      {aside}
    </header>
  )
}
