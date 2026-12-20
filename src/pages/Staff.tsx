/*
 * The staff console.
 *
 * Written from scratch after Staw read the old one: "the whole staff
 * console looks bad... i want things neatly arranged, with cool design,
 * practical". The old page grew a shape per panel over a year, so every
 * screen in it was somebody's idea of a screen. This one has two states
 * and one set of pieces.
 *
 *   * **The board.** What is waiting, then the panels in five categories,
 *     each category a box with its name on it and one row per panel.
 *   * **A panel.** The category's panels as a strip along the top, the
 *     panel under it, and the way back.
 *
 * Everything inside a panel is built from `@/components/staff/Kit`, which
 * is the site's own system and nothing else: `Slab`, `Select`, `Choices`,
 * `Input`, `Button`. A panel that wants a frame of its own is a panel that
 * has not been rewritten yet, and the list of those is at the bottom of
 * this file.
 *
 * What it does NOT decide: who may do anything. Every function behind
 * every button asks the database again, and that is the check that counts.
 * The rank here picks which panels are worth drawing.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faUserShield, faBell, faCircleCheck, faComments, faScroll, faFilter,
  faFlag, faGlobe, faBullhorn, faRobot, faScaleBalanced, faLifeRing,
  faArrowRight, faPeopleGroup, faUserCheck,
  faChartLine, faTrophy, faScrewdriverWrench, faCodeBranch,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/brand/Icon'
import type { KobIcon } from '@/components/brand/Icon'
import { Skeleton } from '@/components/ui/States'
import { CommandBar } from '@/components/staff/CommandBar'
import { useAuth } from '@/hooks/useAuth'
import { useTitle } from '@/hooks/useTitle'
import { useAsync } from '@/hooks/useAsync'
import {
  myStaffRank, staffOverview, machinePulse, type StaffRank,
} from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/* The panels themselves, still living next door while they are rewritten. */
import {
  Heartbeat, PeopleSection, CommunitiesSection, ReportsSection,
  ScreeningSection, MachineSection, MapSection, EconomySection,
  NoticeSection, EventSection, AnnounceSection, WordsSection,
  RecordSection, VersionSection, PortraitsSection, ShuttersSection,
} from '@/pages/Admin'
import { AppealsQueue } from '@/components/staff/AppealsQueue'
import { SupportQueue } from '@/components/staff/SupportQueue'
import { ForumQueue } from '@/components/staff/ForumQueue'

export type Section =
  | 'Overview' | 'Reports' | 'Appeals' | 'Support' | 'Forum' | 'Screening'
  | 'People' | 'Communities' | 'Record'
  | 'Machine' | 'Words'
  | 'Event' | 'Notice' | 'Announce' | 'Portraits'
  | 'Economy' | 'Map' | 'Version' | 'Shutters'

const RankContext = createContext<StaffRank>('moderator')
export const useRank = () => useContext(RankContext)

const rankOrder: Record<StaffRank, number> = {
  none: 0, moderator: 1, admin: 2, superadmin: 3,
}

const rankWord: Record<StaffRank, string> = {
  none: 'Not staff', moderator: 'Moderator', admin: 'Admin', superadmin: 'Superadmin',
}

const rankLook: Record<StaffRank, string> = {
  none: 'border-ink-line bg-ink-raised text-muted',
  moderator: 'border-space/40 bg-space/10 text-space-bright',
  admin: 'border-brand-bright/50 bg-brand/20 text-white',
  superadmin: 'border-gem/50 bg-gem/10 text-gem-bright',
}

const allowed = (rank: StaffRank, needs: StaffRank) => rankOrder[rank] >= rankOrder[needs]

/*
 * The five categories, which are new.
 *
 * The old four were "waiting on you", "people and places", "the platform"
 * and "saying something", and "the platform" held the filter, the economy,
 * the version number and maintenance mode - four jobs with nothing to do
 * with each other. These split by what you are actually doing:
 *
 *   * **Casework** - somebody is waiting on a person.
 *   * **Accounts** - an account, a Community, or what staff did to one.
 *   * **Kobby and the filter** - what the machine may decide by itself.
 *   * **What everybody sees** - anything that lands on the site for all.
 *   * **The site itself** - the money, the map, the version, the shutters.
 */
type Band = 'Casework' | 'Accounts' | 'Kobby and the filter'
  | 'What everybody sees' | 'The site itself'

const BANDS: { name: Band; blurb: string }[] = [
  { name: 'Casework', blurb: 'Somebody is waiting' },
  { name: 'Accounts', blurb: 'People, Communities, and what was done' },
  { name: 'Kobby and the filter', blurb: 'What the machine decides alone' },
  { name: 'What everybody sees', blurb: 'It lands on the whole site' },
  { name: 'The site itself', blurb: 'Money, maps and switches' },
]

const SECTIONS: {
  name: Section
  icon: IconDefinition
  art?: KobIcon
  blurb: string
  needs: StaffRank
  band: Band
}[] = [
  { name: 'Reports', icon: faFlag, art: 'report', needs: 'moderator', band: 'Casework', blurb: 'Flagged by players' },
  { name: 'Appeals', icon: faScaleBalanced, art: 'voice-user', needs: 'moderator', band: 'Casework', blurb: 'A call being argued' },
  { name: 'Support', icon: faLifeRing, art: 'chatbubble', needs: 'moderator', band: 'Casework', blurb: 'Written in for help' },
  { name: 'Forum', icon: faComments, needs: 'moderator', band: 'Casework', blurb: 'Pin, lock, take down' },
  { name: 'Screening', icon: faCircleCheck, art: 'checkmark', needs: 'moderator', band: 'Casework', blurb: 'New makes, waiting on a yes' },

  { name: 'People', icon: faUserShield, art: 'people', needs: 'moderator', band: 'Accounts', blurb: 'Find anyone, sort them out' },
  { name: 'Communities', icon: faPeopleGroup, art: 'users', needs: 'admin', band: 'Accounts', blurb: 'Verify, flag or close one' },
  { name: 'Record', icon: faScroll, art: 'admin', needs: 'moderator', band: 'Accounts', blurb: 'What staff have done' },

  { name: 'Machine', icon: faRobot, needs: 'superadmin', band: 'Kobby and the filter', blurb: "Kobby's rules and reach" },
  { name: 'Words', icon: faFilter, art: 'mute-microphone', needs: 'superadmin', band: 'Kobby and the filter', blurb: 'What the filter catches' },

  { name: 'Event', icon: faTrophy, art: 'laurel-quest', needs: 'superadmin', band: 'What everybody sees', blurb: 'The banner on Home' },
  { name: 'Notice', icon: faBullhorn, art: 'announcement', needs: 'superadmin', band: 'What everybody sees', blurb: 'A strip across the site' },
  { name: 'Announce', icon: faBell, art: 'notification', needs: 'superadmin', band: 'What everybody sees', blurb: 'A word from Kobblon' },
  { name: 'Portraits', icon: faUserCheck, art: 'avatar', needs: 'superadmin', band: 'What everybody sees', blurb: 'Redraw every picture' },

  { name: 'Economy', icon: faChartLine, art: 'brix', needs: 'superadmin', band: 'The site itself', blurb: 'Brix, sales and handouts' },
  { name: 'Map', icon: faGlobe, needs: 'admin', band: 'The site itself', blurb: "Roughly who's where" },
  { name: 'Version', icon: faCodeBranch, needs: 'superadmin', band: 'The site itself', blurb: 'What each app is called' },
  { name: 'Shutters', icon: faScrewdriverWrench, needs: 'superadmin', band: 'The site itself', blurb: 'Maintenance mode' },
]

export default function Staff() {
  const { profile, loading } = useAuth()
  const navigate = useNavigate()
  const { panel } = useParams()
  useTitle('Staff', 'Kobblon')

  const asked = useAsync(async () => myStaffRank(), [profile?.id])
  const fromProfile: StaffRank = profile?.is_admin
    ? 'admin' : profile?.is_moderator ? 'moderator' : 'none'
  const rank: StaffRank = asked.data ?? (asked.error ? fromProfile : 'none')

  const fromUrl = SECTIONS.find(
    (one) => one.name.toLowerCase() === (panel ?? '').toLowerCase(),
  )?.name
  const [section, setSection] = useState<Section>(fromUrl ?? 'Reports')
  useEffect(() => { if (fromUrl && fromUrl !== section) setSection(fromUrl) }, [fromUrl])

  const go = useCallback((next: Section) => {
    setSection(next)
    navigate(`/staff/${next.toLowerCase()}`, { replace: true })
    window.scrollTo({ top: 0 })
  }, [navigate])

  const counts = useAsync(async () => staffOverview().catch(() => null), [profile?.id])
  const pulse = useAsync(async () => machinePulse().catch(() => null), [profile?.id])
  useEffect(() => {
    const again = window.setInterval(() => { counts.reload(); pulse.reload() }, 30_000)
    return () => window.clearInterval(again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [lookFor, setLookFor] = useState<string | undefined>()

  if (loading || asked.loading) {
    return (
      <div className="min-h-dvh bg-ink">
        <div className="mx-auto max-w-[1500px] space-y-3 px-4 py-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-11" />
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  if (rank === 'none') return <Navigate to="/" replace />

  const mine = SECTIONS.filter((one) => allowed(rank, one.needs))
  const here = mine.find((one) => one.name === section) ?? mine[0]
  const open = here.name

  const n = counts.data
  const badges: Partial<Record<Section, number>> = {
    Reports: n?.reports_open ?? 0,
    Appeals: n?.appeals_open ?? 0,
    Support: n?.tickets_open ?? 0,
    Screening: n?.screening ?? 0,
  }
  const waiting = (n?.reports_open ?? 0) + (n?.appeals_open ?? 0)
    + (n?.tickets_open ?? 0) + (n?.screening ?? 0)

  /* Only the categories this rank has anything in. */
  const bands = BANDS.filter((band) => mine.some((one) => one.band === band.name))
  const inBand = mine.filter((one) => one.band === here.band)
  const waitingIn = (band: Band) => mine
    .filter((one) => one.band === band)
    .reduce((sum, one) => sum + (badges[one.name] ?? 0), 0)

  return (
    <div className="min-h-dvh bg-ink">
      {/*
        * One bar, always there, and the work underneath it.
        *
        * Staw killed the board: "its not practical, i hate this". He is
        * right that a page of links is a page you press twice to get
        * anywhere. So there is no board and no landing screen. The console
        * opens on Reports, the two strips say where you are and what else
        * is waiting, and every panel is two presses from every other.
        */}
      <div className="sticky top-0 z-30 border-b-2 border-ink-line bg-ink/95 backdrop-blur">
        <div className="mx-auto max-w-[1500px] px-4">
          {/* ---------------------------------------------- who, and how it is */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <span className="kob-face grid size-9 shrink-0 place-items-center kob-cut border-2 border-brand-deep bg-brand text-on-art">
              <Icon name="admin" tone="rgb(var(--on-art))" className="w-4" />
            </span>
            <span className="font-display text-base font-extrabold leading-none">Staff</span>
            <span className={cn(
              'kob-cut border-2 px-1.5 py-0.5 text-mark font-extrabold uppercase tracking-wide',
              rankLook[rank],
            )}>
              {rankWord[rank]}
            </span>

            <span className="hidden h-6 w-px bg-ink-line sm:block" />

            {/* The three numbers worth carrying on every screen. */}
            <span className="flex items-center gap-x-4 text-xs">
              <span className={cn('font-bold', waiting > 20 ? 'text-danger-bright' : waiting ? 'text-gem-bright' : 'text-muted')}>
                {formatCount(waiting)} waiting
              </span>
              <span className="hidden text-muted sm:inline">
                <span className="font-bold text-space-bright">{formatCount(n?.people_online ?? 0)}</span> here now
              </span>
              <span className="hidden items-center gap-1.5 text-muted lg:flex">
                Kobby <Heartbeat pulse={pulse.data ?? null} compact />
              </span>
            </span>

            <span className="ml-auto flex items-center gap-2">
              <span className="hidden text-xs text-muted sm:inline">
                <kbd className="kob-cut border-2 border-b-[3px] border-ink-line bg-ink-raised px-1 py-0.5 text-tiny font-bold">
                  Ctrl K
                </kbd>{' '}
                to jump
              </span>
              <Button to="/" size="sm" variant="ghost" icon={faArrowRight}>Kobblon</Button>
            </span>
          </div>

          {/* ------------------------------------------------- the categories */}
          <nav aria-label="What kind of work" className="flex gap-1 overflow-x-auto kob-scroll">
            {bands.map((band) => {
              const on = band.name === here.band
              const count = waitingIn(band.name)
              return (
                <button
                  key={band.name}
                  type="button"
                  onClick={() => {
                    const first = mine.find((one) => one.band === band.name)
                    if (first) go(first.name)
                  }}
                  className={cn(
                    'relative flex shrink-0 items-center gap-2 px-3 py-2 text-sm font-extrabold transition-colors',
                    on ? 'text-white' : 'text-muted hover:text-white',
                  )}
                >
                  {band.name}
                  {count > 0 && (
                    <span className="kob-cut border-2 border-ink-line bg-ink-raised px-1 text-mark tabular-nums text-gem-bright">
                      {count}
                    </span>
                  )}
                  <span className={cn(
                    'absolute inset-x-1 bottom-0 h-[3px] rounded-t',
                    on ? 'bg-brand' : 'bg-transparent',
                  )} />
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-[1500px] px-4 py-4">
        {!!asked.error && (
          <p className="mb-3 text-xs font-semibold text-warn-bright">
            Couldn't read your rank, so it's off your profile. Superadmin buttons will refuse.
          </p>
        )}

        <CommandBar
          panels={mine}
          onGo={(name) => go(name as Section)}
          onFindPerson={(term) => { setLookFor(term); go('People') }}
        />

        {/* --------------------------------------------- the panels in it */}
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {inBand.map((one) => {
            const on = one.name === open
            const count = badges[one.name] ?? 0
            return (
              <button
                key={one.name}
                type="button"
                onClick={() => go(one.name)}
                className={cn(
                  'group flex items-center gap-2.5 kob-cut border-2 px-3 py-2.5 text-left transition-colors',
                  on
                    ? 'border-brand bg-brand/15'
                    : 'border-ink-line bg-ink-card hover:border-brand/50 hover:bg-ink-hover',
                )}
              >
                <span className={cn(
                  'grid size-8 shrink-0 place-items-center kob-cut border-2',
                  on ? 'border-brand-deep bg-brand text-on-art' : 'border-ink-line bg-ink-raised text-brand-bright',
                )}>
                  {one.art
                    ? <Icon name={one.art} className="w-4" tone={on ? 'rgb(var(--on-art))' : undefined} />
                    : <FontAwesomeIcon icon={one.icon} className="text-sm" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-extrabold">{one.name}</span>
                  <span className="block truncate text-mini text-muted">{one.blurb}</span>
                </span>
                {count > 0 && (
                  <span className={cn(
                    'shrink-0 font-display text-base font-extrabold tabular-nums',
                    count > 10 ? 'text-danger-bright' : 'text-gem-bright',
                  )}>
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <RankContext.Provider value={rank}>
          {open === 'People' && <PeopleSection initial={lookFor} />}
          {open === 'Communities' && <CommunitiesSection />}
          {open === 'Reports' && <ReportsSection />}
          {open === 'Appeals' && <AppealsQueue />}
          {open === 'Support' && <SupportQueue />}
          {open === 'Forum' && <ForumQueue />}
          {open === 'Screening' && <ScreeningSection />}
          {open === 'Machine' && allowed(rank, 'superadmin') && <MachineSection />}
          {open === 'Map' && <MapSection />}
          {open === 'Economy' && allowed(rank, 'superadmin') && <EconomySection />}
          {open === 'Notice' && allowed(rank, 'superadmin') && <NoticeSection />}
          {open === 'Event' && allowed(rank, 'superadmin') && <EventSection />}
          {open === 'Announce' && allowed(rank, 'superadmin') && <AnnounceSection />}
          {open === 'Words' && allowed(rank, 'superadmin') && <WordsSection />}
          {open === 'Record' && <RecordSection />}
          {open === 'Version' && allowed(rank, 'superadmin') && <VersionSection />}
          {open === 'Portraits' && allowed(rank, 'superadmin') && <PortraitsSection />}
          {open === 'Shutters' && allowed(rank, 'superadmin') && <ShuttersSection />}
        </RankContext.Provider>
      </div>
    </div>
  )
}
