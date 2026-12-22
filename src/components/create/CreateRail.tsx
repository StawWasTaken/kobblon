import { Link, NavLink, useLocation } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faChartSimple, faGaugeHigh, faBoxOpen, faShapes, faUpload, faShirt, faRectangleAd,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { worldIcon } from '@/lib/naming'
import { WorkingAsMenu } from '@/components/create/WorkingAs'
import { asset } from '@/lib/asset'
import { cn } from '@/lib/cn'

type Room = {
  to: string
  label: string
  icon: IconDefinition
  end?: boolean
  note: string
}

/** Every room of the Hub, flat, for anything that needs the whole list. */
export const createSections: Room[] = [
  { to: '/create', label: 'Overview', icon: faGaugeHigh, end: true, note: 'Everything at a glance' },
  { to: '/create/worlds', label: 'My Worlds', icon: worldIcon, note: 'The Worlds you build' },
  { to: '/create/uploads', label: 'My Uploads', icon: faUpload, note: 'What you have put in' },
  { to: '/create/avatar', label: 'Things to Wear', icon: faShirt, note: 'For the Catalog' },
  { to: '/create/marketplace', label: 'Marketplace', icon: faShapes, note: 'Anything anybody has made' },
  { to: '/create/inventory', label: 'Inventory', icon: faBoxOpen, note: 'Everything you own' },
  { to: '/create/ads', label: 'Ads', icon: faRectangleAd, note: 'Your work, in front of people' },
  { to: '/create/analytics', label: 'Analytics', icon: faChartSimple, note: 'Views and uses, counted' },
]

/*
 * The same three questions in the same order: what you have made, what you
 * build with, how it is doing. A heading over each, because eight rows in
 * one column is a list you read rather than a place you know your way
 * around. It is the grouping in Staw's Polytoria reference, which puts
 * GAMEPLAY, CLOTHING and OTHER over its own eight.
 */
const GROUPS: { head: string; rooms: Room[] }[] = [
  { head: 'Your work', rooms: createSections.slice(0, 4) },
  { head: 'Build with', rooms: createSections.slice(4, 6) },
  { head: 'How it is doing', rooms: createSections.slice(6) },
]

/**
 * The rooms of the Hub, down the side.
 *
 * Staw sent the Polytoria rail and said "id like to keep a sidebar (a
 * bit like what we had before but also like the polytoria screenshot)".
 * The difference between that one and the one this replaces is the
 * whole lesson, so it is written down:
 *
 * **Ours carried a note under every room.** Eight rooms, a mark, a name
 * and a sentence each, at forty pixels a row: twenty-four things to
 * read, pinned beside every page for ever. Polytoria's is a mark and a
 * word. Same eight rooms, a third of the ink.
 *
 * So the notes are gone, the rows are half the height, the marks are
 * small and plain rather than chips in blue boxes, and the rail is
 * narrower than the thing it stands beside. A sidebar is for getting
 * somewhere. It is not a second page.
 *
 * The room you are in is solid red, which is the one loud thing on it.
 */
export function CreateRail({ ownedCount = 0 }: { ownedCount?: number }) {
  /*
   * `/create/` and `/create` are the same room.
   *
   * Staw: "the creator page when u go onto it then its /create/ while
   * for the overview tab of it (which is supposed being the same) is
   * /create (when u refresh it it puts it to /create/)".
   *
   * `scripts/site-pages.mjs` writes `create/index.html`, so the server
   * hands back `/create/` with the slash, and after a refresh that is
   * what the app is looking at. The page itself renders fine - the
   * index route matches either way - but `NavLink`'s `end` does not, so
   * Overview sat there unlit on the one page it is.
   *
   * So the row is told whether it is active rather than working it out:
   * same test, with the slash taken off both sides first.
   */
  const path = useLocation().pathname.replace(/\/+$/, '') || '/'
  const on = (room: Room) => (room.end ? path === room.to : path.startsWith(room.to))

  return (
    <aside
      className="sticky kob-under-bar kob-under-bar-tall hidden w-60 shrink-0 flex-col overflow-y-auto border-r-2 border-ink-line px-3 pb-6 pt-4 lg:flex kob-scroll"
      aria-label="Creator Hub"
    >
      {/* The Workspace mark, the one on the tab and on the desktop icon,
          so the rail says which half of Kobblon this is before a word is
          read. Not cut and not bordered: the file is drawn with its own
          corner and its own outline. */}
      <p className="mb-3 flex items-center gap-2.5 px-1">
        <img
          src={asset('/brand/favicon-creator.png')}
          alt=""
          aria-hidden="true"
          className="h-8 w-8 shrink-0 select-none"
        />
        <Link to="/create" className="font-display text-lg font-extrabold leading-none hover:text-forge-bright">
          Creator Hub
        </Link>
      </p>

      <div className="mb-1 px-1">
        <WorkingAsMenu />
      </div>

      {GROUPS.map((group) => (
        <div key={group.head}>
          <p className="px-2 pb-1 pt-4 font-display text-tiny font-extrabold uppercase tracking-[0.14em] text-muted">
            {group.head}
          </p>

          {group.rooms.map((room) => (
            <NavLink
              key={room.to}
              to={room.to}
              end={room.end}
              className={cn(
                'mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-bold transition-colors',
                on(room)
                  ? 'bg-forge text-on-art'
                  : 'text-white/80 hover:bg-ink-hover hover:text-white',
              )}
            >
              <Glyph
                icon={room.icon}
                className={cn('w-4 shrink-0 text-center text-xs', on(room) ? 'text-white' : 'text-brand-bright')}
              />
              <span className="min-w-0 flex-1 truncate">{room.label}</span>
              {/* The one number worth carrying: how much you own is what
                  you come to this room asking. */}
              {room.label === 'Inventory' && ownedCount > 0 && (
                <span className={cn('shrink-0 text-xs font-extrabold', on(room) ? 'text-white/80' : 'text-muted')}>
                  {ownedCount}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      ))}
    </aside>
  )
}
