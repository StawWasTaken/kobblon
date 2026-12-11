import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  faGift, faReceipt, faRankingStar, faWandMagicSparkles, faCartShopping,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Glyph } from '@/components/brand/Glyph'
import type { KobIcon } from '@/components/brand/Icon'
import { CurrencyMark } from '@/components/brand/Currency'
import { Page } from '@/components/layout/AppShell'
import { useAuth } from '@/hooks/useAuth'
import { useNewQuests } from '@/hooks/useNewQuests'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/**
 * The four Brix pages, under one roof.
 *
 * Staw: "i want a redesign, uniformization, polishing, of all of the brix
 * pages". They had been written one at a time and it showed - Quests opened
 * with a plain header, transactions opened with a balance panel in the
 * corner, codes opened with a back link to transactions, and nothing told
 * you the other three existed. Four pages that are one place now: the same
 * top, the same balance, and a rail that says where you are and what else
 * is here.
 *
 * The underline is measured rather than drawn per tab, so it slides from
 * one to the next instead of blinking off and on. Somebody who has asked
 * their system for less motion gets the same rail with nothing moving.
 */

/* `ours` is one of Staw's drawings, which `Glyph` prefers over the Font
   Awesome one behind it. The quest laurel and the Brix mark are his; there
   is no drawing of a receipt or a gift, so those two stay Font Awesome. */
export const BRIX_TABS: { to: string; label: string; icon: IconDefinition; ours?: KobIcon }[] = [
  { to: '/quests', label: 'Quests', icon: faWandMagicSparkles, ours: 'laurel-quest' },
  { to: '/leaderboards', label: 'Leaderboards', icon: faRankingStar },
  { to: '/brix/buy', label: 'Get Brix', icon: faCartShopping },
  { to: '/brix', label: 'My transactions', icon: faReceipt },
  { to: '/brix/codes', label: 'Redeem a code', icon: faGift },
]


/**
 * The four Brix pages as folder tabs, with the page attached under them.
 *
 * Staw: "make this like the other switcher tab thing". It was its own
 * design - words on a hairline with a blue bar that slid between them -
 * and a second idea of what a switcher looks like is how a design system
 * stops being one. The shape is `Folder`'s; what it cannot be is a
 * `Folder`, because these are four addresses rather than four states of
 * one page, and a tab that is a link has to be a link: middle-click,
 * open in a new tab, and the address bar all have to work.
 */
function Rail() {
  const { pathname } = useLocation()
  const { profile } = useAuth()
  const unseen = useNewQuests(profile?.id)
  const track = useRef<HTMLDivElement>(null)

  const at = (to: string) => (to === '/brix' ? pathname === '/brix' : pathname.startsWith(to))

  useLayoutEffect(() => {
    /* On a phone the row is wider than the screen and the tab you are on
       can be off the right-hand edge. It is scrolled by hand rather than
       with `scrollIntoView`, which walks up the ancestors and drags the
       whole header sideways with it. */
    const rail = track.current
    const here = rail?.querySelector<HTMLElement>('[data-here="true"]')
    if (!rail || !here || rail.scrollWidth <= rail.clientWidth) return
    rail.scrollTo({
      left: here.offsetLeft - (rail.clientWidth - here.offsetWidth) / 2,
      behavior: 'smooth',
    })
  }, [pathname])

  return (
    <div
      ref={track}
      /* Nothing may overflow this row vertically: `overflow-x: auto` makes
         the other axis `auto` too, which is the spec. The panel does the
         overlapping, not the tabs. */
      className="flex min-w-0 items-end gap-1 overflow-x-auto kob-scroll"
    >
      {BRIX_TABS.map((tab) => {
        const here = at(tab.to)
        return (
          <Link
            key={tab.to}
            to={tab.to}
            data-here={here}
            aria-current={here ? 'page' : undefined}
            className={cn(
              'relative flex shrink-0 items-center gap-2 border-2 border-b-0 px-4 py-2 text-sm font-bold transition-colors',
              'z-10 rounded-t-xl',
              here
                ? 'border-ink-line bg-ink-card text-white'
                : 'border-transparent text-white/45 hover:text-white',
            )}
          >
            <Glyph icon={tab.icon} name={tab.ours} className="h-3.5 w-3.5" />
            {tab.label}
            {tab.to === '/quests' && unseen > 0 && (
              <span
                className="h-2 w-2 rounded-full bg-brand-bright"
                aria-label={`${unseen} new`}
              />
            )}
          </Link>
        )
      })}
    </div>
  )
}

export function BrixShell({
  title, lead, icon, ours, actions, children,
}: {
  title: string
  /** A short line, where a page has one worth saying. */
  lead?: ReactNode
  icon: IconDefinition
  /** One of Staw's, where there is one for what this page is. */
  ours?: KobIcon
  actions?: ReactNode
  children: ReactNode
}) {
  const { profile } = useAuth()
  const balance = profile?.pixels ?? 0

  return (
    /*
      * No `space-y` on the page, and that is load-bearing.
      *
      * `space-y-*` sets `margin-top` on every child but the first, so
      * `space-y-0` was writing `margin-top: 0` over the panel's own
      * `-mt-[2px]` - the two pixels that let the open tab cover the
      * panel's top stroke. Staw saw the result: "theres a bar separating
      * both so its not like the others". The header and the panel are the
      * only two children and they are meant to touch.
      */
    <Page>
      {/*
        * One row, then the tabs. It was a 220-pixel panel with Staw's waves
        * behind it, a kicker, a tile around the mark and a balance card -
        * `docs/compact.md` rules two and five, both. The balance is the one
        * number these four pages are about, so it stays, at the end of the
        * row where every other page keeps its aside.
        */}
      <header className="space-y-3 pb-0">
        <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="flex min-w-0 items-center gap-2.5 font-display text-2xl font-extrabold leading-none sm:text-3xl">
            <Glyph icon={icon} name={ours} className="shrink-0 text-brand-bright" />
            {title}
          </h1>
          {lead && (
            <p className="hidden min-w-0 flex-1 truncate text-sm text-muted lg:block">{lead}</p>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {actions}
            <span className="flex items-center gap-2 kob-cut border-2 border-ink-line bg-ink-card px-3 py-1.5">
              <CurrencyMark className="h-4 w-4" />
              <span className="font-display text-base font-extrabold tabular-nums">
                {formatCount(balance)}
              </span>
              <span className="text-mini font-extrabold uppercase tracking-wide text-muted">
                yours
              </span>
            </span>
          </div>
        </div>

        <Rail />
      </header>

      {/* The folder's panel: a full stroke whose top runs behind the open
          tab. Keyed on nothing - each page mounts its own children, and
          the one animation here is the page arriving under a row that
          stayed put. */}
      <div className="-mt-[2px] kob-cut rounded-t-none border-2 border-ink-line bg-ink-card p-3.5">
        {children}
      </div>
    </Page>
  )
}
