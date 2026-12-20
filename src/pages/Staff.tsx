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
  faGaugeHigh, faChevronLeft, faArrowRight, faPeopleGroup, faUserCheck,
  faChartLine, faTrophy, faScrewdriverWrench, faCodeBranch,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Icon } from '@/components/brand/Icon'
import type { KobIcon } from '@/components/brand/Icon'
import { Skeleton } from '@/components/ui/States'
import { Panel, Band, Figure, Rows, Row } from '@/components/staff/Kit'
import { CommandBar } from '@/components/staff/CommandBar'
import { useAuth } from '@/hooks/useAuth'
import { useTitle } from '@/hooks/useTitle'
import { useAsync } from '@/hooks/useAsync'
import {
  myStaffRank, staffOverview, machinePulse, aiRecent, type StaffRank,
} from '@/lib/api'
import { Badge } from '@/components/ui/Badge'
import { timeAgo } from '@/lib/format'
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

/** One panel, as a row in its category. */
function PanelRow({ one, count, onGo, open }: {
  one: typeof SECTIONS[number]
  count: number
  onGo: () => void
  open?: boolean
}) {
  const heavy = count > 10
  return (
    <Row onClick={onGo} picked={open} className={cn(
      !open && count > 0 && (heavy ? 'bg-danger-soft' : 'bg-gem/10'),
    )}>
      <span className={cn(
        'grid size-9 shrink-0 place-items-center kob-cut border-2 border-ink-line bg-ink-raised transition-colors group-hover:border-brand/60',
        count === 0 ? 'text-brand-bright' : heavy ? 'text-danger-bright' : 'text-gem-bright',
      )}>
        {one.art ? <Icon name={one.art} className="w-4" /> : <FontAwesomeIcon icon={one.icon} />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-display text-sm font-extrabold">{one.name}</span>
          {one.needs !== 'moderator' && (
            <span className="shrink-0 kob-cut border-2 border-ink-line px-1 text-mark font-extrabold uppercase tracking-wide text-muted">
              {one.needs === 'superadmin' ? 'Super' : 'Admin'}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-mini text-muted">{one.blurb}</span>
      </span>

      {count > 0 && (
        <span className={cn(
          'shrink-0 font-display text-lg font-extrabold leading-none tabular-nums',
          heavy ? 'text-danger-bright' : 'text-gem-bright',
        )}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Row>
  )
}

/*
 * Kobby, on the board.
 *
 * The queues are already in Casework with their numbers on them, so this
 * is the one thing the board says that a category row cannot: whether
 * anything is draining them, and what it decided last.
 */
function Kobby({ onGo }: { onGo: (to: Section) => void }) {
  const pulse = useAsync(async () => machinePulse().catch(() => null), [])
  const recent = useAsync(async () => aiRecent(6).catch(() => []), [])

  useEffect(() => {
    const again = window.setInterval(() => { pulse.reload(); recent.reload() }, 20_000)
    return () => window.clearInterval(again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const on = !!pulse.data?.is_on

  return (
    <Panel
      title="Kobby"
      icon={faRobot}
      flush
      aside={(
        <button
          type="button"
          onClick={() => onGo('Machine')}
          className="text-tiny font-bold text-muted transition-colors hover:text-white"
        >
          The machine
        </button>
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-ink-line px-3 py-2.5">
        <span className={cn(
          'grid size-9 shrink-0 place-items-center kob-cut border-2 border-ink-line',
          on ? 'bg-brand text-on-art' : 'bg-ink-raised text-white/30',
        )}>
          <FontAwesomeIcon icon={faRobot} />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-display text-sm font-extrabold">
            Kobby is <Heartbeat pulse={pulse.data ?? null} compact />
          </span>
          <span className="block text-mini text-muted">
            {!on
              ? 'Off. The queues wait for a person.'
              : pulse.data?.beating
                ? `${formatCount(pulse.data.decided_today)} decided today · ${formatCount(pulse.data.waiting)} in line`
                : 'On, but nothing is running it.'}
          </span>
        </span>
        {pulse.data?.oldest_minutes != null && (
          <span className="ml-auto text-mini text-muted">
            oldest wait{' '}
            <span className={cn('font-bold', pulse.data.oldest_minutes > 180 ? 'text-danger-bright' : 'text-white')}>
              {pulse.data.oldest_minutes > 90
                ? `${Math.round(pulse.data.oldest_minutes / 60)}h`
                : `${pulse.data.oldest_minutes}m`}
            </span>
          </span>
        )}
      </div>

      <Rows>
        {(recent.data ?? []).map((one) => (
          <Row key={one.id} className="gap-2 py-2 text-xs">
            <Badge tone={
              one.decision === 'rejected' || one.decision === 'suspended' ? 'danger'
                : one.decision === 'unsure' ? 'warm'
                  : one.decision === 'staff' ? 'neutral' : 'space'
            }>
              {one.decision}
            </Badge>
            <span className="shrink-0 text-muted">{one.subject}</span>
            <span className="min-w-0 flex-1 truncate text-white/70">{one.reason}</span>
            <span className="shrink-0 text-muted">{timeAgo(one.created_at)}</span>
          </Row>
        ))}
      </Rows>
    </Panel>
  )
}

export default function Staff() {
  const { profile, loading } = useAuth()
  const navigate = useNavigate()
  const { panel } = useParams()
  useTitle('Staff', 'Kobblon')

  /* The rank the database gives, not the flags on the profile. A failure
     is not a rank: it falls back to the flags, which decide what is drawn
     and nothing more. */
  const asked = useAsync(async () => myStaffRank(), [profile?.id])
  const fromProfile: StaffRank = profile?.is_admin
    ? 'admin' : profile?.is_moderator ? 'moderator' : 'none'
  const rank: StaffRank = asked.data ?? (asked.error ? fromProfile : 'none')

  const fromUrl = SECTIONS.find(
    (one) => one.name.toLowerCase() === (panel ?? '').toLowerCase(),
  )?.name
  const [section, setSection] = useState<Section>(fromUrl ?? 'Overview')
  useEffect(() => { if (fromUrl && fromUrl !== section) setSection(fromUrl) }, [fromUrl])

  const go = useCallback((next: Section) => {
    setSection(next)
    navigate(next === 'Overview' ? '/staff' : `/staff/${next.toLowerCase()}`, { replace: true })
    window.scrollTo({ top: 0 })
  }, [navigate])

  const counts = useAsync(async () => staffOverview().catch(() => null), [profile?.id])
  useEffect(() => {
    const again = window.setInterval(() => counts.reload(), 30_000)
    return () => window.clearInterval(again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [lookFor, setLookFor] = useState<string | undefined>()

  if (loading || asked.loading) {
    return (
      <div className="min-h-dvh bg-ink">
        <div className="mx-auto max-w-[1300px] space-y-4 px-4 py-4">
          <Skeleton className="h-16" />
          <Skeleton className="h-24" />
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  if (rank === 'none') return <Navigate to="/" replace />

  const mine = SECTIONS.filter((one) => allowed(rank, one.needs))
  const here = mine.find((one) => one.name === section)
  const open: Section = here?.name ?? 'Overview'

  const n = counts.data
  const badges: Partial<Record<Section, number>> = {
    Reports: n?.reports_open ?? 0,
    Appeals: n?.appeals_open ?? 0,
    Support: n?.tickets_open ?? 0,
    Screening: n?.screening ?? 0,
  }
  const waiting = (n?.reports_open ?? 0) + (n?.appeals_open ?? 0)
    + (n?.tickets_open ?? 0) + (n?.screening ?? 0)

  /* The panels beside the one that is open, so moving between two queues
     is one press rather than a trip back to the board. */
  const neighbours = here ? mine.filter((one) => one.band === here.band) : []

  return (
    <div className="min-h-dvh bg-ink">
      <div className="mx-auto max-w-[1300px] px-4 py-4">
        {/* ----------------------------------------------------- who you are */}
        <header className="mb-4 flex flex-wrap items-center gap-3 kob-cut border-2 border-ink-line bg-ink-card p-3">
          <button
            type="button"
            onClick={() => go('Overview')}
            className="flex items-center gap-2.5 text-left"
            aria-label="Back to the board"
          >
            <span className="kob-face grid size-10 shrink-0 place-items-center kob-cut border-2 border-brand-deep bg-brand text-on-art">
              <Icon name="admin" tone="rgb(var(--on-art))" className="w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-base font-extrabold leading-tight">Staff</span>
              <span className={cn(
                'mt-0.5 inline-block kob-cut border-2 px-1.5 text-mark font-extrabold uppercase tracking-wide',
                rankLook[rank],
              )}>
                {rankWord[rank]}
              </span>
            </span>
          </button>

          {waiting > 0 && (
            <button
              type="button"
              onClick={() => go('Reports')}
              className="kob-face inline-flex items-center gap-2 kob-cut border-2 border-gem/50 bg-gem/15 px-3 py-1.5 text-sm font-extrabold text-gem-bright transition-colors hover:bg-gem/25"
            >
              <FontAwesomeIcon icon={faFlag} className="text-xs" />
              {waiting} waiting
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">
              <kbd className="kob-cut border-2 border-b-[3px] border-ink-line bg-ink-raised px-1 py-0.5 text-tiny font-bold">
                Ctrl K
              </kbd>{' '}
              to jump
            </span>
            <Button to="/" size="sm" variant="ghost" icon={faArrowRight}>Back to Kobblon</Button>
          </div>
        </header>

        {!!asked.error && (
          <p className="mb-4 text-xs font-semibold text-warn-bright">
            Couldn't read your rank, so it's off your profile. Superadmin buttons will refuse.
          </p>
        )}

        <CommandBar
          panels={mine}
          onGo={(name) => go(name as Section)}
          onFindPerson={(term) => { setLookFor(term); go('People') }}
        />

        {open === 'Overview' ? (
          <div className="space-y-4">
            <Band>
              <Figure label="Waiting" value={formatCount(waiting)} icon={faFlag}
                tone={waiting > 20 ? 'text-danger-bright' : waiting > 0 ? 'text-gem-bright' : undefined} />
              <Figure label="Accounts" value={formatCount(n?.people_total ?? 0)} ours="people" />
              <Figure label="Here now" value={formatCount(n?.people_online ?? 0)} tone="text-space-bright" icon={faGaugeHigh} />
              <Figure label="Joined today" value={formatCount(n?.joined_today ?? 0)} icon={faUserCheck} />
              <Figure label="Actioned this week" value={formatCount(n?.sanctions_week ?? 0)} icon={faScroll} />
            </Band>

            <Kobby onGo={go} />

            <div className="columns-1 gap-4 lg:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
              {BANDS.map((band) => {
                const rows = mine.filter((one) => one.band === band.name)
                if (!rows.length) return null
                return (
                  <Panel
                    key={band.name}
                    title={band.name}
                    flush
                    aside={<span className="text-tiny font-bold text-muted">{band.blurb}</span>}
                  >
                    <Rows>
                      {rows.map((one) => (
                        <PanelRow
                          key={one.name}
                          one={one}
                          count={badges[one.name] ?? 0}
                          onGo={() => go(one.name)}
                        />
                      ))}
                    </Rows>
                  </Panel>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* --------------------------------------- where you are, and out */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => go('Overview')}
                className="kob-press inline-flex items-center gap-2 kob-cut border-2 border-b-4 border-ink-line bg-ink-card px-3 py-1.5 text-sm font-bold transition-colors hover:bg-ink-hover"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="text-xs" />
                Board
              </button>

              {/* The rest of this category, one press away. */}
              <nav aria-label={here?.band} className="flex min-w-0 flex-1 gap-1 overflow-x-auto kob-scroll">
                {neighbours.map((one) => (
                  <button
                    key={one.name}
                    type="button"
                    onClick={() => go(one.name)}
                    className={cn(
                      'flex shrink-0 items-center gap-1.5 kob-cut border-2 px-2.5 py-1.5 text-sm font-bold transition-colors',
                      one.name === open
                        ? 'border-brand-deep bg-brand text-on-art'
                        : 'border-ink-line bg-ink-card text-muted hover:bg-ink-hover hover:text-white',
                    )}
                  >
                    {one.art
                      ? <Icon name={one.art} className="w-3.5" tone={one.name === open ? 'rgb(var(--on-art))' : undefined} />
                      : <FontAwesomeIcon icon={one.icon} className="text-xs" />}
                    {one.name}
                    {!!badges[one.name] && (
                      <span className="tabular-nums">{badges[one.name]}</span>
                    )}
                  </button>
                ))}
              </nav>

              <div className="w-[9.5rem] shrink-0">
                <Select
                  label="Jump to another panel"
                  align="right"
                  value={open}
                  onChange={(next) => go(next as Section)}
                  options={mine.map((one) => ({ value: one.name, label: one.name }))}
                />
              </div>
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
        )}
      </div>
    </div>
  )
}
