import { NavLink } from 'react-router-dom'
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
  { head: 'What you have made', rooms: createSections.slice(0, 4) },
  { head: 'What you build with', rooms: createSections.slice(4, 6) },
  { head: 'How it is doing', rooms: createSections.slice(6) },
]

/**
 * The sections of the Hub, kept beside every one of its pages.
 *
 * Staw: "instead of making it into something like in settings, id like to
 * keep a sidebar like in communities" - so it is still that shape, flush
 * against the page with a rule down its right rather than a card floating
 * in the margin.
 *
 * What changed is the colour and the top of it. The Hub wears the
 * Workspace's red now, so the room you are standing in is a solid red row
 * with its mark cut out of it, and the rail opens with the Workspace mark
 * itself rather than with the words "Creator Hub" set in body text. Every
 * other mark is Kobblon blue, which is the rule the rest of the Hub
 * follows: red is where you are, blue is what a thing is.
 */
export function CreateRail({ ownedCount = 0 }: { ownedCount?: number }) {
  return (
    <aside
      className="sticky kob-under-bar kob-under-bar-tall hidden w-72 shrink-0 flex-col overflow-y-auto border-r-2 border-ink-line px-3 pb-6 pt-3.5 lg:flex kob-scroll"
      aria-label="Creator Hub"
    >
      {/* The Workspace mark, the one on the tab and on the desktop icon, so
          the rail says which half of Kobblon this is before a word is
          read. Not cut and not bordered: the file is drawn with its own
          corner and its own outline. */}
      <p className="mb-2.5 flex items-center gap-2.5 px-1">
        <img
          src={asset('/brand/favicon-creator.png')}
          alt=""
          aria-hidden="true"
          className="h-9 w-9 shrink-0 select-none"
        />
        <span className="min-w-0">
          <span className="block font-display text-base font-extrabold leading-none">Creator Hub</span>
          <span className="block text-mini font-bold uppercase tracking-wide text-forge-bright">
            Make something!
          </span>
        </span>
      </p>

      <div className="mb-1 px-1">
        <WorkingAsMenu />
      </div>

      {GROUPS.map((group) => (
        <div key={group.head}>
          <p className="flex items-center gap-2 px-2 pb-1.5 pt-3.5">
            <span aria-hidden="true" className="h-3 w-1 shrink-0 rounded-full bg-forge-bright" />
            <span className="font-display text-tiny font-extrabold uppercase tracking-wider text-muted">
              {group.head}
            </span>
          </p>

          {group.rooms.map((room) => (
            <NavLink
              key={room.to}
              to={room.to}
              end={room.end}
              className={({ isActive }) =>
                cn(
                  'mb-0.5 flex items-center gap-3 rounded-xl border-2 px-2 py-2 transition-colors',
                  isActive
                    ? 'border-forge-deep bg-forge'
                    : 'border-transparent hover:border-ink-line hover:bg-ink-hover',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn(
                    'grid h-10 w-10 shrink-0 place-items-center rounded-lg border-2',
                    isActive
                      ? 'border-white/25 bg-white/15 text-white'
                      : 'border-brand-deep bg-brand/20 text-brand-bright',
                  )}>
                    <Glyph icon={room.icon} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn(
                      'block truncate text-sm font-extrabold',
                      isActive ? 'text-white' : 'text-white/85',
                    )}>
                      {room.label}
                    </span>
                    <span className={cn(
                      'block truncate text-xs',
                      isActive ? 'text-white/70' : 'text-muted',
                    )}>
                      {/* The count where there is one worth carrying: how
                          much you own is the thing you come here asking. */}
                      {room.label === 'Inventory' && ownedCount > 0
                        ? `${ownedCount} · ${room.note}`
                        : room.note}
                    </span>
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      ))}
    </aside>
  )
}
