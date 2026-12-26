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
import { useCallback, useEffect, useState } from 'react'
import {
  faUserShield, faBell, faCircleCheck, faComments, faScroll, faFilter,
  faFlag, faGlobe, faBullhorn, faRobot, faScaleBalanced, faLifeRing,
  faPeopleGroup, faUserCheck,
  faChartLine, faTrophy, faScrewdriverWrench, faCodeBranch,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { RankContext, useStaffRank } from '@/components/staff/rank'
import { BackLink } from '@/components/ui/BackLink'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/PageHeader'
import { Folder } from '@/components/ui/Tabs'
import { Choices } from '@/components/ui/Choices'
import { kobbyArt } from '@/components/brand/Kobby'
import type { KobIcon } from '@/components/brand/Icon'
import { Skeleton } from '@/components/ui/States'
import { Band as Figures, Figure } from '@/components/staff/Kit'
import { CommandBar } from '@/components/staff/CommandBar'
import { useAuth } from '@/hooks/useAuth'
import { useTitle } from '@/hooks/useTitle'
import { useAsync } from '@/hooks/useAsync'
import {
  myStaffRank, staffOverview, machinePulse, type StaffRank,
} from '@/lib/api'
import { formatCount } from '@/lib/format'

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

/*
 * The same context the panels in Admin.tsx read.
 *
 * This page used to make its own, which is why the provider below fed
 * nothing: those panels read a different context object of the same
 * name and got its default. components/staff/rank.ts has the story.
 */
export const useRank = useStaffRank

const rankOrder: Record<StaffRank, number> = {
  none: 0, moderator: 1, admin: 2, superadmin: 3,
}

const rankWord: Record<StaffRank, string> = {
  none: 'Not staff', moderator: 'Moderator', admin: 'Admin', superadmin: 'Superadmin',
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

const BANDS: { name: Band; blurb: string; accent: string }[] = [
  { name: 'Casework', blurb: 'Somebody is waiting', accent: '#FFC85A' },
  { name: 'Accounts', blurb: 'People, Communities, and what was done', accent: '#5E73FF' },
  { name: 'Kobby and the filter', blurb: 'What the machine decides alone', accent: '#1CAE71' },
  { name: 'What everybody sees', blurb: 'It lands on the whole site', accent: '#9B74F0' },
  { name: 'The site itself', blurb: 'Money, maps and switches', accent: '#1B34E8' },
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

  { name: 'People', icon: faUserShield, art: 'users', needs: 'moderator', band: 'Accounts', blurb: 'Find anyone, sort them out' },
  { name: 'Communities', icon: faPeopleGroup, art: 'people', needs: 'admin', band: 'Accounts', blurb: 'Verify, flag or close one' },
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
      <div className="mx-auto max-w-[1500px] space-y-4 px-4 py-5">
        <Skeleton className="h-32" />
        <Skeleton className="h-16" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  if (rank === 'none') return <Navigate to="/" replace />

  const mine = SECTIONS.filter((one) => allowed(rank, one.needs))
  /* A rank that is not `none` but opens no section should not exist, and
     if one ever does it goes home rather than throwing on `here.name`. */
  if (!mine.length) return <Navigate to="/" replace />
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

  const bands = BANDS.filter((band) => mine.some((one) => one.band === band.name))
  const inBand = mine.filter((one) => one.band === here.band)
  const waitingIn = (band: Band) => mine
    .filter((one) => one.band === band)
    .reduce((sum, one) => sum + (badges[one.name] ?? 0), 0)

  return (
    <div className="mx-auto max-w-[1500px] space-y-4 px-4 py-5">
      {/*
        * A Kobblon page, not a control panel bolted to the side of one.
        *
        * Staw: "i want a website DESIGN... it doesnt even use all of our
        * design system material". So this is the same furniture every
        * other page here is built from - the header panel with the mark
        * and the mascot, a band of numbers, a folder of tabs, and boxes
        * with their names on them - and staff get the site they work on
        * rather than a different one.
        */}
      {/* Above the page, where every other page here puts it. */}
      <BackLink to="/">Back to Kobblon</BackLink>

      <PageHeader
        tone="panel"
        kicker="Staff only"
        icon={faUserShield}
        title="Staff centre"
        lead="Everything waiting on somebody, in one place. Go and clear it!"
        actions={(
          <>
            <Badge tone={rank === 'moderator' ? 'space' : 'brand'}>
              {rankWord[rank]}
            </Badge>
            <span className="text-xs text-muted">
              <kbd className="kob-cut border-2 border-b-[3px] border-ink-line bg-ink-raised px-1.5 py-0.5 text-tiny font-bold">
                Ctrl K
              </kbd>{' '}
              jumps anywhere
            </span>
          </>
        )}
        aside={(
          <img
            src={kobbyArt.letsgo}
            alt=""
            aria-hidden="true"
            className="pointer-events-none hidden h-32 w-auto -rotate-3 select-none drop-shadow-[0_8px_0_rgba(0,0,0,0.35)] sm:block"
          />
        )}
        /* Plain. A gradient behind the title is the one thing on this
           page that no other page on Kobblon does. */
      />

      {/* --------------------------------------------- how the house is */}
      <Figures>
        <Figure
          label="Waiting on somebody"
          value={formatCount(waiting)}
          ours="report"
          tone={waiting > 20 ? 'text-danger-bright' : waiting ? 'text-gem-bright' : undefined}
        />
        <Figure label="Here now" value={formatCount(n?.people_online ?? 0)} ours="people" tone="text-space-bright" />
        <Figure label="Accounts" value={formatCount(n?.people_total ?? 0)} ours="user" />
        <Figure label="Joined today" value={formatCount(n?.joined_today ?? 0)} ours="check-user" />
        <Figure
          label="Kobby"
          value={<Heartbeat pulse={pulse.data ?? null} compact />}
          icon={faRobot}
          note={pulse.data?.is_on ? `${formatCount(pulse.data.decided_today)} decided today` : 'the queues wait for a person'}
        />
      </Figures>

      {/* ------------------------------------ the work, by what kind it is */}
      <Folder
        label="What kind of work"
        accent={BANDS.find((one) => one.name === here.band)?.accent}
        value={here.band}
        onChange={(next) => {
          const first = mine.find((one) => one.band === next)
          if (first) go(first.name)
        }}
        options={bands.map((band) => ({
          value: band.name,
          label: waitingIn(band.name) ? `${band.name} ${waitingIn(band.name)}` : band.name,
        }))}
        bodyClassName="space-y-4 p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink-line pb-3.5">
          <Choices
            size="sm"
            label={here.band}
            value={open}
            onChange={(next) => go(next as Section)}
            options={inBand.map((one) => ({
              value: one.name,
              label: badges[one.name] ? `${one.name} ${badges[one.name]}` : one.name,
              icon: one.icon,
            }))}
          />
          <p className="hidden text-xs text-muted lg:block">{here.blurb}</p>
        </div>

        {!!asked.error && (
          <p className="text-xs font-semibold text-warn-bright">
            Couldn't read your rank, so it's off your profile. Superadmin buttons will refuse.
          </p>
        )}

        <CommandBar
          panels={mine}
          onGo={(name) => go(name as Section)}
          onFindPerson={(term) => { setLookFor(term); go('People') }}
        />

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
      </Folder>
    </div>
  )
}
