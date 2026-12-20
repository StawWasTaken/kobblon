import type { ReactNode } from 'react'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Glyph } from '@/components/brand/Glyph'
import type { KobIcon } from '@/components/brand/Icon'
import { CurrencyMark } from '@/components/brand/Currency'
import { Page } from '@/components/layout/AppShell'
import { useAuth } from '@/hooks/useAuth'
import { formatCount } from '@/lib/format'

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


export function BrixShell({
  title, lead, icon, ours, actions, children, width,
}: {
  title: string
  /** A short line, where a page has one worth saying. */
  lead?: ReactNode
  icon: IconDefinition
  /** One of Staw's, where there is one for what this page is. */
  ours?: KobIcon
  actions?: ReactNode
  children: ReactNode
  /** Wider, for a page that is a table rather than a form. */
  width?: 'narrow' | 'wide'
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
    <Page width={width}>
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

        {/*
          * No tab rail.
          *
          * Staw: "u didnt separate transactions from redeem a code
          * neither u did with the leaderboards". They were three pages
          * wearing one folder, which is one page with three views as
          * far as anybody looking at it is concerned. Each stands on
          * its own now, and the way between them is the Brix menu and
          * the Leaderboards entry in the top bar.
          */}
      </header>

      {/* The panel, cut like every other frame on the site.
          Staw: "angles not round when frame". It wore `rounded-t-none`
          and a two-pixel lift so a tab rail could sit on top of it. The
          rail went, the square top stayed, and the one page shape that
          did not match the rest was this one. */}
      <div className="kob-cut border-2 border-ink-line bg-ink-card p-3.5">
        {children}
      </div>
    </Page>
  )
}
