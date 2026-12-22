import { Link, NavLink, useLocation } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faArrowLeft, faChevronDown } from '@fortawesome/free-solid-svg-icons'
import { Menu } from '@/components/ui/Menu'
import { WorkingAsMenu } from '@/components/create/WorkingAs'
import { createSections } from '@/components/create/CreateRail'
import { asset } from '@/lib/asset'
import { cn } from '@/lib/cn'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'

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
  const here = useLocation().pathname

  return (
    <div className="mb-5 flex items-center gap-3">
      <Link
        to="/create"
        className="grid h-10 w-10 shrink-0 place-items-center kob-cut border-2 border-ink-line bg-ink-raised text-muted transition-colors hover:border-forge hover:text-white"
        aria-label="Back to the Creator Hub"
      >
        <Glyph icon={faArrowLeft} />
      </Link>

      <span className="grid h-10 w-10 shrink-0 place-items-center kob-cut border-2 border-forge-deep bg-forge text-on-art">
        <Glyph icon={icon} />
      </span>

      <h1 className="min-w-0 flex-1 truncate font-display text-xl font-extrabold">{title}</h1>

      {action}

      {/* Every other room, one press, and none of them on screen until
          somebody asks. */}
      <Menu
        label="Rooms of the Creator Hub"
        align="right"
        trigger={(
          <span className="inline-flex items-center gap-2 kob-cut border-2 border-ink-line border-b-[3px] bg-ink-raised px-3 py-2 text-sm font-bold transition-colors hover:border-forge">
            Rooms
            <Glyph icon={faChevronDown} className="text-xs text-muted" />
          </span>
        )}
        items={createSections
          .filter((room) => room.to !== here)
          .map((room) => ({ label: room.label, icon: room.icon, to: room.to }))}
      />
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
  to, label, note, icon, count, tone = 'blue',
}: {
  to: string
  label: string
  note: string
  icon: IconDefinition
  count?: string
  /** Red is making something, blue is everything else. */
  tone?: 'blue' | 'red'
}) {
  return (
    <NavLink
      to={to}
      end
      className={cn(
        'group relative flex flex-col gap-3 overflow-hidden kob-cut-lg border-2 border-b-[5px] p-5',
        'transition-transform duration-200 hover:-translate-y-1',
        tone === 'red'
          ? 'border-forge-deep bg-forge text-on-art'
          : 'border-ink-line bg-ink-raised hover:border-brand',
      )}
    >
      {/* A light in the corner, so a door is not a flat rectangle. */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -right-6 -top-10 h-28 w-28 rounded-full blur-2xl transition-opacity duration-300',
          tone === 'red' ? 'bg-white/20' : 'bg-brand/20 opacity-0 group-hover:opacity-100',
        )}
      />

      <span
        className={cn(
          'grid h-12 w-12 place-items-center kob-cut text-lg transition-transform duration-200 group-hover:scale-110',
          tone === 'red'
            ? 'border-2 border-white/30 bg-white/15 text-white'
            : 'border-2 border-brand-deep bg-brand/20 text-brand-bright',
        )}
      >
        <Glyph icon={icon} />
      </span>

      <span className="min-w-0">
        <span className="block font-display text-lg font-extrabold leading-tight">{label}</span>
        <span className={cn('mt-0.5 block text-sm', tone === 'red' ? 'text-white/80' : 'text-muted')}>
          {note}
        </span>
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
    </NavLink>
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
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-4">
        <img
          src={asset('/brand/favicon-creator.png')}
          alt=""
          aria-hidden="true"
          className="h-14 w-14 shrink-0 select-none drop-shadow-lg"
        />
        <div>
          <p className="font-display text-mini font-extrabold uppercase tracking-[0.18em] text-forge-bright">
            Creator Hub
          </p>
          <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            {name ? `What are we making, ${name}?` : 'What are we making?'}
          </h1>
        </div>
      </div>
      {aside}
    </header>
  )
}

/** Who you are building as, where the rail used to say it. */
export function HubWorkingAs() {
  return <WorkingAsMenu />
}
