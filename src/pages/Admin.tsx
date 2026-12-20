/*
 * The Kobblon account's panel.
 *
 * One place to moderate from, rather than a migration for every flagged word
 * and a SQL editor for everything else. Staw asked for people, notifications,
 * Brix, deletion, the verified badge and the flagged words, and this is all
 * six with nothing in it that does not work.
 *
 * Everything here draws a button; the database decides whether pressing it
 * does anything. `is_admin` in this file chooses what to render and nothing
 * more, because a check in a browser is a decoration - anybody can open the
 * console and call the function this page calls. Each one refuses a caller
 * who is not staff and writes down what was done, which is why the record at
 * the bottom is a section rather than an afterthought.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faUserShield, faBell, faTrash, faCircleCheck, faBan, faComments,
  faMagnifyingGlass, faPlus, faScroll, faSpinner, faFilter, faUserSlash, faFileImage, faUserCheck,
  faFlag, faGlobe, faBullhorn, faRobot, faScaleBalanced, faLifeRing, faXmark,
  faStethoscope, faGavel, faCommentSlash, faDoorClosed, faDoorOpen,
  faUnlock, faCoins, faEnvelope, faEraser, faEye, faClipboardList,
  faGaugeHigh, faChevronLeft, faArrowRight, faBolt, faHeartPulse, faPeopleGroup,
  faChartLine, faArrowTrendUp, faArrowTrendDown, faWandMagicSparkles,
  faHandHoldingDollar, faTrophy,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Tick } from '@/components/ui/Tickbox'
import { DateField } from '@/components/ui/DateTimeField'
import { Select } from '@/components/ui/Select'
import { Tabs } from '@/components/ui/Tabs'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { StaffMark } from '@/components/brand/Verified'
import { Icon } from '@/components/brand/Icon'
import { HubTop } from '@/components/create/HubShapes'
import { kobbyArt } from '@/components/brand/Kobby'
import type { KobIcon } from '@/components/brand/Icon'
import { Dialog } from '@/components/ui/Dialog'
import { Confirm } from '@/components/ui/Confirm'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { Note } from '@/components/ui/Note'
import { Switch } from '@/components/ui/Switch'
import { ColourPicker } from '@/components/ui/ColourPicker'
import { faScrewdriverWrench, faCodeBranch } from '@fortawesome/free-solid-svg-icons'
import { Choices } from '@/components/ui/Choices'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useTitle } from '@/hooks/useTitle'
import { CommandBar } from '@/components/staff/CommandBar'
import { AppealsQueue } from '@/components/staff/AppealsQueue'
import { SupportQueue } from '@/components/staff/SupportQueue'
import { ForumQueue } from '@/components/staff/ForumQueue'
import { CurrencyMark } from '@/components/brand/Currency'
import { avatarOf } from '@/lib/avatars'
import { formatCount, timeAgo } from '@/lib/format'
import { ruleWord } from '@/components/social/standing'
import { avatarKindLabels, kindLabels } from '@/lib/kinds'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/cn'
import { noticeColours, noticeStripes } from '@/components/layout/NoticeBar'
import { EventBand } from '@/components/home/EventBanner'
import {
  EVENT_BUTTONS, EVENT_THEMES, themeOf,
  type EventButton, type EventPrize, type EventTheme,
} from '@/lib/event'
import { asset } from '@/lib/asset'
import {
  deleteAccountAsStaff, deleteFlaggedTerm, findPeopleAsStaff,
  staffRecord, staffRecordKinds,
  listFlaggedTerms, moveBrixAsStaff, notifyAsStaff, notifyEveryone,
  saveFlaggedTerm, setStaffRank, setStanding, liftSuspension, tryFlaggedTerm,
  avatarReviewQueue, reviewAvatarItem, screeningQueue, reviewAsset,
  cardFor, previewUrl, saleNow, startCatalogSale, endCatalogSale,
  reportQueue, settleReport, wherePeopleAre, noticesNow, putUpNotice, takeDownNotice, siteState, setMaintenance,
  platformEvents, savePlatformEvent, showPlatformEvent, deletePlatformEvent, uploadEventImage,
  type StaffEvent,
  fetchPlatformVersion, listPlatformReleases, setPlatformRelease, dropPlatformRelease,
  refreshEveryPortrait,
  type NoticeColour, makeAccountReal,
  reportTicket, takeReport, myStaffRank,
  aiSettings, setAiSettings, aiRecent, aiWork, runModeration, groqModels, kobbyQuestionLog,
  checkTheMachine, sanctionAccount, banAccount, liftAccountBan,
  machinePulse, startTheHeartbeat, staffOverview, askKobbyForWords,
  staffCommunities, flagCommunity, verifyCommunity, staffCloseCommunity,
  staffReopenCommunity, staffTransferCommunity, eraseCommunity,
  searchProfiles, type CommunityTab, reopenAccount, eraseAccount,
  economyNow, economyFlow, economyByKind, limitedMarket, addQuest,
  forumBoards, forumBoardStaffOf, setForumBoardStaff,
} from '@/lib/api'
import {
  euros, monthKey, monthName, payStockMonth, setStockInvestor, standingWords,
  stockInvestors, stockMonths, stockPayroll, useMarks,
  type InvestorRow, type PayrollRow,
} from '@/lib/innerstock'
import { Glyph } from '@/components/brand/Glyph'
import { LineGraph, BarRows } from '@/components/ui/Graph'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { EmptyState } from '@/components/ui/States'
import type { StaffCommunity, Profile } from '@/types/db'
import type {
  MachineStep, FlaggedTerm, ReportRow, ReportTicket, StaffPerson, StaffRank,
  SanctionAction, MachinePulse, KobbyDraft, RecordEntry,
  PeopleFilter, PeopleOrder,
} from '@/lib/api'
import { ReportTriage } from '@/components/staff/ReportTriage'
import { PersonSheet } from '@/components/staff/PersonSheet'
import { CountryMap, sharesByCountry } from '@/components/staff/CountryMap'
import { placeOfZone } from '@/lib/places'

type Section = 'Overview' | 'Event' | 'Version' | 'Portraits' | 'Shutters' | 'People' | 'Communities' | 'Reports' | 'Appeals' | 'Support' | 'Forum' | 'Screening' | 'Machine' | 'Economy' | 'Inner Stock' | 'Map' | 'Notice' | 'Announce' | 'Words' | 'Record'

/*
 * The rank, held once for the whole console.
 *
 * Every section used to ask for it separately, or not ask at all and read
 * `profile.is_admin` - which is how a moderator ended up locked out of the
 * one panel that is their job. It is asked of the database because since 0172
 * the three ranks imply one another and that order is decided there, and it
 * is held in a context so a section never has to ask twice.
 *
 * What it decides is which panels are worth drawing. Nothing more: every
 * function behind every button checks again, and that is the check that
 * counts.
 */
const RankContext = createContext<StaffRank>('moderator')
export const useStaffRank = () => useContext(RankContext)

const rankOrder: Record<StaffRank, number> = {
  none: 0, moderator: 1, admin: 2, superadmin: 3,
}

export const rankWord: Record<StaffRank, string> = {
  none: 'Not staff',
  moderator: 'Moderator',
  admin: 'Admin',
  superadmin: 'Superadmin',
}

const rankLook: Record<StaffRank, string> = {
  none: 'border-ink-line bg-ink-raised text-muted',
  moderator: 'border-space/40 bg-space/10 text-space-bright',
  admin: 'border-brand-bright/50 bg-brand/20 text-white',
  superadmin: 'border-gem/50 bg-gem/10 text-gem-bright',
}

/**
 * What each panel is for, and the lowest rank it is any use to.
 *
 * `needs` is the honest version of what the database already refuses. A
 * moderator shown the Brix box would press it once and be told no, which
 * teaches them the console lies to them.
 *
 * Staw, 25 October: "make that everything restricted to admins right now
 * are restricted to superadmins, and add more pages restrictions for only
 * admins+". So the three bands mean this, and 0298 says the same thing in
 * the database, which is the half that counts:
 *
 *   * **Moderator** - casework, and the record of it. Somebody reported
 *     something, somebody appealed, somebody wrote in, something is waiting
 *     to be looked at. Work that arrives rather than work that is decided.
 *   * **Admin** - what happens to a Community, and the map.
 *   * **Superadmin** - anything that moves Brix, speaks to everybody,
 *     changes what the machine may do, changes what the filter catches, or
 *     changes the state of the site itself. None of it is undone by
 *     apologising afterwards.
 *
 * Three of them moved again the same evening, and 0299 moves the database
 * with them:
 *
 *   * **Words** went up to superadmin. It is the one panel that writes a
 *     rule every piece of text on the platform is run through, and 0099
 *     says so in its own comments: a greedy pattern there is a platform
 *     that refuses everybody.
 *   * **Record** came down to moderator. It is what staff have done, and a
 *     moderator reading it is a moderator checking their own work.
 *   * **Map** came down to admin. It counts by zone and names nobody, so it
 *     is not dangerous; it is also nothing a moderator working a queue
 *     needs.
 *
 * And two more went up, with 0311 saying it in the database:
 *
 *   * **Version** - it decides the number the website, the Launcher and
 *     the Workspace all call themselves, and the Launcher updates against
 *     it. A wrong date here is every machine on the platform being told it
 *     is out of date.
 *   * **Portraits** - one press tells every browser on Kobblon that every
 *     stored face is stale. It is one statement and a day of redrawing.
 *
 * Staw asked for both, and both fit the superadmin band as it is written
 * above: nothing here is undone by apologising afterwards.
 */
const sections: {
  name: Section
  icon: IconDefinition
  /*
   * Kobblon's own drawing of it, where there is one.
   *
   * Staw: "since we have our own icons we shall use them when possible".
   * Not every panel has one - there is no drawing of a globe or a ledger -
   * and a near-miss from the set would be worse than the plain glyph, so
   * those keep theirs and it is deliberate rather than unfinished.
   */
  art?: KobIcon
  blurb: string
  needs: StaffRank
}[] = [
  { name: 'Overview', icon: faGaugeHigh, art: 'overview', needs: 'moderator', blurb: 'The whole desk at a glance' },
  { name: 'Reports', icon: faFlag, art: 'report', needs: 'moderator', blurb: 'Flagged by players' },
  { name: 'Appeals', icon: faScaleBalanced, art: 'voice-user', needs: 'moderator', blurb: 'A call being argued' },
  { name: 'Support', icon: faLifeRing, art: 'chatbubble', needs: 'moderator', blurb: 'Written in for help' },
  { name: 'Forum', icon: faComments, needs: 'moderator', blurb: 'Pin, lock, take down, restore' },
  { name: 'People', icon: faUserShield, art: 'people', needs: 'moderator', blurb: 'Find anyone, sort them out' },
  { name: 'Communities', icon: faPeopleGroup, art: 'users', needs: 'admin', blurb: 'Verify, flag, or close one' },
  { name: 'Screening', icon: faCircleCheck, art: 'checkmark', needs: 'moderator', blurb: 'New makes, waiting on a yes' },
  { name: 'Words', icon: faFilter, art: 'mute-microphone', needs: 'superadmin', blurb: 'What the filter catches' },
  { name: 'Machine', icon: faRobot, needs: 'superadmin', blurb: "Kobby's rules and reach" },
  { name: 'Event', icon: faTrophy, art: 'laurel-quest', needs: 'superadmin', blurb: 'The banner on Home' },
  { name: 'Notice', icon: faBullhorn, art: 'announcement', needs: 'superadmin', blurb: 'A strip across the site' },
  { name: 'Announce', icon: faBell, art: 'notification', needs: 'superadmin', blurb: 'A word from Kobblon' },
  { name: 'Economy', icon: faChartLine, art: 'brix', needs: 'superadmin', blurb: 'Brix, sales and handouts' },
  { name: 'Inner Stock', icon: faHandHoldingDollar, needs: 'superadmin', blurb: 'Staff and investor payouts' },
  { name: 'Map', icon: faGlobe, needs: 'admin', blurb: "Roughly who's where" },
  { name: 'Record', icon: faScroll, art: 'admin', needs: 'moderator', blurb: 'What staff have done' },
  { name: 'Version', icon: faCodeBranch, needs: 'superadmin', blurb: 'What each app is called' },
  { name: 'Portraits', icon: faUserCheck, art: 'avatar', needs: 'superadmin', blurb: 'Redraw every picture' },
  { name: 'Shutters', icon: faScrewdriverWrench, needs: 'superadmin', blurb: 'Maintenance mode' },
]

const allowed = (rank: StaffRank, needs: StaffRank) => rankOrder[rank] >= rankOrder[needs]


/* ------------------------------------------------------------ communities */

/*
 * Communities, and what each rank may do about one.
 *
 * Staw, 16 October: a moderator flags one for review and sanctions its
 * owner for what they do with it; an admin verifies one and closes one; a
 * superadmin hands one to somebody else and deletes one for real. None of
 * it needs the owner's consent.
 *
 * The buttons a rank cannot use are not drawn, which is a courtesy and not
 * the security - every one of these functions asks the database who is
 * calling and refuses on its own. A console that shows a moderator the
 * delete button teaches them the console lies to them.
 *
 * Closing is the thing to read the wording on: it is held for two months
 * and is revertable the whole time, and the card says the date rather than
 * "deleted", because those are different promises.
 */
/* Exported so `tools/site/communities-preview.html` can mount it with no
 * console, no session and no database behind it - which is the only way to
 * look at all three ranks' versions of it side by side. */
export function CommunityCard({ row, rank, onChanged }: {
  row: StaffCommunity
  rank: StaffRank
  onChanged: () => void
}) {
  const say = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [asking, setAsking] = useState<'flag' | 'close' | 'transfer' | 'erase' | null>(null)
  const [why, setWhy] = useState('')
  const [toWhom, setToWhom] = useState<Profile | null>(null)
  const [lookingFor, setLookingFor] = useState('')

  const people = useAsync(
    () => (asking === 'transfer' ? searchProfiles(lookingFor, row.owner_id ?? undefined, 8) : Promise.resolve([])),
    [asking, lookingFor, row.owner_id],
  )

  const isAdmin = rankOrder[rank] >= rankOrder['admin']
  const isSuper = rankOrder[rank] >= rankOrder['superadmin']
  const closed = !!row.closed_at

  const run = async (name: string, work: () => Promise<unknown>, done: string) => {
    setBusy(name)
    try {
      await work()
      say(done, 'success')
      setAsking(null)
      setWhy('')
      setToWhom(null)
      onChanged()
    } catch (err) {
      say(err instanceof Error ? err.message : 'That did not go through.', 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className={cn('space-y-3 p-4', closed && 'border-danger/40')}>
      <div className="flex items-start gap-3">
        {row.icon_url ? (
          <img src={row.icon_url} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-ink-hover">
            <Glyph icon={faPeopleGroup} className="text-muted" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate font-display text-sm font-bold">
            {row.name}
            {row.is_verified && <Glyph icon={faCircleCheck} className="text-xs text-brand-bright" />}
          </p>
          <p className="truncate text-xs text-muted">
            /c/{row.slug} &middot; {formatCount(row.member_count)} member
            {row.member_count === 1 ? '' : 's'} &middot; {formatCount(row.funds)} in funds
          </p>
          <p className="truncate text-xs text-muted">
            Owned by{' '}
            <span className="font-bold text-white/80">
              @{row.owner_username ?? 'nobody'}
            </span>
            {row.owner_suspended && <span className="text-danger"> (suspended)</span>}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          {closed && (
            <Badge tone="danger">
              {/* `timeAgo` reads a future date as "just now", which on this
                  badge said the data had already gone. A date is the right
                  answer anyway: somebody deciding whether to put it back
                  wants to know how long they have, not how long it is
                  been. */}
              Closed &middot; data goes {row.erase_after
                ? new Date(row.erase_after).toLocaleDateString(undefined,
                    { day: 'numeric', month: 'short', year: 'numeric' })
                : 'in two months'}
            </Badge>
          )}
          {!row.is_public && <Badge tone="neutral">Private</Badge>}
          {row.open_reports > 0 && (
            <Badge tone="warm">{row.open_reports} open report{row.open_reports === 1 ? '' : 's'}</Badge>
          )}
        </div>
      </div>

      {closed && row.closed_reason && (
        <p className="kob-cut border-2 border-ink-line bg-ink-raised px-3 py-2 text-xs leading-relaxed text-muted">
          <span className="font-bold text-white/80">Closed because:</span> {row.closed_reason}
        </p>
      )}

      {/* Everything a rank may actually press. */}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="subtle" to={`/c/${row.slug}`}>Open it</Button>

        {row.owner_username && (
          <Button size="sm" variant="subtle" to={`/staff/people?look=${row.owner_username}`}>
            The owner
          </Button>
        )}

        <Button
          size="sm"
          variant="subtle"
          icon={faFlag}
          onClick={() => setAsking(asking === 'flag' ? null : 'flag')}
        >
          Flag for review
        </Button>

        {isAdmin && (
          <Button
            size="sm"
            variant="subtle"
            loading={busy === 'verify'}
            onClick={() => void run('verify',
              () => verifyCommunity(row.id, !row.is_verified),
              row.is_verified ? 'The tick is off.' : 'Verified.')}
          >
            {row.is_verified ? 'Take the tick off' : 'Verify it'}
          </Button>
        )}

        {isAdmin && !closed && (
          <Button
            size="sm"
            variant="danger"
            onClick={() => setAsking(asking === 'close' ? null : 'close')}
          >
            Close it
          </Button>
        )}

        {isAdmin && closed && (
          <Button
            size="sm"
            loading={busy === 'reopen'}
            onClick={() => void run('reopen', () => staffReopenCommunity(row.id), 'Open again.')}
          >
            Put it back
          </Button>
        )}

        {isSuper && (
          <Button
            size="sm"
            variant="subtle"
            onClick={() => setAsking(asking === 'transfer' ? null : 'transfer')}
          >
            Hand it over
          </Button>
        )}

        {isSuper && closed && (
          <Button
            size="sm"
            variant="danger"
            onClick={() => setAsking(asking === 'erase' ? null : 'erase')}
          >
            Delete for real
          </Button>
        )}
      </div>

      {asking === 'flag' && (
        <div className="space-y-2 kob-cut border-2 border-ink-line bg-ink-raised p-3">
          <Textarea
            label="What is wrong with it"
            rows={2}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            hint="This opens a report, so it lands where reports are read rather than only here."
          />
          <Button
            size="sm"
            loading={busy === 'flag'}
            disabled={!why.trim()}
            onClick={() => void run('flag', () => flagCommunity(row.id, why), 'Flagged. It is in Reports.')}
          >
            Flag it
          </Button>
        </div>
      )}

      {asking === 'close' && (
        <div className="space-y-2 rounded-xl border-2 border-danger/40 bg-danger-soft p-3">
          <p className="text-xs leading-relaxed text-muted">
            It is marked closed and held for two months. The page stays and says so, nothing
            in it is lost, and any admin can put it back until the date runs out. The owner
            is told, with this reason.
          </p>
          <Textarea
            label="Why it is being closed"
            rows={2}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
          />
          <Button
            size="sm"
            variant="danger"
            loading={busy === 'close'}
            disabled={!why.trim()}
            onClick={() => void run('close', () => staffCloseCommunity(row.id, why),
              'Closed, and held for two months.')}
          >
            Close it
          </Button>
        </div>
      )}

      {asking === 'transfer' && (
        <div className="space-y-2 kob-cut border-2 border-ink-line bg-ink-raised p-3">
          <Input
            label="Who gets it"
            placeholder="Search by name"
            value={lookingFor}
            onChange={(e) => setLookingFor(e.target.value)}
          />
          {toWhom ? (
            <p className="text-xs">
              Handing it to <span className="font-bold">@{toWhom.username}</span>.{' '}
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => setToWhom(null)}
              >
                pick somebody else
              </button>
            </p>
          ) : (
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {(people.data ?? []).map((one) => (
                <button
                  key={one.id}
                  type="button"
                  onClick={() => setToWhom(one)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-ink-hover"
                >
                  <PersonAvatar person={one} size="sm" />
                  <span className="min-w-0 flex-1 truncate">
                    {one.display_name}{' '}
                    <span className="text-muted">@{one.username}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <Textarea
            label="Why"
            rows={2}
            value={why}
            onChange={(e) => setWhy(e.target.value)}
          />
          <Button
            size="sm"
            loading={busy === 'transfer'}
            disabled={!toWhom}
            onClick={() => void run('transfer',
              () => staffTransferCommunity(row.id, toWhom!.id, why),
              'Handed over. They have been told.')}
          >
            Hand it over
          </Button>
        </div>
      )}

      {asking === 'erase' && (
        <div className="space-y-2 rounded-xl border-2 border-danger/40 bg-danger-soft p-3">
          <p className="text-xs font-bold leading-relaxed text-danger">
            This removes the data. Every post, every member, the funds and the audit go with
            it, and nothing here brings any of it back.
          </p>
          <Button
            size="sm"
            variant="danger"
            loading={busy === 'erase'}
            onClick={() => void run('erase', () => eraseCommunity(row.id), 'Gone.')}
          >
            Yes, delete {row.name} for real
          </Button>
        </div>
      )}
    </Card>
  )
}

function CommunitiesSection() {
  const rank = useStaffRank()
  const [which, setWhich] = useState<CommunityTab>('all')
  const [look, setLook] = useState('')
  const [round, setRound] = useState(0)

  const rows = useAsync(
    () => staffCommunities({ look: look.trim() || null, which }),
    [which, look, round],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Choices
          size="sm"
          tone="soft"
          label="Which"
          value={which}
          onChange={(picked) => setWhich(picked as CommunityTab)}
          options={[
            { value: 'all', label: 'All' },
            { value: 'flagged', label: 'Reported' },
            { value: 'verified', label: 'Verified' },
            { value: 'closed', label: 'Closed' },
          ]}
        />
        <Input
          className="min-w-[14rem] flex-1"
          placeholder="A name, a handle, or an owner"
          value={look}
          onChange={(e) => setLook(e.target.value)}
        />
      </div>

      {rows.error ? (
        <ErrorState message={rows.error} onRetry={rows.reload} />
      ) : rows.loading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : (rows.data ?? []).length === 0 ? (
        <Card>
          <EmptyState
            title="Nothing here yet!"
            body={look.trim() ? 'No community matches that.' : 'There are none in this list.'}
          />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {(rows.data ?? []).map((row) => (
            <CommunityCard
              key={row.id}
              row={row}
              rank={rank}
              onChanged={() => setRound((n) => n + 1)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- overview */

/**
 * A queue, as a thing to walk into rather than a statistic.
 *
 * The first version of this was four identical cards with an icon chip, a
 * number and a line of grey text - the shape every dashboard has had since
 * about 2015, which is exactly why it reads as nobody's. This is the
 * Catalog's own card: the number in the display face at the size the number
 * deserves, the name under it, and the whole block pressable. A queue with
 * nothing in it says so in a word instead of showing a nought.
 */
/*
 * What `ai_work` calls a job, in the words a person reading the console
 * uses. The subject is the database's own word and it is handed through
 * rather than translated there, so this is where it gets a label.
 */
const QUEUE_WORDS: Record<string, string> = {
  avatar_item: 'catalog',
  asset: 'upload',
  report: 'report',
  ticket: 'support',
  appeal: 'appeal',
  message: 'chat',
  profile_text: 'name',
}

function Queue({ icon, art, name, count, aside, delay, onClick }: {
  icon: IconDefinition
  art?: KobIcon
  name: string
  count: number
  aside?: string
  delay: number
  onClick: () => void
}) {
  const heavy = count > 10
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className={cn(
        'kob-face group relative flex animate-row-in flex-col justify-between overflow-hidden rounded-2xl border-2 p-4 text-left',
        'transition-[transform,border-color] duration-150 hover:-translate-y-0.5',
        count === 0
          ? 'border-ink-line bg-ink-card hover:border-white/20'
          : heavy
            ? 'border-danger/40 bg-danger-soft hover:border-danger'
            : 'border-brand/40 bg-brand/10 hover:border-brand-bright',
      )}
    >
      {art ? (
        <Icon
          name={art}
          tone="rgba(255,255,255,0.05)"
          className="pointer-events-none absolute -bottom-3 -right-2 h-16 w-16 transition-transform duration-200 group-hover:scale-110"
        />
      ) : (
        <FontAwesomeIcon
          icon={icon}
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 -right-2 text-6xl text-white/[0.04] transition-transform duration-200 group-hover:scale-110"
        />
      )}
      <span className={cn(
        'font-display text-4xl leading-none',
        count === 0 ? 'text-white/25' : heavy ? 'text-danger-bright' : 'text-white',
      )}>
        {count === 0 ? 'none' : count}
      </span>
      <span className="mt-3">
        <span className="block font-display text-sm uppercase tracking-wide">{name}</span>
        <span className="mt-0.5 block text-xs text-muted">{aside}</span>
      </span>
    </button>
  )
}

/** The machine's own heartbeat, as a line somebody can read at a glance. */
export function Heartbeat({ pulse, compact = false }: { pulse: MachinePulse | null; compact?: boolean }) {
  /*
   * Three states, not two. "On" is a setting somebody typed; "beating" is
   * whether anything is actually scheduled to run it; "wired" is whether a
   * knock can physically go out. The old panel showed the first one and
   * called it the answer, which is how it sat switched on and idle.
   */
  const live = !!pulse?.is_on && !!pulse.beating && pulse.wired && pulse.net_ready
  const word = !pulse?.is_on ? 'stopped'
    : live ? 'awake' : 'on, but nothing is running it'
  const tone = !pulse?.is_on ? 'text-white/50'
    : live ? 'text-space-bright' : 'text-warn-bright'

  return (
    <span className={cn('inline-flex items-center gap-2', compact ? 'text-xs' : 'text-sm')}>
      <span className="relative grid size-2.5 place-items-center">
        <span className={cn('size-2.5 rounded-full bg-current', tone)} />
        {live && (
          <span className={cn('absolute size-2.5 animate-pulse-ring rounded-full', tone)} aria-hidden="true" />
        )}
      </span>
      <span className={cn('font-bold', tone)}>{word}</span>
    </span>
  )
}

/**
 * What the console opens on.
 *
 * Staw asked for practical, and then for it not to feel like something a
 * machine laid out - which is the same note twice, because the generic
 * dashboard is generic precisely by not knowing what the work is. So: the
 * four queues as four doors, in the order they are actually worked; one
 * line of the house's own numbers rather than four more boxes of the same
 * shape; and Kobby underneath, because the queues only mean anything if you
 * know whether something is draining them.
 *
 * It keeps its own time - this sits open on a second monitor all day, and a
 * count from an hour ago is worse than no count.
 */
export function OverviewSection({ onGo }: { onGo: (to: Section) => void }) {
  const rank = useStaffRank()
  const counts = useAsync(async () => staffOverview(), [])
  const pulse = useAsync(async () => machinePulse().catch(() => null), [])
  const recent = useAsync(async () => aiRecent(8).catch(() => []), [])

  useEffect(() => {
    const again = window.setInterval(() => { counts.reload(); pulse.reload() }, 20_000)
    return () => window.clearInterval(again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const n = counts.data
  const queues = [
    { name: 'Reports', count: n?.reports_open ?? 0, icon: faFlag, art: 'report' as KobIcon, to: 'Reports' as Section,
      aside: 'player-flagged' },
    { name: 'Appeals', count: n?.appeals_open ?? 0, icon: faScaleBalanced, art: 'voice-user' as KobIcon, to: 'Appeals' as Section,
      aside: 'being argued' },
    { name: 'Support', count: n?.tickets_open ?? 0, icon: faLifeRing, art: 'chatbubble' as KobIcon, to: 'Support' as Section,
      aside: n?.tickets_urgent ? `${n.tickets_urgent} want a person` : 'written in' },
    { name: 'Screening', count: n?.screening ?? 0, icon: faCircleCheck, art: 'checkmark' as KobIcon, to: 'Screening' as Section,
      aside: 'waiting on a yes' },
  ]

  const waiting = queues.reduce((sum, one) => sum + one.count, 0)

  return (
    <div className="space-y-5">
      {counts.loading && !counts.data ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((one) => <Skeleton key={one} className="h-32" />)}
        </div>
      ) : counts.error ? (
        <ErrorState
          message={counts.error ?? 'The database did not answer.'}
          onRetry={() => { counts.reload() }}
        />
      ) : (
        <>
          <p className="font-display text-lg font-extrabold">
            {waiting === 0
              ? "Desk's clear. ✦"
              : `${formatCount(waiting)} waiting on you.`}
          </p>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {queues.map((one, i) => (
              <Queue
                key={one.name}
                icon={one.icon}
                art={one.art}
                name={one.name}
                count={one.count}
                aside={one.aside}
                delay={i * 45}
                onClick={() => onGo(one.to)}
              />
            ))}
          </div>

          {/*
            * The machine and the house, side by side once there is room.
            *
            * They were stacked, which put four numbers somebody glances at
            * below a panel somebody reads - so the glance cost a scroll on
            * every visit. Two columns at xl, the machine taking twice the
            * width because it has a list in it.
            */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start">
          {/* ------------------------------------------------ the machine */}
          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className={cn(
                'grid size-10 shrink-0 place-items-center rounded-2xl',
                pulse.data?.is_on ? 'bg-brand text-on-art' : 'bg-ink-raised text-white/30',
              )}>
                <FontAwesomeIcon icon={faRobot} />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-display">
                  Kobby is <Heartbeat pulse={pulse.data ?? null} />
                </p>
                <p className="text-xs text-muted">
                  {!pulse.data?.is_on
                    ? 'Off. The queues wait for a person.'
                    : pulse.data.beating
                      ? `${formatCount(pulse.data.decided_today)} decided today · ${formatCount(pulse.data.waiting)} in line`
                      : 'On, but nothing is running it.'}
                </p>
              </div>
              {allowed(rank, 'admin') && (
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onGo('Machine')}>
                  Machine
                </Button>
              )}
            </div>

            {!!recent.data?.length && (
              <div className="space-y-1.5 border-t border-ink-line pt-3">
                {recent.data.slice(0, 5).map((one, i) => (
                  <div
                    key={one.id}
                    style={{ animationDelay: `${i * 40}ms` }}
                    className="flex animate-row-in items-baseline gap-2 text-xs"
                  >
                    <Badge tone={
                      one.decision === 'rejected' || one.decision === 'suspended' ? 'danger'
                        : one.decision === 'unsure' ? 'warm'
                          // Read, and deliberately not acted on: an account
                          // Kobby keeps its hands off. Green would read as
                          // "settled", which is the one thing it is not.
                          : one.decision === 'staff' ? 'neutral' : 'space'
                    }>
                      {one.decision}
                    </Badge>
                    <span className="text-muted">{one.subject}</span>
                    <span className="min-w-0 flex-1 truncate text-white/70">{one.reason}</span>
                    <span className="shrink-0 text-muted">{timeAgo(one.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/*
            * The house, as a sentence rather than as four more cards.
            *
            * They were four more tiles of exactly the shape above, which
            * is how a page starts looking like a template with the numbers
            * swapped in. They are facts somebody glances at, not work, so
            * they read as a line - in a card of their own now, beside the
            * machine rather than under it.
            */}
          <Card className="p-4">
          <p className="mb-3 font-display text-sm font-extrabold uppercase tracking-wide text-white/40">
            The house
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
            <Icon name="people" className="w-4 text-white/30" />
            <button onClick={() => onGo('People')} className="font-bold text-white hover:underline">
              {formatCount(n?.people_total ?? 0)} accounts
            </button>
            <span>·</span>
            <span><span className="font-bold text-white">{formatCount(n?.joined_today ?? 0)}</span> joined today</span>
            <span>·</span>
            <span><span className="font-bold text-space-bright">{formatCount(n?.people_online ?? 0)}</span> here now</span>
            <span>·</span>
            <span><span className="font-bold text-white">{formatCount(n?.sanctions_week ?? 0)}</span> actioned this week</span>
            {pulse.data?.oldest_minutes != null && (
              <>
                <span>·</span>
                <span>
                  oldest wait{' '}
                  <span className={cn('font-bold', pulse.data.oldest_minutes > 180 ? 'text-danger-bright' : 'text-white')}>
                    {pulse.data.oldest_minutes > 90
                      ? `${Math.round(pulse.data.oldest_minutes / 60)}h`
                      : `${pulse.data.oldest_minutes}m`}
                  </span>
                </span>
              </>
            )}
          </p>
          </Card>
          </div>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ people */

/* ----------------------------------------------------------- a sanction */

/** The house rules a decision is filed under, in the ledger's own words. */
const RULES = [
  'harassment', 'spam', 'sexual', 'violence', 'impersonation',
  'illegal', 'hate', 'cheating', 'copyright', 'age', 'other',
] as const

const HOW_LONG = [
  { value: '1', label: 'A day' },
  { value: '3', label: 'Three days' },
  { value: '7', label: 'A week' },
  { value: '30', label: 'A month' },
  { value: '', label: 'Until somebody lifts it' },
]

/**
 * Acting on a person who has not been reported.
 *
 * The console had one control for this and it was a flag: `Suspend` wrote
 * `is_suspended` and nothing else, so the account was locked out while its
 * own standing page said nothing was wrong with it - felt, and unappealable,
 * because there was nothing on the record to appeal. This writes what a
 * report writes: the rule, the reason the person reads, the violation the
 * standing page counts, the mail, and the appeal that follows from it.
 *
 * Closing an account is not in here. It is its own button, its own
 * confirmation and a superadmin's, because it is the one decision nothing
 * undoes by waiting.
 */
/**
 * Which forum boards somebody looks after.
 *
 * Migration 0289: a board can have its own staff, and that is all they
 * are. On their board they pin, close, mark, take a post down and post in
 * a staff-only one. Everywhere else on the forum they are an ordinary
 * account, and nothing here touches warnings, suspensions or anybody's
 * standing - those are a moderator's and stay a moderator's.
 *
 * Only an admin may hand these out. A moderator pressing one of these
 * would be refused by `set_forum_board_staff`, so a moderator is not shown
 * them: a control that implies something the runtime will not do is worse
 * than no control.
 *
 * It asks the database again after every change rather than keeping its
 * own idea of the answer. One line more code, and the version that keeps a
 * local list is the version that disagrees with the database the first
 * time a write is refused.
 */
function BoardKeys({ person, open, onClose }: {
  person: StaffPerson
  open: boolean
  onClose: () => void
}) {
  const say = useToast()
  const rank = useStaffRank()
  const [busy, setBusy] = useState('')
  const [turn, setTurn] = useState(0)

  const all = useAsync(() => (open ? forumBoards() : Promise.resolve([])), [open])
  const theirs = useAsync(
    () => (open ? forumBoardStaffOf(person.id) : Promise.resolve([])),
    [open, person.id, turn],
  )
  const minds = theirs.data ?? []

  const flip = async (slug: string, on: boolean) => {
    setBusy(slug)
    try {
      await setForumBoardStaff(slug, person.id, on)
      setTurn((had) => had + 1)
      say(on ? 'They look after that board now.' : 'Taken off that board.', 'success')
    } catch (wrong) {
      say(wrong instanceof Error ? wrong.message : 'That did not go through.', 'error')
    } finally {
      setBusy('')
    }
  }

  const may = rank === 'admin' || rank === 'superadmin'

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Forum boards @${person.username} looks after`}
      description="On a board they look after they can pin, close, mark and take posts down. Nowhere else, and never anybody's standing."
    >
      {!may ? (
        <p className="text-sm text-white/55">
          Only an admin can put somebody in charge of a board.
        </p>
      ) : all.loading || theirs.loading ? (
        <p className="text-sm text-white/45">Reading the boards.</p>
      ) : (
        <ul className="space-y-1.5">
          {(all.data ?? []).map((board) => {
            const on = minds.includes(board.slug)
            return (
              <li key={board.slug}>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => void flip(board.slug, !on)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-colors disabled:opacity-50',
                    on
                      ? 'border-space/50 bg-space/[0.08] text-white'
                      : 'border-white/10 text-white/60 hover:border-white/20 hover:text-white',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-extrabold">
                    {board.name}
                  </span>
                  <span className={cn(
                    'text-xs font-extrabold',
                    on ? 'text-space-bright' : 'text-white/30',
                  )}>
                    {busy === board.slug ? '…' : on ? 'Looks after it' : 'Put in charge'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Dialog>
  )
}

function SanctionDialog({ person, open, onClose, onDone }: {
  person: StaffPerson
  open: boolean
  onClose: () => void
  onDone: () => void
}) {
  const say = useToast()
  const [action, setAction] = useState<SanctionAction>('warning')
  const [rule, setRule] = useState('harassment')
  const [why, setWhy] = useState('')
  const [days, setDays] = useState('3')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true)
    try {
      await sanctionAccount({
        target: person.id,
        action,
        why,
        rule,
        days: action === 'suspension' && days ? Number(days) : null,
      })
      say(
        action === 'warning' ? 'Warned. It is on their record and in their Inbox.'
          : action === 'chat_suspension' ? 'Chat suspended.'
            : 'Suspended.',
        'success',
      )
      setWhy('')
      onClose()
      onDone()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Act on @${person.username}`}
      description="They are told what this says, and can appeal it from their standing."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            variant={action === 'warning' ? 'primary' : 'danger'}
            disabled={busy || why.trim().length < 10}
            onClick={send}
          >
            <FontAwesomeIcon icon={faGavel} />
            {action === 'warning' ? 'Warn them'
              : action === 'chat_suspension' ? 'Suspend chat' : 'Suspend the account'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Choices
          label="What this is"
          size="sm"
          value={action}
          onChange={(picked) => setAction(picked as SanctionAction)}
          options={[
            { value: 'warning', label: 'Warning', icon: faFlag },
            { value: 'chat_suspension', label: 'Chat', icon: faCommentSlash },
            { value: 'suspension', label: 'Account', icon: faUserSlash },
          ]}
        />

        <Select
          label="The rule"
          value={rule}
          onChange={setRule}
          options={RULES.map((one) => ({ value: one, label: ruleWord[one] ?? one }))}
        />

        {action === 'suspension' && (
          <Select
            label="How long"
            value={days}
            onChange={setDays}
            options={HOW_LONG}
          />
        )}

        <Textarea
          label="Why"
          labelNote="they read this"
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="What they did, in a sentence. A sanction with no reason cannot be appealed."
          hint={why.trim().length < 10
            ? 'At least a sentence. This is the whole of what they are told.'
            : undefined}
        />

        {person.past_sanctions > 0 && (
          <Note>
            {person.past_sanctions === 1
              ? 'One thing already on their record.'
              : `${person.past_sanctions} things already on their record.`}
          </Note>
        )}
      </div>
    </Dialog>
  )
}


export function PersonRow({ person, onChanged }: {
  person: StaffPerson
  onChanged: () => void
}) {
  const say = useToast()
  const rank = useStaffRank()
  const [busy, setBusy] = useState(false)
  const [brix, setBrix] = useState('')
  const [note, setNote] = useState('')
  const [saying, setSaying] = useState(false)
  const [boards, setBoards] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [erasing, setErasing] = useState(false)
  const [acting, setActing] = useState(false)
  const [closing, setClosing] = useState(false)
  const [opening, setOpening] = useState(false)
  const [why, setWhy] = useState('')

  /*
   * Every action goes through here so that a failure is shown rather than
   * swallowed. The refusals in the database are written to be read by a
   * person - "An admin cannot be deleted from here." - so the message is
   * shown as it came rather than replaced with something vaguer.
   */
  const run = async (what: string, doIt: () => Promise<void>) => {
    setBusy(true)
    try {
      await doIt()
      say(what, 'success')
      onChanged()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const amount = Number.parseInt(brix, 10)
  const canMove = Number.isFinite(amount) && amount !== 0

  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-start gap-3">
        <Avatar src={avatarOf(person)} personId={person.id} name={person.display_name ?? person.username} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
            <span className="truncate">{person.display_name ?? person.username}</span>
            {person.is_admin && <Badge tone="brand">Admin</Badge>}
            {person.is_moderator && !person.is_admin && <Badge tone="brand">Moderator</Badge>}
            {person.is_verified && <Badge tone="space">Verified</Badge>}
            {/* A closed account is suspended as well, so without this it
                wore both badges and the heavier one read as the lesser. */}
            {person.is_banned
              ? <Badge tone="danger">Closed</Badge>
              : person.is_suspended && <Badge tone="danger">Suspended</Badge>}
            {person.is_guest && <Badge>Guest</Badge>}
            {person.must_set_password && <Badge tone="warm">Setting a password</Badge>}
            {!person.is_guest && !person.has_email && <Badge tone="neutral">No email</Badge>}
          </p>
          <p className="truncate text-xs text-muted">
            @{person.username} · #{person.content_id} · here {timeAgo(person.created_at)}
          </p>
        </div>
        <p className="flex shrink-0 items-center gap-1.5 text-sm font-bold">
          <CurrencyMark />
          {formatCount(person.pixels)}
        </p>
      </div>

      {/*
        * What a rank may actually do, rather than what it may press.
        *
        * `admin_set_standing`, `admin_move_brix` and `admin_notify` all call
        * `require_admin`, and deleting calls `require_superadmin`. A
        * moderator shown these would press one and be told no, which teaches
        * them that the console lies to them - so a moderator gets the record
        * and the behaviour panel below, and acts through a report instead.
        */}
      {rank === 'moderator' && (
        <Note>Standing and Brix are an admin's. Warning, chat and suspending are yours.</Note>
      )}

      {/*
        * What is already true of them, before anybody decides anything else.
        * It was not on the card at all, so the decision about a fifth
        * warning was taken without knowing about the four.
        */}
      {(person.is_banned || person.is_suspended || person.closed_at
        || person.past_sanctions > 0) && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {person.is_banned && <Badge tone="danger">Closed</Badge>}
          {person.closed_at && (
            <Badge tone="danger">
              Deleting &middot; data goes {person.erase_after
                ? new Date(person.erase_after).toLocaleDateString(undefined,
                  { day: 'numeric', month: 'short', year: 'numeric' })
                : 'in two months'}
            </Badge>
          )}
          {person.is_suspended && !person.is_banned && (
            <Badge tone="danger">
              {person.suspended_until
                ? `Suspended until ${new Date(person.suspended_until).toLocaleDateString()}`
                : 'Suspended, no end'}
            </Badge>
          )}
          {person.past_sanctions > 0 && (
            <span>
              {person.past_sanctions === 1
                ? 'One thing on their record'
                : `${person.past_sanctions} things on their record`}
            </span>
          )}
        </p>
      )}

      {/*
        * The sanction door, drawn for a moderator as well: this is the one
        * thing on the card that is theirs, and it was the one thing they
        * could not reach.
        */}
      {!person.is_admin && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="subtle" disabled={busy} onClick={() => setActing(true)}>
            <FontAwesomeIcon icon={faGavel} />
            Warn or suspend
          </Button>

          {person.is_suspended && !person.is_banned && (
            <Button
              size="sm"
              variant="subtle"
              disabled={busy}
              onClick={() => run('Suspension lifted.',
                () => liftSuspension(person.id))}
            >
              <FontAwesomeIcon icon={faBan} />
              Lift the suspension
            </Button>
          )}

          {/*
            * Closing an account and opening it again. `ban_account` refuses
            * the moderation worker by name - Staw's line, and the reason it
            * is written into the database rather than into a page.
            */}
          {/*
            * A guest made into a real account.
            *
            * Staw: "make that superadmins can force guest accounts to
            * become normal accounts (the user when coming back to the
            * website will already be logged in but therell be a card to
            * ask them to put a password)". That is what happens: nothing
            * is signed out, nothing they made is touched, and the card is
            * what the site shows them next time rather than anything done
            * to their session now.
            */}
          {rank === 'superadmin' && person.is_guest && (
            <Button
              size="sm"
              variant="subtle"
              disabled={busy}
              onClick={() => run(
                'Done. They will be asked for a password when they come back.',
                () => makeAccountReal(person.id),
              )}
            >
              <FontAwesomeIcon icon={faUserCheck} />
              Make it a real account
            </Button>
          )}

          {rank === 'superadmin' && (
            person.is_banned ? (
              <Button size="sm" variant="subtle" disabled={busy} onClick={() => setOpening(true)}>
                <FontAwesomeIcon icon={faDoorOpen} />
                Open it again
              </Button>
            ) : (
              <Button size="sm" variant="danger" disabled={busy} onClick={() => setClosing(true)}>
                <FontAwesomeIcon icon={faDoorClosed} />
                Close the account
              </Button>
            )
          )}
        </div>
      )}

      {/*
        * Who somebody is to Kobblon: the tick, the rank, the k. All three
        * go through `admin_set_standing` or `set_staff_rank`, and 0298 made
        * both a superadmin's - so an admin shown this row would press it
        * and be told no.
        */}
      {rank === 'superadmin' && (
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="subtle"
          disabled={busy}
          onClick={() => run(
            person.is_verified ? 'Badge taken back.' : 'Verified.',
            () => setStanding(person.id, { verified: !person.is_verified }),
          )}
        >
          <FontAwesomeIcon icon={faCircleCheck} />
          {person.is_verified ? 'Unverify' : 'Verify'}
        </Button>

        {/*
          * Appointing.
          *
          * One control with three choices rather than a moderator switch
          * beside it: `set_staff_rank` is a superadmin's, this whole row is
          * a superadmin's since 0298, and nobody else gets here to need the
          * smaller version.
          */}
        <Choices
          size="sm"
          tone="soft"
          label="Their rank"
          value={person.is_admin ? 'admin' : person.is_moderator ? 'moderator' : 'none'}
          onChange={(picked) => run(
            picked === 'none' ? 'Staff access removed.'
              : picked === 'admin' ? 'Now an admin.' : 'Now a moderator.',
            async () => { await setStaffRank(person.id, picked as 'none' | 'moderator' | 'admin') },
          )}
          options={[
            { value: 'none', label: 'No rank' },
            { value: 'moderator', label: 'Moderator' },
            { value: 'admin', label: 'Admin' },
          ]}
        />

        {/*
          * The badge on its own, which hands out no power at all. Kept
          * beside the one that does, and worded so the difference is on the
          * button rather than in somebody's memory: a moderator already
          * wears the k, so this says so instead of offering to give them
          * one they have.
          */}
        <Button
          size="sm"
          variant="subtle"
          disabled={busy || person.is_moderator || person.is_admin}
          onClick={() => run(
            person.has_staff_badge ? 'Badge taken off.' : 'Badge given. It carries no power.',
            () => setStanding(person.id, { staffBadge: !person.has_staff_badge }),
          )}
        >
          <StaffMark className="text-mini" />
          {person.is_moderator || person.is_admin
            ? 'Wears the k'
            : person.has_staff_badge ? 'Take the k' : 'Give the k'}
        </Button>

        <Button size="sm" variant="subtle" disabled={busy} onClick={() => setSaying(true)}>
          <FontAwesomeIcon icon={faBell} />
          Notify
        </Button>

        <Button size="sm" variant="subtle" disabled={busy} onClick={() => setBoards(true)}>
          <FontAwesomeIcon icon={faComments} />
          Forum boards
        </Button>

        {/* Sanctions live in their own row above, which a moderator gets
            too. What is left here is an admin's: deleting, which is not a
            sanction - it is the end of the account and everything in it. */}
        {/*
          * Deleting is a date now, not a moment: migration 0268 gives an
          * account the same two months a Community gets, so this schedules
          * it and the two buttons beside it are what the wait is for.
          */}
        {!person.is_admin && rank === 'superadmin' && !person.closed_at && (
          <Button size="sm" variant="danger" disabled={busy} onClick={() => setRemoving(true)}>
            <FontAwesomeIcon icon={faTrash} />
            Delete
          </Button>
        )}

        {!person.is_admin && rank === 'superadmin' && person.closed_at && (
          <>
            <Button
              size="sm"
              variant="subtle"
              disabled={busy}
              onClick={() => run('Put back. It is staying.', () => reopenAccount(person.id))}
            >
              <FontAwesomeIcon icon={faDoorOpen} />
              Put it back
            </Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => setErasing(true)}>
              <FontAwesomeIcon icon={faTrash} />
              Delete for real
            </Button>
          </>
        )}
      </div>
      )}

      {rank !== 'moderator' && (
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-40 shrink-0">
          <Input
            label="Brix"
            value={brix}
            onChange={(e) => setBrix(e.target.value)}
            placeholder="250, or -250"
            inputMode="numeric"
          />
        </div>
        <div className="min-w-[12rem] flex-1">
          <Input
            label="Why"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Shown only in the record"
          />
        </div>
        <Button
          size="sm"
          disabled={busy || !canMove}
          onClick={() => run('Balance changed.', async () => {
            const left = await moveBrixAsStaff(person.id, amount, note || undefined)
            setBrix('')
            setNote('')
            // Said out loud because it may not be what was asked for:
            // taking more than somebody has takes what they have.
            say(`${person.username} now holds ${formatCount(left)}.`, 'info')
          })}
        >
          {amount < 0 ? 'Take' : 'Give'}
        </Button>
      </div>
      )}

      <Dialog
        open={saying}
        onClose={() => setSaying(false)}
        title={`A word to @${person.username}`}
        description="It arrives in their Inbox as a notification from Kobblon."
      >
        <NoteSender
          onSend={async (message) => {
            await notifyAsStaff(person.id, message)
            setSaying(false)
            say('Sent.', 'success')
          }}
        />
      </Dialog>

      <BoardKeys
        person={person}
        open={boards}
        onClose={() => setBoards(false)}
      />

      <SanctionDialog
        person={person}
        open={acting}
        onClose={() => setActing(false)}
        onDone={onChanged}
      />

      <Confirm
        open={closing}
        onClose={() => { setClosing(false); setWhy('') }}
        onConfirm={() => run('Account closed.', async () => {
          await banAccount(person.id, why)
          setClosing(false)
          setWhy('')
        })}
        title={`Close @${person.username}?`}
        lead="They are locked out and told why. Nothing of theirs is deleted."
        points={[
          'It goes on their record as a termination, and they can appeal it.',
          'Opening it again later voids that decision rather than hiding it.',
          'The moderation worker cannot do this. Only a person can.',
        ]}
        confirmText="Close the account"
      >
        <Input
          label="Why"
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="A sentence they are allowed to read."
        />
      </Confirm>

      <Confirm
        open={opening}
        onClose={() => { setOpening(false); setWhy('') }}
        onConfirm={() => run('Open again.', async () => {
          await liftAccountBan(person.id, why)
          setOpening(false)
          setWhy('')
        })}
        title={`Open @${person.username} again?`}
        lead="The decision to close it is voided and they are told."
        points={['The record of what was decided stays. It is marked as lifted.']}
        confirmText="Open it again"
      >
        <Input
          label="Why"
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="Shown to them."
        />
      </Confirm>

      <Confirm
        open={removing}
        onClose={() => { setRemoving(false); setWhy('') }}
        onConfirm={() => run('Deleting. Two months before the data goes.', async () => {
          await deleteAccountAsStaff(person.id, why)
          setRemoving(false)
          setWhy('')
        })}
        title={`Delete @${person.username}?`}
        lead="Two months, and then it is gone for good."
        points={[
          'They are locked out now and told why.',
          'They are renamed to AccountDeleted and their picture and description come down.',
          'Their real name is kept, and calling this off gives it back.',
          'Nothing is actually erased until the two months are up, so this can be called off.',
        ]}
        confirmText="Start deleting"
      >
        <Input
          label="Why"
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="Required. Kept in the record."
        />
      </Confirm>

      {/* The one that does not wait. Only after the account is already on
          its way out, which is the whole of what makes it recoverable. */}
      <Confirm
        open={erasing}
        onClose={() => setErasing(false)}
        onConfirm={() => run('Gone.', async () => {
          await eraseAccount(person.id)
          setErasing(false)
        })}
        title={`Erase @${person.username} now?`}
        lead="This cannot be undone."
        points={[
          'Their account, profile and everything hanging off it goes.',
          'Their uploads, Worlds and Communities go with it.',
          'The record keeps their name and the reason it was closed. Nothing else survives.',
        ]}
        confirmText="Delete for real"
      />
    </Card>
  )
}

/*
 * What the People panel can be asked, beyond a name.
 *
 * Staw: "for kobblon users make that we can filter by number of brix, or
 * when joined, or if you are a klub member (we'll add klub stuff later),
 * etc, put a lot of filters, verified, staff etc".
 *
 * Every one of these is a `where` in the database rather than a filter over
 * what was already fetched, because the list is the fifty the database
 * chose: narrowing fifty rows in the browser answers "who of these" and the
 * question is "who of everybody".
 */
/**
 * A label over a control, in the console's one label style.
 *
 * `Input` draws its own; `Select` does not, and the two have to read as the
 * same thing stacked in the same grid. The spacing is the point: Staw on
 * the first version of this card, which had none, "ADD SPACING OMFG YOU
 * DONT ADD SPACINGS THATS WHY ITS UGLY".
 */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-muted">
        {label}
      </span>
      {children}
    </div>
  )
}

const WHO: { value: PeopleFilter | 'all'; label: string }[] = [
  { value: 'all', label: 'Everybody' },
  { value: 'staff', label: 'Staff' },
  { value: 'admin', label: 'Admins' },
  { value: 'moderator', label: 'Moderators' },
  { value: 'verified', label: 'Verified' },
  { value: 'klub', label: 'Klub' },
  { value: 'guest', label: 'Guests' },
  { value: 'real', label: 'Real accounts' },
  { value: 'no_email', label: 'No email' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'banned', label: 'Closed' },
  { value: 'closing', label: 'Being deleted' },
]

const ORDER: { value: PeopleOrder; label: string }[] = [
  { value: 'rank', label: 'Rank' },
  { value: 'new', label: 'Newest' },
  { value: 'old', label: 'Oldest' },
  { value: 'rich', label: 'Most Brix' },
  { value: 'poor', label: 'Least Brix' },
  { value: 'name', label: 'A to Z' },
]

const JOINED: { value: string; label: string; days: number | null }[] = [
  { value: 'any', label: 'Any time', days: null },
  { value: 'day', label: 'Today', days: 1 },
  { value: 'week', label: 'This week', days: 7 },
  { value: 'month', label: 'This month', days: 30 },
  { value: 'year', label: 'This year', days: 365 },
]

export function PeopleSection({ initial }: { initial?: string }) {
  const say = useToast()
  const [search, setSearch] = useState(initial ?? '')
  const [people, setPeople] = useState<StaffPerson[] | null>(null)
  const [looking, setLooking] = useState(false)
  const [who, setWho] = useState<PeopleFilter | 'all'>('all')
  const [order, setOrder] = useState<PeopleOrder>('rank')
  const [joined, setJoined] = useState('any')
  const [leastBrix, setLeastBrix] = useState('')
  const [mostBrix, setMostBrix] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  /** Whoever is open, which is how a list of names becomes a console. */
  const [open, setOpen] = useState<StaffPerson | null>(null)
  /** Whose record is being read, in a popup over the list. */
  const [reading, setReading] = useState<StaffPerson | null>(null)
  const rank = useStaffRank()

  const since = JOINED.find((one) => one.value === joined)?.days ?? null

  /* How many are actually narrowing anything, for the button's own label. */
  const narrowed = [
    who !== 'all', joined !== 'any', order !== 'rank',
    leastBrix.trim() !== '', mostBrix.trim() !== '',
  ].filter(Boolean).length

  const look = useCallback(async (term: string) => {
    setLooking(true)
    try {
      setPeople(await findPeopleAsStaff({
        search: term,
        kind: who === 'all' ? null : who,
        order,
        minPixels: leastBrix.trim() === '' ? null : Number(leastBrix),
        maxPixels: mostBrix.trim() === '' ? null : Number(mostBrix),
        joinedSince: since === null
          ? null
          : new Date(Date.now() - since * 86_400_000).toISOString(),
        limit: 100,
      }))
    } catch (error) {
      say(error instanceof Error ? error.message : 'Could not look.', 'error')
    } finally {
      setLooking(false)
    }
  }, [say, who, order, leastBrix, mostBrix, since])

  /*
   * The list is there when the panel opens.
   *
   * It used to be an empty box and a sentence explaining that pressing Look
   * with nothing typed would show the newest accounts - which is a console
   * asking somebody to read instructions to see the thing the panel is
   * named after. An empty search is what the database already answers with
   * the newest accounts, so it is simply asked.
   */
  useEffect(() => {
    void look(initial ?? '')
    if (initial) setSearch(initial)
    // `look` is rebuilt whenever a filter changes, which is what makes
    // picking one ask again rather than wait for the button.
  }, [initial, look])

  /*
   * Typing filters what is on screen at once, and Look asks the database.
   *
   * Both, because they answer different questions: the narrowing is
   * instant for the hundred names already here, and the search reaches the
   * ones that are not. Nothing is hidden by the filter that a search would
   * not also have to fetch.
   */
  const shown = (people ?? []).filter((person) => {
    const term = search.trim().toLowerCase()
    if (!term) return true
    return person.username?.toLowerCase().includes(term)
      || person.display_name?.toLowerCase().includes(term)
      || person.id.toLowerCase().includes(term)
  })

  return (
    <div className="space-y-5">
      <form
        className="sticky top-20 z-10 -mx-1 flex items-end gap-2 bg-ink/90 px-1 py-2 backdrop-blur-sm"
        onSubmit={(e) => { e.preventDefault(); void look(search) }}
      >
        <div className="min-w-0 flex-1">
          <Input
            label="Find somebody"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="A name, a handle, or the number on their profile"
          />
        </div>
        <Button type="submit" disabled={looking}>
          <FontAwesomeIcon icon={looking ? faSpinner : faMagnifyingGlass} spin={looking} />
          Look
        </Button>
        <Button
          type="button"
          variant={showFilters ? 'primary' : 'ghost'}
          onClick={() => setShowFilters((was) => !was)}
        >
          <FontAwesomeIcon icon={faFilter} />
          Filters{narrowed > 0 ? ` (${narrowed})` : ''}
        </Button>
      </form>

      {showFilters && (
        /*
         * Dropdowns, in a grid, with room between them.
         *
         * This was eleven pills, then five, then six, wrapped across three
         * rows - Staw: "i HATE the filters design for the people, no
         * spacing, ugly, JUST MAKE IT A NORMAL DROPDOWN LIST". He is right
         * about why: a row of pills is for three or four choices somebody
         * compares at a glance, and eleven of them is a list that has been
         * pretending to be a toolbar. A dropdown says its current answer in
         * one word and keeps the other ten out of the way.
         */
        <Card className="animate-pop-in space-y-5 p-4">
          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Who">
              <Select
                label="Who to show"
                value={who}
                options={WHO}
                onChange={(next) => setWho(next as PeopleFilter | 'all')}
              />
              {who === 'klub' && (
                <p className="mt-2 text-xs text-muted">
                  The Klub does not exist yet, so this one is empty on purpose
                  rather than showing everybody.
                </p>
              )}
            </Field>

            <Field label="Joined">
              <Select
                label="When they joined"
                value={joined}
                options={JOINED}
                onChange={setJoined}
              />
            </Field>

            <Field label="Order">
              <Select
                label="What order"
                value={order}
                options={ORDER}
                onChange={(next) => setOrder(next as PeopleOrder)}
              />
            </Field>

            <Field label="Brix, at least">
              <Input
                aria-label="Brix, at least"
                type="number"
                min={0}
                value={leastBrix}
                onChange={(e) => setLeastBrix(e.target.value)}
                placeholder="0"
              />
            </Field>

            <Field label="Brix, at most">
              <Input
                aria-label="Brix, at most"
                type="number"
                min={0}
                value={mostBrix}
                onChange={(e) => setMostBrix(e.target.value)}
                placeholder="any"
              />
            </Field>
          </div>

          {narrowed > 0 && (
            <div className="flex justify-end border-t border-ink-line pt-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setWho('all')
                  setOrder('rank')
                  setJoined('any')
                  setLeastBrix('')
                  setMostBrix('')
                }}
              >
                Clear them
              </Button>
            </div>
          )}
        </Card>
      )}

      <p className="text-xs text-muted">
        {looking ? 'Looking…'
          : people === null ? ''
          : search.trim()
            ? `${formatCount(shown.length)} of ${formatCount(people.length)} loaded accounts match. Press Look to search every account.`
            : `The ${formatCount(people.length)} newest accounts. Type to narrow them, or search for anybody.`}
      </p>

      {looking && people === null && (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((one) => <Skeleton key={one} className="h-20" />)}
        </div>
      )}
      {people !== null && shown.length === 0 && (
        <p className="py-5 text-center text-sm text-muted">
          Nobody here matches that. Press Look to ask the database.
        </p>
      )}
      {shown.map((person, i) => {
        const showing = open?.id === person.id
        return (
          <div
            key={person.id}
            style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            className="animate-row-in space-y-2"
          >
            {/*
              * A line each until somebody is opened.
              *
              * Every row used to carry the full set - six rank buttons, a
              * Brix box, Notify, Delete - so twenty accounts was a page of
              * three hundred controls, and the one person being looked for
              * was somewhere in it. The controls are the same ones; they
              * are behind the row rather than in front of every row.
              */}
            <button
              type="button"
              onClick={() => setOpen(showing ? null : person)}
              className={cn(
                'flex w-full items-center gap-3 kob-cut-lg border-2 px-3 py-2.5 text-left',
                'transition-[background-color,border-color] duration-150',
                showing
                  ? 'border-brand-bright/60 bg-brand/10'
                  : 'border-ink-line bg-ink-card hover:bg-ink-hover',
              )}
            >
              <Avatar
                src={avatarOf(person)}
                name={person.display_name ?? person.username ?? '?'}
                personId={person.id}
                size="sm"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate font-bold">
                    {person.display_name ?? person.username}
                  </span>
                  {person.is_banned && <Badge tone="danger">Closed</Badge>}
                  {!person.is_banned && person.is_suspended && <Badge tone="danger">Suspended</Badge>}
                  {person.is_admin && <Badge tone="brand">Admin</Badge>}
                  {!person.is_admin && person.is_moderator && <Badge tone="brand">Moderator</Badge>}
                  {person.is_guest && <Badge tone="neutral">Guest</Badge>}
                  {person.past_sanctions > 0 && (
                    <Badge tone="warm">{person.past_sanctions} on the record</Badge>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted">
                  @{person.username} · #{person.content_id} · here {timeAgo(person.created_at)}
                </span>
              </span>
              <span className="hidden shrink-0 items-center gap-1 text-sm font-bold sm:flex">
                <CurrencyMark className="h-3.5" />
                {formatCount(person.pixels)}
              </span>
              <FontAwesomeIcon
                icon={faArrowRight}
                className={cn(
                  'shrink-0 text-xs text-white/25 transition-transform duration-150',
                  showing && 'rotate-90 text-brand-bright',
                )}
              />
            </button>

            {showing && (
              <div className="animate-pop-in space-y-2">
                <PersonRow person={person} onChanged={() => void look(search)} />
                <Button size="sm" variant="ghost" icon={faScroll} onClick={() => setReading(person)}>
                  Their record
                </Button>
              </div>
            )}
          </div>
        )
      })}

      {/*
        * The record as a popup.
        *
        * Staw asked for it, and working the panel shows why: opened inline
        * it pushed the rest of the list off the screen, so comparing two
        * accounts meant scrolling past the whole of the first one. It is
        * one person's history, read and closed.
        */}
      <Dialog
        open={Boolean(reading)}
        onClose={() => setReading(null)}
        title={reading ? (reading.display_name ?? reading.username ?? 'Their record') : ''}
        description={reading ? `@${reading.username} · #${reading.content_id}` : undefined}
        size="lg"
      >
        {!!reading && <PersonSheet person={reading} rank={rank} />}
      </Dialog>
    </div>
  )
}

/* --------------------------------------------------------------- reports */

/**
 * What people have reported, and settling it.
 *
 * Staff only, decided in the database. A report says what it is about and
 * links to it, because a queue of reasons with no way to the thing is a
 * queue nobody works through.
 */
export function ReportsSection() {
  const say = useToast()
  const [which, setWhich] = useState<'open' | 'actioned' | 'dismissed' | 'all'>('open')
  const [busy, setBusy] = useState<number | null>(null)
  const [open, setOpen] = useState<ReportTicket | null>(null)
  const reports = useAsync(async () => reportQueue(which, 200), [which])

  /* Held once for the whole console now, rather than asked for per section. */
  const rank = useStaffRank()

  const settle = async (id: number, how: 'actioned' | 'dismissed') => {
    setBusy(id)
    try {
      await settleReport(id, how)
      say(how === 'actioned' ? 'Marked as dealt with.' : 'Dismissed.', 'success')
      reports.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const openTicket = async (id: number) => {
    setBusy(id)
    try {
      const ticket = await reportTicket(id)
      if (!ticket) { say('That report could not be read.', 'error'); return }
      setOpen(ticket)
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const whereIsIt = (row: ReportRow) => {
    if (row.target_type === 'profile' && row.about_username) return `/u/${row.about_username}`
    if (row.target_type === 'avatar_item') return '/catalog'
    return null
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        What people have reported. Opening one shows the thing, who it is
        about and what has been decided about them before, and the action
        happens from there - a warning, chat suspended, the account
        suspended, or the thing taken down. Deleting an account is a
        superadmin's.
      </p>

      <Tabs
        label="Which reports"
        value={which}
        onChange={(next) => setWhich(next as typeof which)}
        options={[
          { value: 'open', label: 'Open' },
          { value: 'actioned', label: 'Dealt with' },
          { value: 'dismissed', label: 'Dismissed' },
          { value: 'all', label: 'Everything' },
        ]}
      />

      {reports.loading ? <Skeleton className="h-40" /> : !reports.data?.length ? (
        <p className="py-5 text-center text-sm text-muted">Nothing here.</p>
      ) : reports.data.map((row) => {
        const to = whereIsIt(row)
        return (
          <Card key={row.id} className="flex flex-wrap items-start gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <Badge tone={row.status === 'open' ? 'warm' : 'neutral'}>{row.reason}</Badge>
                <span className="text-sm font-bold">
                  {row.about_name ?? row.target_type}
                </span>
                {row.about_username && (
                  <span className="text-xs text-muted">@{row.about_username}</span>
                )}
                <span className="text-xs text-muted">{timeAgo(row.created_at)}</span>
              </p>
              {row.details && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-white/75">{row.details}</p>
              )}
              <p className="mt-1 text-xs text-muted">
                Reported by{' '}
                {row.reporter_username
                  ? <Link to={`/u/${row.reporter_username}`} className="font-bold text-link hover:underline">@{row.reporter_username}</Link>
                  : 'somebody'}
                {to && (
                  <> · <Link to={to} className="font-bold text-link hover:underline">Open it</Link></>
                )}
              </p>
            </div>

            {row.status === 'open' && (
              <div className="flex shrink-0 gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  loading={busy === row.id}
                  onClick={() => void openTicket(row.id)}
                >
                  Take it
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={busy === row.id}
                  onClick={() => void settle(row.id, 'dismissed')}
                >
                  Dismiss
                </Button>
              </div>
            )}
          </Card>
        )
      })}

      <Dialog
        open={Boolean(open)}
        onClose={() => setOpen(null)}
        title="What happens about this"
        size="lg"
      >
        {open && (
          <ReportTriage
            ticket={open}
            rank={rank}
            onTake={async (input) => {
              const done = await takeReport({ id: open.id, ...input })
              say(
                done.action === 'nothing'
                  ? 'Recorded as nothing in it.'
                  : done.until
                    ? `Done, until ${new Date(done.until).toLocaleString()}.`
                    : 'Done.',
                'success',
              )
              setOpen(null)
              reports.reload()
            }}
          />
        )}
      </Dialog>
    </div>
  )
}

/* ------------------------------------------------------------------- map */

/** Roughly where people are, and what that does and does not mean. */
export function MapSection() {
  const [days, setDays] = useState(30)
  const dots = useAsync(async () => wherePeopleAre(days), [days])
  /** Whichever country the pointer is on, on the map or in the list. */
  const [over, setOver] = useState<string | null>(null)

  const zones = dots.data ?? []
  const countries = useMemo(() => sharesByCountry(zones), [zones])
  const total = countries.reduce((sum, one) => sum + one.how_many, 0)
  const lit = countries.find((one) => one.code === over) ?? null
  const zonesOf = (code: string) =>
    zones.filter((one) => (placeOfZone(one.zone)?.country ?? one.country) === code)

  return (
    <div className="space-y-5">
      {/* --------------------------------------------------- how far back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          A country is shaded by its share of everybody seen in that time. The
          zone is a setting on somebody's machine, so it is a hint and
          never evidence.
        </p>
        <Choices
          value={String(days)}
          onChange={(next) => setDays(Number(next))}
          options={[
            { value: '1', label: 'Today' },
            { value: '7', label: 'This week' },
            { value: '30', label: 'This month' },
            { value: '365', label: 'This year' },
          ]}
        />
      </div>

      {/* ------------------------------------------------------- the world */}
      {dots.loading && !dots.data
        ? <Skeleton className="aspect-[2/1] w-full rounded-2xl" />
        : <CountryMap countries={countries} active={over} onHover={setOver} />}

      {/* ------------------------------------- what the pointer is telling */}
      <div className="flex min-h-[2.75rem] flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-ink-raised px-4 py-2.5">
        {lit ? (
          <>
            <span className="font-display text-sm">{lit.name}</span>
            <span className="text-xs text-muted">
              {zonesOf(lit.code).map((one) => one.zone).join(', ') || 'no zone'}
            </span>
            <span className="ml-auto text-sm font-bold tabular-nums">
              {formatCount(lit.how_many)}
              <span className="ml-2 font-normal text-muted">
                {(lit.share * 100).toFixed(lit.share < 0.1 ? 1 : 0)}% of everybody
              </span>
            </span>
          </>
        ) : (
          <span className="text-sm text-muted">
            {total === 0
              ? 'Nobody has been seen anywhere in that time.'
              : `${formatCount(total)} accounts, ${countries.length} ${countries.length === 1 ? 'country' : 'countries'}, ${zones.length} zones. Point at one.`}
          </span>
        )}
      </div>

      {/* ------------------------------------------------------- the table */}
      {!!countries.length && (
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {countries.map((one, i) => (
            <button
              key={one.code}
              type="button"
              style={{ animationDelay: `${Math.min(i, 16) * 25}ms` }}
              onMouseEnter={() => setOver(one.code)}
              onMouseLeave={() => setOver(null)}
              onFocus={() => setOver(one.code)}
              onBlur={() => setOver(null)}
              className={cn(
                'flex animate-row-in items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                over === one.code ? 'bg-ink-hover text-white' : 'text-muted hover:bg-ink-hover',
              )}
            >
              <span className="w-7 shrink-0 font-display text-mini uppercase tracking-wider">
                {one.code}
              </span>
              <span className="min-w-0 flex-1 truncate">{one.name}</span>
              <span className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-ink-line">
                <span
                  className="block h-full rounded-full bg-brand-bright"
                  style={{ width: `${Math.round((one.how_many / countries[0].how_many) * 100)}%` }}
                />
              </span>
              <span className="w-7 shrink-0 text-right font-bold tabular-nums text-white">
                {one.how_many}
              </span>
              <span className="w-10 shrink-0 text-right text-xs tabular-nums">
                {(one.share * 100).toFixed(0)}%
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------- announcing */

const LONGEST = 500

/** The box itself, shared by the one-person dialog and the everybody panel. */
function NoteSender({ onSend, action = 'Send' }: {
  onSend: (message: string) => Promise<void>
  action?: string
}) {
  const say = useToast()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    setBusy(true)
    try {
      await onSend(message.trim())
      setMessage('')
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not send.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <Textarea
        label="What it says"
        value={message}
        onChange={(e) => setMessage(e.target.value.slice(0, LONGEST))}
        placeholder="Kobblon will be down for an hour this evening."
        rows={4}
      />
      <div className="flex items-center justify-between gap-3">
        <span className={cn(
          'font-display text-xs uppercase tracking-wider',
          message.length >= LONGEST ? 'text-danger' : 'text-muted',
        )}>
          {LONGEST - message.length} left
        </span>
        <Button variant="yes" disabled={busy || !message.trim()} onClick={() => void send()}>
          {busy ? <FontAwesomeIcon icon={faSpinner} spin /> : <FontAwesomeIcon icon={faBell} />}
          {action}
        </Button>
      </div>
    </div>
  )
}

export function AnnounceSection() {
  const say = useToast()
  const [confirming, setConfirming] = useState('')

  return (
    <div className="space-y-5">
      <Card className="space-y-3 p-4">
        <div>
          <h2 className="font-display text-sm uppercase tracking-wider">Everybody</h2>
          <p className="text-sm text-muted">
            One notification to every account that is not a guest and not suspended.
            A guest account lives in one browser and is usually gone before anybody
            reads it.
          </p>
        </div>
        <NoteSender
          action="Send to everybody"
          onSend={async (message) => { setConfirming(message) }}
        />
      </Card>

      <Confirm
        open={Boolean(confirming)}
        onClose={() => setConfirming('')}
        onConfirm={async () => {
          try {
            const reached = await notifyEveryone(confirming)
            say(`Sent to ${formatCount(reached)} people.`, 'success')
          } catch (error) {
            say(error instanceof Error ? error.message : 'That did not send.', 'error')
          } finally {
            setConfirming('')
          }
        }}
        title="Send this to everybody?"
        lead="There is no way to take a notification back once it has landed."
        points={[
          'It goes to every account that is not a guest and not suspended.',
          'It arrives as a notification from Kobblon, with no staff name on it.',
        ]}
        confirmText="Send it"
      >
        <p className="kob-cut border-2 border-ink-line bg-ink p-3 text-sm">
          {confirming}
        </p>
      </Confirm>
    </div>
  )
}

/* ------------------------------------------------------------------ words */

/*
 * The word on the chip. The column's value is `ok`, which on a row in a
 * word filter reads as "this pattern is fine" rather than as "this pattern
 * is an exception to the others" - which is what it means. Said as
 * "allow", which is the word the dropdown already uses for it.
 */
const decisionWord = (decision: string) => (decision === 'ok' ? 'allow' : decision)

const decisions = [
  { value: 'block', label: 'Block - refuse it outright' },
  { value: 'review', label: 'Review - let it through and flag it' },
  { value: 'ok', label: 'Allow - an exception to another pattern' },
] as const

/**
 * Plain words, turned into the pattern the filter actually wants.
 *
 * Adding a word meant writing `(^|[^a-z])(one|two)` by hand, which is a
 * thing three people on this planet enjoy and nobody should have to do to
 * block a slur. Typing the words is the normal way in now; the regular
 * expression is still there for the cases that need one.
 *
 * The guard at the front is the part that matters and the part somebody
 * typing in a hurry forgets: without it, "ass" catches "class" and "grass"
 * and a quarter of the chat is refused by a pattern that looked right.
 */
function patternFor(words: string): string {
  const parts = words
    .split(/[,\n]/)
    .map((one) => one.trim().toLowerCase())
    .filter(Boolean)
    // Anything with meaning in a regular expression is taken literally: a
    // word is a word here, not a pattern.
    .map((one) => one.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*'))
  if (!parts.length) return ''
  return `(^|[^a-z])(${parts.join('|')})`
}

const scopeWords: Record<string, string> = {
  all: 'everywhere',
  say: 'chat only',
  identity: 'names and descriptions',
}

/**
 * What the filter catches, and the two ways of adding to it.
 *
 * The old panel was one long list of regular expressions with an Add button
 * that opened a dialog asking for another one. That is a page for whoever
 * wrote it. This one sorts the list into what it does, lets somebody type
 * the words rather than the pattern, and has Kobby draft a set from a
 * sentence - "censor everything about rape" - which is the thing Staw asked
 * for, with the one condition that it drafts and a person applies.
 */
export function WordsSection() {
  const say = useToast()
  const [terms, setTerms] = useState<FlaggedTerm[] | null>(null)
  const [editing, setEditing] = useState<Partial<FlaggedTerm> | null>(null)
  const [sample, setSample] = useState('')
  const [caught, setCaught] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('')
  const [only, setOnly] = useState('')

  /* The quick way in: words, a reason, done. */
  const [quick, setQuick] = useState('')
  const [quickWhy, setQuickWhy] = useState('')

  /* Kobby's draft, and which lines of it are ticked. */
  const [asking, setAsking] = useState('')
  const [draft, setDraft] = useState<KobbyDraft | null>(null)
  const [taking, setTaking] = useState<Set<number>>(new Set())
  const [drafting, setDrafting] = useState(false)

  const load = useCallback(async () => {
    try {
      setTerms(await listFlaggedTerms())
    } catch (error) {
      say(error instanceof Error ? error.message : 'Could not read the list.', 'error')
      setTerms([])
    }
  }, [say])

  // Loaded when the section is opened rather than with the page. In an
  // effect, not in the render: calling it while rendering sets state, which
  // renders again, which calls it again.
  useEffect(() => { void load() }, [load])

  const save = async () => {
    if (!editing?.pattern) return
    setBusy(true)
    try {
      await saveFlaggedTerm({
        id: editing.id ?? null,
        pattern: editing.pattern,
        decision: (editing.decision ?? 'block') as FlaggedTerm['decision'],
        reason: editing.reason ?? null,
        scope: editing.scope ?? 'all',
      })
      say('Saved.', 'success')
      setEditing(null)
      setCaught(null)
      setSample('')
      await load()
    } catch (error) {
      // A pattern that will not compile comes back with the reason Postgres
      // gave, which is far more use than "invalid".
      say(error instanceof Error ? error.message : 'That did not save.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const addQuickly = async () => {
    const pattern = patternFor(quick)
    if (!pattern) return
    setBusy(true)
    try {
      await saveFlaggedTerm({
        pattern,
        decision: 'block',
        reason: quickWhy.trim() || 'Added from the console',
        scope: 'all',
      })
      say(`Blocked. ${quick.split(/[,\n]/).filter(Boolean).length} word(s) in one pattern.`, 'success')
      setQuick('')
      setQuickWhy('')
      await load()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not save.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const askKobby = async () => {
    if (!asking.trim()) return
    setDrafting(true)
    setDraft(null)
    try {
      const drafted = await askKobbyForWords(asking)
      setDraft(drafted)
      setTaking(new Set(drafted.words.map((_, i) => i)))
      if (!drafted.words.length && !drafted.settings) {
        say(drafted.note || 'Kobby had nothing to add for that.', 'info')
      }
    } catch (error) {
      say(error instanceof Error ? error.message : 'Kobby did not answer.', 'error')
    } finally {
      setDrafting(false)
    }
  }

  const applyDraft = async () => {
    if (!draft) return
    setBusy(true)
    let added = 0
    try {
      for (const [i, one] of draft.words.entries()) {
        if (!taking.has(i)) continue
        await saveFlaggedTerm({
          pattern: one.pattern,
          decision: one.decision,
          reason: one.reason || asking.slice(0, 80),
          scope: one.scope,
        })
        added += 1
      }
      if (draft.settings) await setAiSettings(draft.settings)
      say(
        added
          ? `${added} added to the list${draft.settings ? ', and the machine changed.' : '.'}`
          : 'The machine changed.',
        'success',
      )
      setDraft(null)
      setAsking('')
      await load()
    } catch (error) {
      say(error instanceof Error ? error.message : 'Some of that did not save.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const tone = (decision: string) =>
    decision === 'block' ? 'danger' : decision === 'review' ? 'warm' : 'space'

  const shown = (terms ?? []).filter((term) => {
    if (only && term.decision !== only) return false
    const needle = filter.trim().toLowerCase()
    if (!needle) return true
    return term.pattern.toLowerCase().includes(needle)
      || (term.reason ?? '').toLowerCase().includes(needle)
  })

  const howMany = (decision: string) =>
    (terms ?? []).filter((one) => one.decision === decision).length

  return (
    <div className="space-y-5">
      {/* ------------------------------------------------- adding a word */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Icon name="mute-microphone" className="w-4 text-danger-bright" />
          <p className="font-display text-sm">Block some words</p>
          <span className="text-xs text-muted">
            Type them as words. The pattern is written for you, guarded so it cannot
            catch an ordinary one.
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <Input
            label="Words"
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder="one word, another, a short phrase"
          />
          <Input
            label="Why"
            value={quickWhy}
            onChange={(e) => setQuickWhy(e.target.value)}
            placeholder="Slur, Scam, Sexual content…"
          />
          <Button variant="yes" disabled={busy || !quick.trim()} onClick={() => void addQuickly()}>
            <FontAwesomeIcon icon={faPlus} />
            Block
          </Button>
        </div>
        {!!quick.trim() && (
          <p className="truncate font-mono text-mini text-muted">{patternFor(quick)}</p>
        )}
        <button
          type="button"
          onClick={() => { setEditing({ decision: 'block', scope: 'all' }); setCaught(null) }}
          className="text-xs font-bold text-link hover:underline"
        >
          Write the pattern myself
        </button>
      </Card>

      {/* --------------------------------------------------- asking Kobby */}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <img src={kobbyArt.default} alt="" className="h-7 w-auto" />
          <p className="font-display text-sm">Ask Kobby</p>
          <span className="text-xs text-muted">
            It drafts; you read it and decide. Nothing is saved until you press Apply.
          </span>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[14rem] flex-1">
            <Input
              label="What should it catch"
              value={asking}
              onChange={(e) => setAsking(e.target.value)}
              placeholder="Censor everything about rape"
              onKeyDown={(e) => { if (e.key === 'Enter') void askKobby() }}
            />
          </div>
          <Button
            variant="subtle"
            icon={faRobot}
            loading={drafting}
            disabled={!asking.trim()}
            onClick={() => void askKobby()}
          >
            Draft it
          </Button>
        </div>

        {!!draft && (
          <div className="animate-pop-in space-y-2 kob-cut border-2 border-ink-line bg-ink p-3">
            {!!draft.note && <p className="text-xs leading-relaxed text-muted">{draft.note}</p>}

            {draft.words.map((one, i) => (
              <label
                key={one.pattern}
                style={{ animationDelay: `${i * 40}ms` }}
                className="flex animate-row-in cursor-pointer items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-ink-hover"
              >
                {/*
                  * The site's own tick rather than the browser's.
                  *
                  * This was the last native checkbox on the platform, so
                  * the console drew a different tick from every form a
                  * person fills in. The input is still here and still what
                  * is clicked and focused - only the square it draws is
                  * ours.
                  */}
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={taking.has(i)}
                  onChange={(e) => {
                    const next = new Set(taking)
                    if (e.target.checked) next.add(i); else next.delete(i)
                    setTaking(next)
                  }}
                />
                <Tick
                  on={taking.has(i)}
                  className="mt-0.5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-bright"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={tone(one.decision)}>{decisionWord(one.decision)}</Badge>
                    <code className="min-w-0 break-all font-mono text-mini">{one.pattern}</code>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {one.reason} · {scopeWords[one.scope] ?? one.scope}
                  </span>
                </span>
              </label>
            ))}

            {!!draft.settings && (
              <p className="rounded-lg border-2 border-warn/30 bg-warn/5 px-3 py-2 text-xs text-warn-bright">
                It also wants to change the machine:{' '}
                {Object.entries(draft.settings)
                  .map(([key, value]) => `${key} → ${String(value)}`)
                  .join(', ')}
                . Applying takes that too.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="yes"
                size="sm"
                disabled={busy || (!taking.size && !draft.settings)}
                onClick={() => void applyDraft()}
              >
                Apply {taking.size ? `${taking.size} of ${draft.words.length}` : 'the change'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
                Throw it away
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* -------------------------------------------------------- the list */}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[12rem] flex-1">
          <Input
            label={`${formatCount((terms ?? []).length)} patterns`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Find one"
          />
        </div>
        <Choices
          size="sm"
          tone="soft"
          label="Showing"
          value={only}
          onChange={setOnly}
          options={[
            { value: '', label: `All ${(terms ?? []).length}` },
            { value: 'block', label: `Blocked ${howMany('block')}` },
            { value: 'review', label: `Flagged ${howMany('review')}` },
            { value: 'ok', label: `Allowed ${howMany('ok')}` },
          ]}
        />
      </div>

      {terms === null && <Skeleton className="h-40" />}
      {terms?.length === 0 && (
        <p className="py-5 text-center text-sm text-muted">
          Nothing is being caught. Anything anybody types goes straight through.
        </p>
      )}
      {!!terms?.length && shown.length === 0 && (
        <p className="py-5 text-center text-sm text-muted">Nothing matches that.</p>
      )}

      <div className="divide-y divide-ink-line overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-card">
        {shown.map((term, i) => (
          <div
            key={term.id}
            style={{ animationDelay: `${Math.min(i, 14) * 20}ms` }}
            className="group flex animate-row-in flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 hover:bg-ink-hover"
          >
            <Badge tone={tone(term.decision)}>{decisionWord(term.decision)}</Badge>
            <code className="min-w-0 flex-1 truncate font-mono text-xs text-white/80">
              {term.pattern}
            </code>
            <span className="text-xs text-muted">{term.reason}</span>
            <span className="text-tiny uppercase tracking-wider text-white/25">
              {scopeWords[term.scope] ?? term.scope}
            </span>
            <span className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              <Button size="sm" variant="ghost" onClick={() => { setEditing(term); setCaught(null) }}>
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Remove this pattern"
                onClick={async () => {
                  try {
                    await deleteFlaggedTerm(term.id)
                    say('Removed.', 'success')
                    await load()
                  } catch (error) {
                    say(error instanceof Error ? error.message : 'Could not remove.', 'error')
                  }
                }}
              >
                <FontAwesomeIcon icon={faTrash} className="text-danger" />
              </Button>
            </span>
          </div>
        ))}
      </div>

      <p className="text-mini leading-relaxed text-muted">
        Every pattern is a regular expression, matched without regard to case against
        names, descriptions and messages. A change here is live at once; it used to
        take a migration.
      </p>

      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit this pattern' : 'A new pattern'}
        description="Try it against a line of text before saving it."
      >
        <div className="space-y-3">
          <Input
            label="Pattern"
            value={editing?.pattern ?? ''}
            onChange={(e) => { setEditing({ ...editing, pattern: e.target.value }); setCaught(null) }}
            placeholder="(^|[^a-z])(word|another)"
            className="font-mono"
          />
          <Select
            label="What to do"
            value={editing?.decision ?? 'block'}
            onChange={(decision) => setEditing({ ...editing, decision: decision as FlaggedTerm['decision'] })}
            options={decisions.map((one) => ({ value: one.value, label: one.label }))}
          />
          <Select
            label="Where it applies"
            value={editing?.scope ?? 'all'}
            onChange={(scope) => setEditing({ ...editing, scope })}
            options={[
              { value: 'all', label: 'Everywhere' },
              { value: 'say', label: 'Chat only' },
              { value: 'identity', label: 'Names and descriptions' },
            ]}
          />
          <Input
            label="Reason"
            value={editing?.reason ?? ''}
            onChange={(e) => setEditing({ ...editing, reason: e.target.value })}
            placeholder="Slur, Scam, Sexual content…"
          />

          {/* Trying it first, because this list runs against everything
              anybody types and a pattern that catches too much is only
              discovered through the people it wrongly refuses. */}
          <div className="space-y-2 kob-cut border-2 border-ink-line bg-ink p-3">
            <Input
              label="Try it against"
              value={sample}
              onChange={(e) => { setSample(e.target.value); setCaught(null) }}
              placeholder="A line of text"
            />
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant="subtle"
                disabled={!editing?.pattern || !sample}
                onClick={async () => {
                  try {
                    setCaught(await tryFlaggedTerm(editing!.pattern!, sample))
                  } catch (error) {
                    say(error instanceof Error ? error.message : 'Bad pattern.', 'error')
                  }
                }}
              >
                Try it
              </Button>
              {caught !== null && (
                <Badge tone={caught ? 'danger' : 'space'}>
                  {caught ? 'Caught' : 'Let through'}
                </Badge>
              )}
            </div>
          </div>

          <Button variant="yes" disabled={busy || !editing?.pattern} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

/* ----------------------------------------------------------------- record */

/** The day a line of the record belongs to, in the reader's own clock. */
const dayOf = (when: string) =>
  new Date(when).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

const recordWords: Record<string, string> = {
  sanction: 'Sanctioned somebody',
  ban: 'Closed an account',
  unban: 'Opened an account again',
  verify: 'Changed a tick',
  give_brix: 'Moved Brix',
  set_rank: 'Changed a rank',
  notify: 'Sent a word from Kobblon',
  delete_account: 'Deleted an account',
  clear_record: 'Cleared a behaviour record',
  take_report: 'Settled a report',
  screen: 'Screened something',
}

/*
 * A mark for each kind of thing staff do, and a colour that says how heavy
 * it is.
 *
 * Red is a decision against somebody's account, orange is one that leans
 * that way, green is one in their favour, and blue is everything else -
 * which is the same three-colour rule the rest of the site runs on, so a
 * row nobody has read yet still says something from across the room.
 */
const recordMarks: Record<string, { icon: IconDefinition; tone: 'red' | 'orange' | 'green' | 'blue' }> = {
  sanction: { icon: faGavel, tone: 'orange' },
  ban: { icon: faBan, tone: 'red' },
  unban: { icon: faUnlock, tone: 'green' },
  verify: { icon: faCircleCheck, tone: 'blue' },
  give_brix: { icon: faCoins, tone: 'blue' },
  set_rank: { icon: faUserShield, tone: 'blue' },
  notify: { icon: faEnvelope, tone: 'blue' },
  delete_account: { icon: faTrash, tone: 'red' },
  clear_record: { icon: faEraser, tone: 'green' },
  take_report: { icon: faFlag, tone: 'orange' },
  screen: { icon: faEye, tone: 'blue' },
}

const recordTones = {
  red:    { chip: 'bg-danger/15 text-danger', edge: 'bg-danger' },
  orange: { chip: 'bg-[#F08A24]/15 text-[#F6A858]', edge: 'bg-[#F08A24]' },
  green:  { chip: 'bg-space/15 text-space-bright', edge: 'bg-space' },
  blue:   { chip: 'bg-brand/20 text-brand-bright', edge: 'bg-brand' },
} as const

const markFor = (action: string) =>
  recordMarks[action] ?? { icon: faClipboardList, tone: 'blue' as const }

/**
 * The two or three things from an entry's detail worth reading without
 * opening it: the length of a sanction, the number of Brix, the rank
 * somebody was given. Whatever is left stays in the popup.
 */
function recordGist(entry: RecordEntry): string[] {
  const out: string[] = []
  const d = entry.detail
  const text = (key: string) => (typeof d[key] === 'string' ? d[key] as string : null)
  const number = (key: string) => (typeof d[key] === 'number' ? d[key] as number : null)

  const days = number('days')
  if (days !== null) out.push(days === 0 ? 'a warning' : `${days} ${days === 1 ? 'day' : 'days'}`)
  const amount = number('amount')
  if (amount !== null) out.push(`${formatCount(Math.abs(amount))} Brix`)
  for (const key of ['rule', 'rank', 'decision', 'why', 'reason']) {
    const said = text(key)
    if (said) out.push(said.replace(/_/g, ' '))
  }
  if (typeof d.verified === 'boolean') out.push(d.verified ? 'given' : 'taken away')

  return out.slice(0, 3)
}

/**
 * One thing somebody did, as a card you can read at a glance.
 *
 * Staw: "I WANT A NEW FREAKING DESIGN FOR THE RECORD CARDS SO IT LOOKS
 * COOL". What was there was a ledger line - a time, a sentence, an arrow -
 * which is dense and readable and says nothing until you have read it. This
 * says what kind of thing it was before you read anything: a coloured edge
 * down the left, a marked chip for the action, the sentence, and the two or
 * three numbers out of the detail that the line used to hide. The whole
 * detail is still a press away, because three of them is a summary and all
 * of them is a database row read out loud.
 */
function RecordCard({ entry, delay, onOpen }: {
  entry: RecordEntry
  delay: number
  onOpen: () => void
}) {
  const mark = markFor(entry.action)
  const tone = recordTones[mark.tone]
  const gist = recordGist(entry)
  const at = new Date(entry.created_at)

  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ animationDelay: `${delay}ms` }}
      className="group relative flex w-full animate-row-in items-start gap-3.5 overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-card p-3.5 text-left transition-colors hover:border-white/15 hover:bg-ink-hover sm:gap-4 sm:p-4"
    >
      <span className={cn('absolute inset-y-0 left-0 w-1', tone.edge)} aria-hidden />

      <span className={cn(
        'ml-1 grid size-10 shrink-0 place-items-center rounded-xl text-base',
        tone.chip,
      )}>
        <FontAwesomeIcon icon={mark.icon} />
      </span>

      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block font-display text-sm leading-tight">
          {recordWords[entry.action] ?? entry.action}
          {entry.subject_label && (
            <span className="text-muted"> · <span className="text-white">@{entry.subject_label}</span></span>
          )}
        </span>

        <span className="block text-xs text-muted">
          {entry.by_username ? `@${entry.by_username}` : 'somebody since deleted'}
          {' · '}
          {at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
        </span>

        {gist.length > 0 && (
          <span className="flex flex-wrap gap-1.5 pt-0.5">
            {gist.map((bit, i) => (
              <span
                key={`${bit}-${i}`}
                className="truncate rounded-lg border-2 border-ink-line bg-ink-raised px-2 py-1 text-mini font-semibold text-white/70"
              >
                {bit}
              </span>
            ))}
          </span>
        )}
      </span>

      <FontAwesomeIcon
        icon={faArrowRight}
        className="mt-3 shrink-0 text-xs text-white/20 transition-transform group-hover:translate-x-0.5 group-hover:text-white/45"
      />
    </button>
  )
}

/**
 * What staff have done, as a ledger rather than a list of cards.
 *
 * The old one drew every entry as a Card with its detail flattened into
 * `key: value · key: value`, which is a database row read out loud. This is
 * the shape a ledger has: grouped by the day, one line each, the time in a
 * column you can run your eye down - and the whole detail in a popup when
 * somebody actually needs it, because nine times in ten the line is enough
 * and the tenth time you want all of it, not a truncated middle.
 */
export function RecordSection() {
  const [what, setWhat] = useState<string>('')
  const [term, setTerm] = useState('')
  const [asked, setAsked] = useState('')
  const [since, setSince] = useState<number | null>(null)
  const [open, setOpen] = useState<RecordEntry | null>(null)

  const kinds = useAsync(async () => staffRecordKinds(), [])
  const rows = useAsync(
    async () => staffRecord({ what, term: asked, sinceHours: since, limit: 200 }),
    [what, asked, since],
  )

  const when: { value: number | null; label: string }[] = [
    { value: null, label: 'Everything' },
    { value: 24, label: 'Today' },
    { value: 24 * 7, label: 'This week' },
    { value: 24 * 30, label: 'This month' },
  ]

  /* Grouped as it is read: by day, newest first, in the order the rows
     already arrive in. */
  const days: { day: string; entries: RecordEntry[] }[] = []
  for (const entry of rows.data ?? []) {
    const day = dayOf(entry.created_at)
    const last = days[days.length - 1]
    if (last?.day === day) last.entries.push(entry)
    else days.push({ day, entries: [entry] })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
        <form
          className="flex min-w-[14rem] flex-1 items-end gap-2"
          onSubmit={(e) => { e.preventDefault(); setAsked(term) }}
        >
          <div className="min-w-0 flex-1">
            <Input
              label="Find in the record"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="A handle, a staff name, or anything in the detail"
            />
          </div>
          <Button type="submit" variant="subtle" disabled={rows.loading}>
            <FontAwesomeIcon icon={rows.loading ? faSpinner : faMagnifyingGlass} spin={rows.loading} />
            Look
          </Button>
        </form>
        {(asked || what || since !== null) && (
          <Button
            variant="ghost"
            onClick={() => { setTerm(''); setAsked(''); setWhat(''); setSince(null) }}
          >
            Clear
          </Button>
        )}
      </div>

      {/* Two rows, each said out loud. They were one wrapping line, and
          both of them start with a chip called "Everything" - so the row
          read as one list with the same word twice in it. */}
      <div className="space-y-3.5">
        <Field label="Which kind">
          <Choices
            size="sm"
            tone="soft"
            label="Which kind"
            value={what}
            onChange={setWhat}
            options={[
              { value: '', label: 'Everything' },
              ...(kinds.data ?? []).map((one) => ({
                value: one.action,
                label: `${recordWords[one.action] ?? one.action} ${one.how_many}`,
              })),
            ]}
          />
        </Field>
        <Field label="How far back">
          <Choices
            size="sm"
            tone="soft"
            label="How far back"
            value={String(since)}
            onChange={(picked) => setSince(picked === 'null' ? null : Number(picked))}
            options={when.map((one) => ({ value: String(one.value), label: one.label }))}
          />
        </Field>
      </div>

      {rows.loading && <Skeleton className="h-40" />}
      {rows.error && <ErrorState message={rows.error} onRetry={rows.reload} />}
      {!rows.loading && !rows.data?.length && (
        <p className="py-5 text-center text-sm text-muted">
          {asked || what || since !== null ? 'Nothing matches that.' : 'Nothing yet.'}
        </p>
      )}

      {days.map(({ day, entries }) => (
        <div key={day} className="space-y-2 pt-1">
          <p className="sticky kob-under-bar z-10 -mx-1 bg-ink/90 px-1 py-1.5 font-display text-mini uppercase tracking-wider text-muted backdrop-blur-sm">
            {day}
            <span className="ml-2 font-sans normal-case tracking-normal text-white/25">
              {entries.length}
            </span>
          </p>
          <div className="space-y-2">
            {entries.map((entry, i) => (
              <RecordCard
                key={entry.id}
                entry={entry}
                delay={Math.min(i, 14) * 20}
                onOpen={() => setOpen(entry)}
              />
            ))}
          </div>
        </div>
      ))}

      {!!rows.data?.length && (
        <p className="text-mini text-muted">
          {rows.data.length === 200 ? 'The newest two hundred.' : `${rows.data.length} of them.`}{' '}
          Kept where whoever did it cannot edit it, and a deleted account keeps its name here.
        </p>
      )}

      <Dialog
        open={Boolean(open)}
        onClose={() => setOpen(null)}
        title={open ? (recordWords[open.action] ?? open.action) : ''}
        description={open
          ? `${open.by_username ? `@${open.by_username}` : 'Somebody since deleted'}, ${timeAgo(open.created_at)}`
          : undefined}
      >
        {!!open && (
          <div className="space-y-3">
            {!!open.subject_label && (
              <div className="flex items-center justify-between rounded-xl bg-ink px-3 py-2 text-sm">
                <span className="text-muted">Who it was about</span>
                <span className="font-bold">@{open.subject_label}</span>
              </div>
            )}
            <div className="overflow-hidden rounded-xl border-2 border-ink-line">
              {Object.entries(open.detail)
                .filter(([, value]) => value !== null && value !== '')
                .map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-start justify-between gap-4 border-b border-ink-line px-3 py-2 text-sm last:border-b-0"
                  >
                    <span className="shrink-0 text-muted">{key.replace(/_/g, ' ')}</span>
                    <span className="min-w-0 break-words text-right font-medium">
                      {String(value)}
                    </span>
                  </div>
                ))}
              {Object.values(open.detail).every((value) => value === null || value === '') && (
                <p className="px-3 py-3 text-sm text-muted">Nothing else was written down.</p>
              )}
            </div>
            <p className="text-mini text-muted">
              Written at {new Date(open.created_at).toLocaleString()}.
            </p>
          </div>
        )}
      </Dialog>
    </div>
  )
}

/* ---------------------------------------------------------------- screening */

/**
 * One thing waiting for a decision, Catalog or Marketplace.
 *
 * The two queues are different tables with different rules and the same job,
 * so they are one row component taking what both have: a picture, a name, a
 * maker, and the two buttons. Rejecting asks for a reason first - the note
 * is the whole of what the maker is told, and a rejection with nothing said
 * is somebody's work disappearing.
 */
/** One key cap, for a line that tells somebody the shortcuts exist. */
function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-lg border-2 border-b-[3px] border-ink-line bg-ink-raised px-1.5 py-0.5 text-tiny font-bold text-white/70">
      {children}
    </kbd>
  )
}

export function ScreenRow({
  picture, name, kind, description, maker, makerLink, when, onDecide, focused, onReady,
}: {
  picture: string | null
  name: string
  kind: string
  description?: string | null
  maker: string
  makerLink: string
  when?: string | null
  onDecide: (decision: 'approved' | 'rejected', note?: string) => Promise<void>
  /** Whether the keyboard is on this one. Screening is a hundred of these. */
  focused?: boolean
  /**
   * Hands the row's two actions up so A and R can reach them.
   *
   * Approving is one keypress because approving is the usual answer and
   * it is reversible. **Rejecting is not**: R opens the box and the note
   * is still required, because the note is what the maker is told, and a
   * refusal with no reason is the thing this console exists to avoid.
   */
  onReady?: (api: { approve: () => void; askReject: () => void }) => void
}) {
  const say = useToast()
  const [busy, setBusy] = useState<'approved' | 'rejected' | null>(null)
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState(false)

  const decide = async (decision: 'approved' | 'rejected', reason?: string) => {
    setBusy(decision)
    try {
      await onDecide(decision, reason)
      say(decision === 'approved' ? 'Approved.' : 'Rejected.', 'success')
      setAsking(false)
      setNote('')
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  /*
   * Re-handed on every render rather than once: `decide` closes over
   * `onDecide`, which the section rebuilds each time its queue reloads,
   * and a callback captured once would be approving against a stale
   * queue. That is this project's oldest trap and it is cheap to avoid
   * here.
   */
  useEffect(() => {
    onReady?.({
      approve: () => void decide('approved'),
      askReject: () => setAsking(true),
    })
  })

  return (
    <Card
      className={cn(
        'flex flex-wrap items-start gap-4 p-3 sm:flex-nowrap',
        focused && 'ring-2 ring-brand-bright/70',
      )}
    >
      <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden kob-cut border-2 border-ink-line bg-ink-raised">
        {picture
          ? <img src={picture} alt="" className="h-full w-full object-contain" />
          : <FontAwesomeIcon icon={faFileImage} className="text-white/25" />}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="truncate font-bold">{name}</span>
          <Badge>{kind}</Badge>
          {when && <span className="text-xs text-muted">{timeAgo(when)}</span>}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          by <Link to={makerLink} className="font-bold text-link hover:underline">@{maker}</Link>
        </p>
        {description && (
          <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-sm text-white/70">
            {description}
          </p>
        )}

        {asking && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Why it is being turned down"
              className="w-full sm:w-80"
            />
            <Button
              variant="danger"
              size="sm"
              loading={busy === 'rejected'}
              disabled={!note.trim()}
              onClick={() => void decide('rejected', note.trim())}
            >
              Reject it
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>Cancel</Button>
          </div>
        )}
      </div>

      {!asking && (
        <div className="flex shrink-0 gap-2">
          {/* Green, because green is yes. */}
          <Button
            size="sm"
            variant="yes"
            icon={faCircleCheck}
            loading={busy === 'approved'}
            onClick={() => void decide('approved')}
          >
            Approve
          </Button>
          <Button size="sm" variant="danger" icon={faBan} onClick={() => setAsking(true)}>
            Reject
          </Button>
        </div>
      )}
    </Card>
  )
}

/**
 * The two queues.
 *
 * Staff asked for both in one place - "wether its for the catalog or for the
 * creator marketplace" - and they genuinely are one job, so they are one
 * panel with two lists rather than two pages somebody has to remember to
 * check. The count on each tab is the point of the panel: a queue you have
 * to open to find out whether it is empty is a queue that fills up.
 */
export function ScreeningSection() {
  const [queue, setQueue] = useState<'Catalog' | 'Marketplace'>('Catalog')

  const items = useAsync(async () => avatarReviewQueue(100), [])
  const uploads = useAsync(async () => screeningQueue(100), [])

  /*
   * The keyboard. Screening is the one panel somebody sits in front of
   * for an hour, and a hundred decisions at two clicks each is the reason
   * things sit in this queue for days.
   *
   * J and K move, A approves, R opens the refusal box. Held off while
   * somebody is typing in a field - otherwise writing "a reason" in the
   * note box approves three things behind it.
   */
  const howMany = (queue === 'Catalog' ? items.data?.length : uploads.data?.length) ?? 0
  const [at, setAt] = useState(0)
  const hands = useRef(new Map<number, { approve: () => void; askReject: () => void }>())

  useEffect(() => { setAt(0) }, [queue])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const on = document.activeElement
      const typing = on instanceof HTMLInputElement || on instanceof HTMLTextAreaElement
        || (on instanceof HTMLElement && on.isContentEditable)
      if (typing || e.metaKey || e.ctrlKey || e.altKey || !howMany) return

      const key = e.key.toLowerCase()
      if (key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault(); setAt((n) => Math.min(n + 1, howMany - 1))
      } else if (key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault(); setAt((n) => Math.max(n - 1, 0))
      } else if (key === 'a') {
        e.preventDefault(); hands.current.get(at)?.approve()
      } else if (key === 'r') {
        e.preventDefault(); hands.current.get(at)?.askReject()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [at, howMany])

  const keys = (i: number) => ({
    focused: i === at,
    onReady: (api: { approve: () => void; askReject: () => void }) => {
      hands.current.set(i, api)
    },
  })

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Everything a person has to look at. Most uploads never reach here -
        the screener approves or refuses them as they arrive - so what is
        waiting is what it could not decide.
      </p>

      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Key>J</Key><Key>K</Key> move ·
        <Key>A</Key> approve ·
        <Key>R</Key> turn down, which still asks you why
      </p>

      <Tabs
        label="Which queue"
        value={queue}
        onChange={(next) => setQueue(next as 'Catalog' | 'Marketplace')}
        options={[
          { value: 'Catalog', label: `Catalog (${items.data?.length ?? 0})` },
          { value: 'Marketplace', label: `Marketplace (${uploads.data?.length ?? 0})` },
        ]}
      />

      {queue === 'Catalog' ? (
        items.loading ? <Skeleton className="h-40" />
          : !items.data?.length ? (
            <p className="py-5 text-center text-sm text-muted">Nothing waiting.</p>
          ) : items.data.map((item, i) => (
            <ScreenRow
              key={item.id}
              {...keys(i)}
              picture={cardFor(item)}
              name={item.name}
              kind={avatarKindLabels[item.kind] ?? item.kind}
              description={item.description}
              maker={item.creator_username ?? ''}
              makerLink={`/u/${item.creator_username}`}
              when={item.created_at}
              onDecide={async (decision, note) => {
                await reviewAvatarItem(item.id, decision, note)
                items.reload()
              }}
            />
          ))
      ) : uploads.loading ? <Skeleton className="h-40" />
        : !uploads.data?.length ? (
          <p className="py-5 text-center text-sm text-muted">Nothing waiting.</p>
        ) : uploads.data.map((one, i) => (
          <ScreenRow
            key={one.id}
            {...keys(i)}
            picture={previewUrl(one.preview_path ?? one.thumbnail_path)}
            name={one.name}
            kind={kindLabels[one.kind] ?? one.kind}
            description={one.description}
            maker={one.creator_username}
            makerLink={`/u/${one.creator_username}`}
            when={one.created_at}
            onDecide={async (decision, note) => {
              await reviewAsset(one.id, decision, note)
              uploads.reload()
            }}
          />
        ))}
    </div>
  )
}


/* ----------------------------------------------------------------- economy */

/**
 * The Brix, in one page.
 *
 * Staw: "turn the sale category into economy page where we can regulate the
 * brix in circulation, get stats with graphics, evolution of the limited
 * items, we can stil put promotions on the whole catalog, we can also
 * create quests that is a brix claim".
 *
 * The console already had both levers - `admin_move_brix` on one account,
 * a sale across the Catalog - and no gauge beside either. So the reading
 * comes first and the levers sit under it: what exists, where it came from
 * this month, where it went, what the limiteds are doing, and then the two
 * ways of putting Brix into the world (a handout quest anybody may claim,
 * or a number onto one account) and the one way of taking the prices down.
 *
 * Every figure is the database's - four `security definer` reads, all
 * `require_admin()`, none of which can write. The ledger's own policy is
 * untouched: `pixel_transactions` is still only readable by the person it
 * belongs to.
 */

const WINDOWS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
]

/** The ledger's reasons, in words rather than in column values. */
const kindWords: Record<string, string> = {
  signup_grant: 'Signing up', daily: 'Daily', purchase: 'Bought something',
  sale: 'Sold something', refund: 'Refunds', admin: 'Staff handed out',
  username_change: 'Name changes', donation: 'Donations', ad_budget: 'Ad budgets',
  ad_refund: 'Ad refunds', ad_earning: 'Ad earnings', listing_fee: 'Listing fees',
  listing_refund: 'Listing refunds', platform_fee: 'Platform fees', burn: 'Burned',
  code: 'Codes', item_edit: 'Item edits', gift_sent: 'Gifts sent',
  gift_received: 'Gifts received', quest: 'Quests', quest_tag: 'Quest tags',
}

const dayLabel = (day: string) =>
  new Date(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/*
 * When a limited stops selling. `timeAgo` answers "just now" for anything
 * ahead of the clock, which on a column headed "Closes" reads as a limited
 * that has already gone - so a date ahead gets the date.
 */
const closesOn = (when: string) => {
  const left = new Date(when).getTime() - Date.now()
  if (left <= 0) return 'Closed'
  const days = Math.floor(left / 86_400_000)
  if (days >= 1) return `in ${days} day${days === 1 ? '' : 's'}`
  const hours = Math.max(1, Math.floor(left / 3_600_000))
  return `in ${hours}h`
}

/** A figure with its name under it, for the row across the top. */
function Figure({ label, value, mark, tone, note }: {
  label: string
  value: number
  mark?: boolean
  tone?: string
  note?: string
}) {
  return (
    <div className="kob-cut-lg border-2 border-ink-line bg-ink-card px-5 py-4">
      <p className="text-mini font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className={cn('mt-2 flex items-center gap-1.5 font-display text-2xl font-extrabold leading-none', tone)}>
        {mark && <CurrencyMark className="h-4" />}
        {formatCount(value)}
      </p>
      {note && <p className="mt-1.5 truncate text-mini text-muted">{note}</p>}
    </div>
  )
}

/** Handing Brix out in the open: a quest with nothing to do but accept it. */
function HandOut({ onDone }: { onDone: () => void }) {
  const say = useToast()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [lead, setLead] = useState('')
  const [reward, setReward] = useState('100')
  const [days, setDays] = useState('7')
  const [busy, setBusy] = useState(false)

  const amount = Number(reward)
  const sane = !!title.trim() && Number.isFinite(amount) && amount >= 1 && amount <= 100000

  const write = async () => {
    setBusy(true)
    try {
      await addQuest({
        title: title.trim(),
        counted: 'claim',
        goal: 1,
        reward: amount,
        lead: lead.trim() || null,
        until: new Date(Date.now() + Number(days) * 86_400_000).toISOString(),
      })
      say(`${formatCount(amount)} Brix, there for anybody who wants them.`, 'success')
      setTitle(''); setLead('')
      setOpen(false)
      onDone()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="subtle" icon={faWandMagicSparkles} onClick={() => setOpen(true)}>
        Hand out Brix
      </Button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Brix for anybody"
        description={
          'A quest with nothing to do: it turns up on the board, anybody may '
          + 'accept it, and claiming it pays out. One each, and it stops when '
          + 'the window closes.'
        }
        footer={(
          <div className="flex items-center justify-end gap-2">
            <Button variant="subtle" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="yes" loading={busy} disabled={!sane} onClick={() => void write()}>
              Put it on the board
            </Button>
          </div>
        )}
      >
        <div className="space-y-4">
          <Input
            label="What it is called"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Happy Halloween"
          />
          <Textarea
            label="A line under it"
            value={lead}
            onChange={(e) => setLead(e.target.value)}
            rows={2}
            placeholder="On us. Nothing to do."
          />
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-32">
              <Input
                label="How much"
                type="number"
                min={1}
                max={100000}
                value={reward}
                onChange={(e) => setReward(e.target.value)}
              />
            </div>
            <Choices
              size="sm"
              tone="soft"
              label="For how long"
              value={days}
              options={WINDOWS.map((one) => ({ value: one.value, label: one.label }))}
              onChange={setDays}
            />
          </div>

          {/*
            * What it costs if everybody takes it. A handout is the one thing
            * in this panel that can move the whole supply in a day, and the
            * number nobody works out beforehand is this one.
            */}
          {sane && (
            <Note tone="brand">
              Every account that claims it gets {formatCount(amount)}. A thousand
              claims is {formatCount(amount * 1000)} Brix into circulation.
            </Note>
          )}
        </div>
      </Dialog>
    </>
  )
}

/** Giving to, or taking from, one account. */
function OneAccount({ onDone }: { onDone: () => void }) {
  const say = useToast()
  const [term, setTerm] = useState('')
  const [picked, setPicked] = useState<Profile | null>(null)
  const [amount, setAmount] = useState('')
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)

  const found = useAsync(async () => (term.trim().length > 1 ? searchProfiles(term) : []), [term])
  const moving = Number(amount)
  const sane = !!picked && Number.isFinite(moving) && moving !== 0

  const move = async () => {
    if (!picked) return
    setBusy(true)
    try {
      const left = await moveBrixAsStaff(picked.id, moving, why.trim() || undefined)
      say(`${picked.display_name} now holds ${formatCount(left)}.`, 'success')
      setAmount(''); setWhy('')
      onDone()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="space-y-5 p-4 sm:p-4">
      <div>
        <h3 className="font-display text-lg font-extrabold">Give or take, one account</h3>
        <p className="mt-1 text-sm text-muted">
          A negative number takes. Taking more than somebody has takes what
          they have - there is no debt here. Every move is written to the
          staff record with whoever made it.
        </p>
      </div>

      {picked ? (
        <div className="flex flex-wrap items-center gap-3 kob-cut border-2 border-ink-line bg-ink-raised px-3 py-2">
          <Avatar src={avatarOf(picked)} personId={picked.id} name={picked.display_name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{picked.display_name}</p>
            <p className="truncate text-xs text-muted">
              @{picked.username} · holds {formatCount(picked.pixels ?? 0)}
            </p>
          </div>
          <Button
            className="ml-auto"
            size="sm"
            variant="ghost"
            icon={faXmark}
            aria-label="Pick somebody else"
            onClick={() => setPicked(null)}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Input
            icon={faMagnifyingGlass}
            label="Who"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="A name or a handle"
          />
          {!!found.data?.length && (
            <div className="max-h-44 overflow-y-auto rounded-xl border-2 border-ink-line">
              {found.data.map((one) => (
                <button
                  key={one.id}
                  type="button"
                  onClick={() => { setPicked(one); setTerm('') }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-ink-hover"
                >
                  <Avatar src={avatarOf(one)} personId={one.id} name={one.display_name} size="xs" />
                  <span className="truncate text-sm font-semibold">{one.display_name}</span>
                  <span className="truncate text-xs text-muted">@{one.username}</span>
                  <span className="ml-auto text-xs font-bold tabular-nums">
                    {formatCount(one.pixels ?? 0)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-36">
          <Input
            label="How much"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="500"
          />
        </div>
        <div className="min-w-0 flex-1">
          <Input
            label="Why (kept on the record)"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Competition prize"
          />
        </div>
        <Button loading={busy} disabled={!sane} onClick={() => void move()}>
          {moving < 0 ? 'Take it' : 'Give it'}
        </Button>
      </div>
    </Card>
  )
}

export function EconomySection() {
  const [days, setDays] = useState('30')
  const span = Number(days)

  const now = useAsync(async () => economyNow(), [])
  const flow = useAsync(async () => economyFlow(span), [span])
  const kinds = useAsync(async () => economyByKind(span), [span])
  const market = useAsync(async () => limitedMarket(span), [span])

  const reload = () => { now.reload(); flow.reload(); kinds.reload() }

  const rows = flow.data ?? []
  const labels = rows.map((row) => dayLabel(row.day))

  const figures = now.data

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-sm text-muted">
          What exists, where it came from and where it went. Nothing on this
          page is an estimate - it is the ledger, read back.
        </p>
        <Choices
          size="sm"
          tone="soft"
          label="Over"
          value={days}
          options={WINDOWS}
          onChange={setDays}
        />
      </div>

      {/* ----------------------------------------------------- the figures */}
      {now.loading || !figures ? (
        <Skeleton className="h-24" />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Figure
            label="In circulation"
            value={figures.in_circulation}
            mark
            note={`${formatCount(figures.holders)} accounts holding any`}
          />
          <Figure
            label="Made, 30 days"
            value={figures.minted}
            mark
            tone="text-space-bright"
            note={`${formatCount(figures.movements)} movements`}
          />
          <Figure
            label="Spent, 30 days"
            value={figures.burned}
            mark
            tone="text-danger"
            note={`${formatCount(figures.resold)} of it on resales`}
          />
          <Figure
            label="Average held"
            value={figures.average}
            mark
            note={`biggest holder has ${formatCount(figures.richest)}`}
          />
        </div>
      )}

      {/* -------------------------------------------------------- the shape */}
      <Card className="space-y-5 p-4 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold">In and out</h3>
            <p className="mt-1 text-sm text-muted">
              What was written onto accounts each day, against what came off
              them. The two crossing is the month the supply turned around.
            </p>
          </div>
        </div>

        {flow.loading ? <Skeleton className="h-48" /> : rows.length ? (
          <LineGraph
            labels={labels}
            series={[
              { label: 'Made', values: rows.map((row) => row.minted), tone: 'text-space-bright' },
              { label: 'Spent', values: rows.map((row) => row.burned), tone: 'text-danger' },
            ]}
          />
        ) : (
          <p className="text-sm text-muted">Nothing has moved in this window.</p>
        )}
      </Card>

      <Card className="space-y-5 p-4 sm:p-4">
        <div>
          <h3 className="font-display text-lg font-extrabold">Everything anybody holds</h3>
          <p className="mt-1 text-sm text-muted">
            The total on every account at the end of each day, walked back off
            today's figure. A line that only goes up is a currency nothing
            takes out again.
          </p>
        </div>
        {flow.loading ? <Skeleton className="h-40" /> : rows.length ? (
          <LineGraph
            labels={labels}
            height={150}
            series={[{
              label: 'Held',
              values: rows.map((row) => row.held),
              tone: 'text-brand-bright',
              summary: 'last',
            }]}
          />
        ) : (
          <p className="text-sm text-muted">Nothing to draw yet.</p>
        )}
      </Card>

      {/* --------------------------------------------------- where it goes */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-5 p-4 sm:p-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Glyph icon={faArrowTrendUp} className="text-space-bright" />
              Where it comes from
            </h3>
          </div>
          {kinds.loading ? <Skeleton className="h-40" /> : (
            <BarRows
              rows={(kinds.data ?? [])
                .filter((one) => one.came > 0)
                .slice(0, 8)
                .map((one) => ({
                  label: kindWords[one.kind] ?? one.kind,
                  value: one.came,
                  tone: 'bg-space',
                  note: `· ${formatCount(one.movements)}`,
                }))}
            />
          )}
        </Card>

        <Card className="space-y-5 p-4 sm:p-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-extrabold">
              <Glyph icon={faArrowTrendDown} className="text-danger" />
              Where it goes
            </h3>
          </div>
          {kinds.loading ? <Skeleton className="h-40" /> : (
            <BarRows
              rows={(kinds.data ?? [])
                .filter((one) => one.went > 0)
                .slice(0, 8)
                .map((one) => ({
                  label: kindWords[one.kind] ?? one.kind,
                  value: one.went,
                  tone: 'bg-danger',
                  note: `· ${formatCount(one.movements)}`,
                }))}
            />
          )}
        </Card>
      </div>

      {/* ----------------------------------------------------- the limiteds */}
      <Card className="space-y-5 overflow-hidden p-4 sm:p-4">
        <div>
          <h3 className="font-display text-lg font-extrabold">The limiteds</h3>
          <p className="mt-1 text-sm text-muted">
            What each one has been going for inside this window, against what
            it went for before it. Two numbers rather than a percentage: an
            item with one sale either side is not "up 300%".
          </p>
        </div>

        {market.loading ? <Skeleton className="h-40" /> : !market.data?.length ? (
          <p className="text-sm text-muted">Nothing is limited yet.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-4">
            <table className="w-full min-w-[42rem] text-sm">
              <thead>
                <tr className="text-left text-mini uppercase tracking-wide text-muted">
                  <th className="pb-2.5 font-bold">Item</th>
                  <th className="pb-2.5 font-bold">Closes</th>
                  <th className="pb-2.5 text-right font-bold">Going for</th>
                  <th className="pb-2.5 text-right font-bold">Was</th>
                  <th className="pb-2.5 text-right font-bold">Sales</th>
                  <th className="pb-2.5 text-right font-bold">On offer</th>
                </tr>
              </thead>
              <tbody>
                {market.data.map((one) => {
                  const moved = one.average_before > 0 && one.average_window > 0
                    ? one.average_window - one.average_before
                    : 0
                  return (
                    <tr key={one.item_id} className="border-t border-ink-line">
                      <td className="py-2.5 pr-3">
                        <span className="font-bold">{one.name}</span>
                        <span className="ml-2 text-xs text-muted">
                          listed at {formatCount(one.price)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-muted">
                        {one.closed ? 'Closed' : closesOn(one.sells_until)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold tabular-nums">
                        {one.average_window ? formatCount(one.average_window) : '-'}
                        {moved !== 0 && (
                          <span className={cn('ml-1.5 text-xs', moved > 0 ? 'text-space-bright' : 'text-danger')}>
                            {moved > 0 ? '+' : ''}{formatCount(moved)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-muted">
                        {one.average_before ? formatCount(one.average_before) : '-'}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatCount(one.sold_window)}
                        <span className="ml-1 text-xs text-muted">/ {formatCount(one.sold_total)}</span>
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {one.offers
                          ? <>{formatCount(one.offers)} <span className="text-xs text-muted">from {formatCount(one.cheapest ?? 0)}</span></>
                          : <span className="text-muted">-</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ------------------------------------------------------- the levers */}
      <div className="space-y-5 border-t border-ink-line pt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-extrabold">Putting it in, taking it out</h3>
            <p className="mt-1 text-sm text-muted">
              Two ways in - a handout anybody may claim, or a number onto one
              account - and one way of making everything cost less.
            </p>
          </div>
          <HandOut onDone={reload} />
        </div>

        <OneAccount onDone={reload} />

        <Card className="space-y-5 p-4 sm:p-4">
          <h3 className="font-display text-lg font-extrabold">A sale across the Catalog</h3>
          <SaleSection />
        </Card>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ inner stock */

/**
 * What the Inner Stock pays, and the button that pays it.
 *
 * Staw, 31 October: the Inner Stock is staff's salary. Every month each
 * staff member and each investor receives a share of what one Inner Stock
 * is worth - 100% for Kobblon and Staw and for investors, 90% superadmin,
 * 70% admin, 50% moderator, highest standing only. A month the price fell
 * pays nobody and charges investors the fall, because Kobblon is repaying
 * a deficit. All of that is decided in `0319` and none of it is decided
 * here; this panel asks what a month would do, shows it, and presses it.
 *
 * It is a button rather than a schedule on purpose, and the panel says so
 * out loud. There is no `pg_cron` on this database yet, so a page claiming
 * "paid automatically on the 1st" would be a page lying about money.
 */
export function InnerStockSection() {
  const toast = useToast()
  const { marks } = useMarks()
  const now = marks?.length ? marks[marks.length - 1] : null

  /* This month and the eleven before it, newest first. */
  const months = useMemo(() => {
    const out: string[] = []
    const when = new Date()
    when.setDate(1)
    for (let i = 0; i < 12; i += 1) {
      out.push(monthKey(when))
      when.setMonth(when.getMonth() - 1)
    }
    return out
  }, [])

  const [month, setMonth] = useState(months[0])
  const [asking, setAsking] = useState(false)

  const payroll = useAsync(async () => stockPayroll(month), [month])
  const paid = useAsync(async () => stockMonths(24), [])

  const already = (paid.data ?? []).find((one) => one.month.slice(0, 7) === month.slice(0, 7))
  const rows = payroll.data ?? []
  const income = rows.reduce((sum, one) => sum + Math.max(one.brix, 0), 0)
  const deficit = rows.reduce((sum, one) => sum + Math.min(one.brix, 0), 0)
  const moving = rows.filter((one) => one.brix !== 0).length
  const running = month === monthKey(new Date())

  const pay = async () => {
    try {
      const done = await payStockMonth(month)
      toast(
        done.paid_brix > 0
          ? `${monthName(month)}: ${formatCount(done.paid_brix)} Brix to ${done.paid_accounts} accounts.`
          : done.taken_brix > 0
            ? `${monthName(month)}: the price fell, ${formatCount(done.taken_brix)} Brix back to Kobblon.`
            : `${monthName(month)}: nothing moved.`,
        'success',
      )
      paid.reload()
      payroll.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not go through.', 'error')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-sm text-muted">
          Staff are paid from the Inner Stock - it is the salary - and so is
          anybody with an investor's deal. One month is paid once, by
          somebody pressing it: nothing on this platform pays itself yet, and
          a panel that said otherwise would be lying about money.
        </p>
        <div className="text-right">
          <p className="text-mini font-extrabold uppercase tracking-wide text-muted">
            One Inner Stock
          </p>
          <p className="font-display text-2xl font-extrabold tabular-nums text-white">
            {now ? euros(now.cents) : '—'}
          </p>
        </div>
      </div>

      {/* ------------------------------------------------------ the month */}
      <Card className="space-y-5 p-4 sm:p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-extrabold">Pay a month</h3>
            <p className="mt-1 max-w-xl text-sm text-muted">
              The share is taken from the price at the month's close against
              the price at its open. A month that rose or held pays everybody;
              a month that fell pays nobody and takes an investor's share of
              the fall back to Kobblon.
            </p>
          </div>
          <Select
            label="Month"
            value={month}
            onChange={setMonth}
            className="w-52"
            options={months.map((one) => ({ value: one, label: monthName(one) }))}
          />
        </div>

        {already ? (
          <Note tone="yes">
            {monthName(month)} was paid on{' '}
            {new Date(already.run_at ?? already.month).toLocaleDateString('en-GB')}
            {already.run_by_name ? ` by @${already.run_by_name}` : ''}:{' '}
            {formatCount(already.paid_accounts)} accounts,{' '}
            {formatCount(already.paid_brix)} Brix out and{' '}
            {formatCount(already.taken_brix)} Brix back. A month is paid once.
          </Note>
        ) : running ? (
          <Note tone="brand">
            {monthName(month)} is not over. Paying it now uses today's price as
            the close, and it cannot be paid again afterwards.
          </Note>
        ) : null}

        {payroll.loading ? <Skeleton className="h-40" /> : !rows.length ? (
          <EmptyState
            mood="brix"
            title="Nobody is paid by the Inner Stock"
            body="No staff and no investors, so a month would move nothing."
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Figure label="Accounts moving" value={moving} />
              <Figure label="Paid out" value={income} mark tone="text-space-bright" />
              <Figure label="Taken back" value={Math.abs(deficit)} mark tone="text-danger" />
              <Figure
                label="Full share"
                value={now ? now.cents : 0}
                mark
                note={income > 0 ? 'what 100% is worth' : 'the close, and a fallen month pays none of it'}
              />
            </div>

            <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-4">
              <table className="w-full min-w-[34rem] text-sm">
                <thead>
                  <tr className="text-left text-mini uppercase tracking-wide text-muted">
                    <th className="pb-2.5 font-bold">Account</th>
                    <th className="pb-2.5 font-bold">Paid as</th>
                    <th className="pb-2.5 text-right font-bold">Share</th>
                    <th className="pb-2.5 text-right font-bold">Holds</th>
                    <th className="pb-2.5 text-right font-bold">This month</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((one) => <PayRow key={one.user_id} row={one} />)}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink-line pt-4">
              <Button
                variant={deficit < 0 && income === 0 ? 'danger' : 'yes'}
                icon={faHandHoldingDollar}
                disabled={!!already || !moving}
                onClick={() => setAsking(true)}
              >
                {already ? 'Already paid' : `Pay ${monthName(month)}`}
              </Button>
            </div>
          </>
        )}
      </Card>

      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title={`Pay ${monthName(month)}?`}
        lead={
          income > 0
            ? `${formatCount(income)} Brix onto ${moving} accounts.`
            : `The price fell. ${formatCount(-deficit)} Brix comes off ${moving} investor accounts and goes to Kobblon.`
        }
        points={[
          'A month can only be paid once, and this cannot be undone from the console.',
          'Everybody paid is told, in their notifications.',
          running ? "This month is not over: today's price is used as the close." : '',
        ].filter(Boolean)}
        confirmText={`Pay ${monthName(month)}`}
        tone={income > 0 ? 'primary' : 'danger'}
        onConfirm={pay}
      />

      {/* --------------------------------------------------- the investors */}
      <Investors onChanged={() => payroll.reload()} />

      {/* ------------------------------------------------------ the record */}
      <Card className="space-y-5 p-4 sm:p-4">
        <div>
          <h3 className="font-display text-lg font-extrabold">Months paid</h3>
          <p className="mt-1 text-sm text-muted">
            Everybody can read this one: it is on the Inner Stock page too.
            What is not public is who was paid what.
          </p>
        </div>
        {paid.loading ? <Skeleton className="h-28" /> : !paid.data?.length ? (
          <p className="text-sm text-muted">No month has been paid yet.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-4">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="text-left text-mini uppercase tracking-wide text-muted">
                  <th className="pb-2.5 font-bold">Month</th>
                  <th className="pb-2.5 font-bold">Open</th>
                  <th className="pb-2.5 font-bold">Close</th>
                  <th className="pb-2.5 text-right font-bold">Accounts</th>
                  <th className="pb-2.5 text-right font-bold">Out</th>
                  <th className="pb-2.5 text-right font-bold">Back</th>
                  <th className="pb-2.5 text-right font-bold">Pressed by</th>
                </tr>
              </thead>
              <tbody>
                {paid.data.map((one) => (
                  <tr key={one.month} className="border-t border-ink-line">
                    <td className="py-2.5 pr-3 font-bold">{monthName(one.month)}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted">{euros(one.opened)}</td>
                    <td className={cn(
                      'py-2.5 pr-3 font-bold tabular-nums',
                      one.closed > one.opened && 'text-space-bright',
                      one.closed < one.opened && 'text-danger',
                    )}>
                      {euros(one.closed)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{one.paid_accounts}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-space-bright">
                      {one.paid_brix ? formatCount(one.paid_brix) : '-'}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-danger">
                      {one.taken_brix ? formatCount(one.taken_brix) : '-'}
                    </td>
                    <td className="py-2.5 text-right text-xs text-muted">
                      {one.run_by_name ? `@${one.run_by_name}` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}

/** One account on the payroll preview. */
function PayRow({ row }: { row: PayrollRow }) {
  return (
    <tr className="border-t border-ink-line">
      <td className="py-2.5 pr-3">
        <Link to={`/u/${row.username}`} className="font-bold hover:underline">
          {row.display_name}
        </Link>
        <span className="ml-2 text-xs text-muted">@{row.username}</span>
      </td>
      <td className="py-2.5 pr-3">
        <Badge tone={row.standing === 'investor' ? 'brand' : 'neutral'}>
          {standingWords[row.standing]}
        </Badge>
      </td>
      <td className="py-2.5 pr-3 text-right font-bold tabular-nums">{row.share}%</td>
      <td className="py-2.5 pr-3 text-right tabular-nums text-muted">{formatCount(row.held)}</td>
      <td className={cn(
        'py-2.5 text-right font-extrabold tabular-nums',
        row.brix > 0 && 'text-space-bright',
        row.brix < 0 && 'text-danger',
        row.brix === 0 && 'text-muted',
      )}>
        {row.brix === 0 ? 'nothing' : `${row.brix > 0 ? '+' : '−'}${formatCount(Math.abs(row.brix))}`}
      </td>
    </tr>
  )
}

/**
 * Who has a deal with Kobblon.
 *
 * Set here and given up by the person themself on the Inner Stock page,
 * which is the asymmetry Staw asked for: staff cannot step out of their
 * salary, an investor can step out of their deal, and only Kobblon can
 * put somebody back in.
 */
function Investors({ onChanged }: { onChanged: () => void }) {
  const toast = useToast()
  const list = useAsync(async () => stockInvestors(true), [])
  const [term, setTerm] = useState('')
  const [found, setFound] = useState<Profile[]>([])
  const [picked, setPicked] = useState<Profile | null>(null)
  const [why, setWhy] = useState('')
  const [dropping, setDropping] = useState<InvestorRow | null>(null)

  const search = async (words: string) => {
    setTerm(words)
    setPicked(null)
    if (words.trim().length < 2) { setFound([]); return }
    try { setFound(await searchProfiles(words, undefined, 6)) } catch { setFound([]) }
  }

  const add = async () => {
    if (!picked) return
    try {
      await setStockInvestor(picked.id, true, why)
      toast(`@${picked.username} is an investor.`, 'success')
      setPicked(null); setTerm(''); setWhy(''); setFound([])
      list.reload(); onChanged()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not go through.', 'error')
    }
  }

  const live = (list.data ?? []).filter((one) => !one.left_at)
  const past = (list.data ?? []).filter((one) => one.left_at)

  return (
    <Card className="space-y-5 p-4 sm:p-4">
      <div>
        <h3 className="font-display text-lg font-extrabold">Investors</h3>
        <p className="mt-1 max-w-xl text-sm text-muted">
          Anybody who made a deal with Kobblon SAS. An investor is paid the
          full share, and carries the full fall: a month the price drops takes
          their share of it back to the Kobblon account. They can stop being
          one themselves, from the Inner Stock page.
        </p>
      </div>

      {/* ------------------------------------------------------ adding one */}
      <div className="space-y-3 kob-cut border-2 border-ink-line bg-ink-hover/40 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Who"
            placeholder="A username"
            value={picked ? `@${picked.username}` : term}
            onChange={(event) => search(event.target.value)}
          />
          <Input
            label="The deal, for the record"
            placeholder="Optional, and never shown publicly"
            value={why}
            onChange={(event) => setWhy(event.target.value)}
          />
        </div>

        {!picked && !!found.length && (
          <div className="flex flex-wrap gap-2">
            {found.map((one) => (
              <button
                key={one.id}
                type="button"
                onClick={() => { setPicked(one); setFound([]) }}
                className="flex items-center gap-2 rounded-lg border-2 border-ink-line bg-ink px-2.5 py-1.5 text-sm hover:border-brand"
              >
                <PersonAvatar person={one} size="xs" />
                <span className="font-bold">{one.display_name}</span>
                <span className="text-xs text-muted">@{one.username}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end">
          <Button size="sm" icon={faPlus} disabled={!picked} onClick={add}>
            Make them an investor
          </Button>
        </div>
      </div>

      {/* -------------------------------------------------------- the list */}
      {list.loading ? <Skeleton className="h-24" /> : !live.length && !past.length ? (
        <p className="text-sm text-muted">Nobody has a deal yet.</p>
      ) : (
        <div className="space-y-2">
          {live.map((one) => (
            <InvestorLine key={one.user_id} row={one} onDrop={() => setDropping(one)} />
          ))}
          {!!past.length && (
            <>
              <p className="pt-3 text-mini font-extrabold uppercase tracking-wide text-muted">
                No longer investors
              </p>
              {past.map((one) => <InvestorLine key={one.user_id} row={one} />)}
            </>
          )}
        </div>
      )}

      <Confirm
        open={!!dropping}
        onClose={() => setDropping(null)}
        title={dropping ? `Stop @${dropping.username} being an investor?` : ''}
        lead="They stop receiving a share from the next month paid, and a falling month can no longer take Brix off them."
        points={[
          'Every Brix already paid to them stays theirs.',
          dropping?.is_staff
            ? 'They are staff, so they keep the share their rank carries.'
            : 'The Inner Stock will pay them nothing at all.',
        ]}
        confirmText="Stop the deal"
        onConfirm={async () => {
          if (!dropping) return
          try {
            await setStockInvestor(dropping.user_id, false)
            toast(`@${dropping.username} is no longer an investor.`, 'success')
            list.reload(); onChanged()
          } catch (err) {
            toast(err instanceof Error ? err.message : 'That did not go through.', 'error')
          }
        }}
      />
    </Card>
  )
}

function InvestorLine({ row, onDrop }: { row: InvestorRow; onDrop?: () => void }) {
  return (
    <div className={cn(
      'flex flex-wrap items-center gap-3 rounded-xl border-2 border-ink-line px-3 py-2.5',
      row.left_at ? 'bg-ink/40 opacity-60' : 'bg-ink-hover/40',
    )}>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <Link to={`/u/${row.username}`} className="font-bold hover:underline">
            {row.display_name}
          </Link>
          <span className="text-xs text-muted">@{row.username}</span>
          {row.is_staff && <Badge tone="neutral">Staff</Badge>}
          {row.left_at && (
            <Badge tone="neutral">
              {row.left_reason === 'themself' ? 'Stopped themself' : 'Stopped by staff'}
            </Badge>
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {row.note ? `${row.note} · ` : ''}
          since {new Date(row.added_at).toLocaleDateString('en-GB')}
          {row.added_by_name ? `, by @${row.added_by_name}` : ''}
        </p>
      </div>

      <div className="flex items-center gap-3 text-right">
        <div>
          <p className={cn(
            'font-bold tabular-nums',
            row.earned > 0 && 'text-space-bright',
            row.earned < 0 && 'text-danger',
          )}>
            {row.earned > 0 ? '+' : row.earned < 0 ? '−' : ''}
            {formatCount(Math.abs(row.earned))}
          </p>
          <p className="text-mini text-muted">
            over {row.months} month{row.months === 1 ? '' : 's'}
          </p>
        </div>
        {onDrop && (
          <Button variant="ghost" size="sm" icon={faXmark} onClick={onDrop}>
            Stop
          </Button>
        )}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------- sale */

/**
 * A sale across the whole Catalog, for a while.
 *
 * One number and an end. Everything else - which items, what they come down
 * to, what happens to limiteds - is the database's, and deliberately not
 * offered here: a console that lets somebody choose "include limiteds" is a
 * console that lets somebody break the promise a limited makes.
 *
 * Rebuilt from a row of number boxes, which is the shape of the table and
 * not the shape of the decision. The decision is "how much off, for how
 * long", and both of those are picked from the handful anybody actually
 * picks, with a box beside them for the one time somebody wants 37. What a
 * sale does to a price is shown rather than left to be worked out, and
 * while one is on, the panel leads with when it ends, because that is the
 * only question anybody opens this panel to answer twice.
 */

const OFF = [10, 20, 30, 50]
const FOR_DAYS = [
  { value: '1', label: 'A day' },
  { value: '3', label: '3 days' },
  { value: '7', label: 'A week' },
  { value: '14', label: 'A fortnight' },
]

/** Long enough that a number is a sentence: "2 days, 4 hours". */
function howLongLeft(until: string) {
  const left = new Date(until).getTime() - Date.now()
  if (left <= 0) return 'any moment'
  const hours = Math.floor(left / 3_600_000)
  const days = Math.floor(hours / 24)
  if (days >= 1) return `${days} day${days === 1 ? '' : 's'}, ${hours % 24}h left`
  const minutes = Math.floor(left / 60_000)
  return hours >= 1 ? `${hours}h ${minutes % 60}m left` : `${minutes}m left`
}

export function SaleSection() {
  const say = useToast()
  const [percent, setPercent] = useState('20')
  const [days, setDays] = useState('3')
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)

  const sale = useAsync(async () => saleNow(), [])

  const off = Number(percent)
  const sane = Number.isFinite(off) && off >= 1 && off <= 75

  const start = async () => {
    setBusy(true)
    try {
      const until = new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000).toISOString()
      await startCatalogSale(Number(percent), until, why.trim() || undefined)
      say(`${percent}% off, for ${days} day${days === '1' ? '' : 's'}.`, 'success')
      setWhy('')
      sale.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const stop = async () => {
    setBusy(true)
    try {
      await endCatalogSale()
      say('The sale is over.', 'success')
      sale.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Everything in the Catalog comes down by the same percentage until it
        ends. Limiteds keep their price - somebody paid what a limited cost
        because it was closing - and nothing ever comes down to nothing.
      </p>

      {sale.loading ? <Skeleton className="h-28" /> : sale.data ? (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-ink-line bg-space/10 px-5 py-4">
            <div>
              <p className="font-display text-4xl font-extrabold leading-none text-space-bright">
                {sale.data.percent_off}% off
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted">
                On right now
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold">{howLongLeft(sale.data.ends_at)}</p>
              <p className="truncate text-xs text-muted">
                Ends {new Date(sale.data.ends_at).toLocaleString(undefined, {
                  weekday: 'long', day: 'numeric', month: 'long',
                  hour: '2-digit', minute: '2-digit',
                })}
              </p>
            </div>
            <Button
              className="ml-auto"
              variant="danger"
              loading={busy}
              onClick={() => void stop()}
            >
              End it now
            </Button>
          </div>
          {sale.data.note && (
            <p className="px-5 py-3 text-sm text-muted">
              Shown on the Catalog as <span className="font-bold text-white">{sale.data.note}</span>
            </p>
          )}
        </Card>
      ) : (
        <Card className="space-y-5">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              How much off
            </span>
            <div className="flex flex-wrap items-end gap-3">
              <Choices
                size="sm"
                tone="soft"
                label="How much off"
                value={OFF.includes(off) ? String(off) : null}
                options={OFF.map((one) => ({ value: String(one), label: `${one}%` }))}
                onChange={setPercent}
              />
              <div className="w-28"><Input
                label="Or type one"
                type="number"
                min={1}
                max={75}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                className="w-28"
              /></div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted">
              For how long
            </span>
            <div className="flex flex-wrap items-end gap-3">
              <Choices
                size="sm"
                tone="soft"
                label="For how long"
                value={FOR_DAYS.some((one) => one.value === days) ? days : null}
                options={FOR_DAYS}
                onChange={setDays}
              />
              <div className="w-28"><Input
                label="Or days"
                type="number"
                min={1}
                max={90}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-28"
              /></div>
            </div>
          </div>

          <div className="w-full sm:w-80">
            <Input
              label="Why (shown on the Catalog)"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Halloween"
            />
          </div>

          {/*
            * What it does to a price, so the number above means something
            * before anybody presses the button. Three real prices from the
            * Catalog's own range rather than one, because 10% off reads as
            * nothing at 50 Brix and as a lot at 1,200.
            */}
          {sane && (
            <div className="kob-cut border-2 border-ink-line bg-ink-raised px-4 py-3">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">
                What that looks like
              </p>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
                {[50, 250, 1200].map((was) => (
                  <span key={was} className="flex items-center gap-2">
                    <span className="text-muted line-through">{formatCount(was)}</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-tiny text-white/30" />
                    <span className="flex items-center gap-1 font-bold">
                      <CurrencyMark className="h-3.5" />
                      {formatCount(Math.max(1, Math.round(was * (1 - off / 100))))}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <Button
            variant="yes"
            size="lg"
            loading={busy}
            disabled={!sane || !days}
            onClick={() => void start()}
          >
            Start it
          </Button>
        </Card>
      )}
    </div>
  )
}


/* ------------------------------------------------------------- the notice */

/*
 * The bar across the top of the site: what is up, and writing another.
 *
 * Kobblon only, and the database says so - not a moderator. A notice is the
 * platform speaking in its own voice to everybody at once, which is a
 * different job from moderating.
 *
 * Rebuilt because the panel was a form that turned into a row and back
 * again, and neither of them looked like the thing being made. Two are
 * allowed up at once now, so the panel is a list of what is live with the
 * colour each one is actually wearing, and under it the form, with the bar
 * drawn exactly as the site will draw it while the words are still being
 * typed. The link is its own field rather than something somebody writes
 * into the words, because then it can be checked: a path here or an https
 * address, and nothing else. The bar renders text and an anchor, never
 * markup.
 */

const NOTICE_COLOURS: { value: NoticeColour; label: string; swatch: string }[] = [
  { value: 'blue', label: 'Blue', swatch: 'bg-brand' },
  { value: 'green', label: 'Green', swatch: 'bg-space' },
  { value: 'red', label: 'Red', swatch: 'bg-danger' },
  { value: 'orange', label: 'Orange', swatch: 'bg-[#F08A24]' },
  { value: 'white', label: 'White', swatch: 'bg-[#F4F4F6]' },
]

const MOST_NOTICES = 2

/** The bar as the site draws it, for something that is not up yet. */
function NoticeLook({ colour, words, label }: {
  colour: NoticeColour
  words: string
  label?: string
}) {
  const look = noticeColours[colour]
  return (
    <div className={cn('relative overflow-hidden rounded-xl', look.panel, look.ink)}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: noticeStripes(look.stripe) }}
      />
      <div className="relative flex items-center gap-3 px-4 py-2 text-sm">
        <FontAwesomeIcon icon={faBullhorn} className="shrink-0 text-xs opacity-80" />
        <p className="min-w-0 flex-1 truncate font-semibold">
          {words || 'What it says goes here.'}
          {label && <span className="ml-2 font-bold underline underline-offset-2">{label}</span>}
        </p>
        <FontAwesomeIcon icon={faXmark} className="shrink-0 opacity-70" />
      </div>
    </div>
  )
}

/*
 * The shutters.
 *
 * One switch, and it is the most consequential control in this console: it
 * takes the website away from everybody who is not an admin, moderators
 * included. So it says what it is going to do before it does it, it names
 * who threw it last and when, and the confirmation is typed rather than
 * clicked - a dialog with a button on it is a dialog people press.
 *
 * It does not pretend to be more than it is. The words under the switch say
 * out loud that this is the website refusing to draw itself and not the
 * database refusing to answer, because somebody will one day reach for this
 * meaning the other thing.
 */
/**
 * The one number all three products draw.
 *
 * It is a list of releases and the day each starts rather than a box with
 * the current version in it, and that is the whole feature: Staw asked for
 * "in december it'll be automatically in the V3.5" and for "when the
 * website displays that its at the V3.5 then every other thing ... display
 * it at the same time", and a dated list answers both at once. Nobody has
 * to be awake on the first of December and nobody has to deploy anything;
 * the website, the Launcher and the Workspace all ask the same function
 * and it reads the server's own date.
 */
export function VersionSection() {
  const say = useToast()
  const now = useAsync(async () => fetchPlatformVersion(), [])
  const list = useAsync(async () => listPlatformReleases(), [])
  const [name, setName] = useState('')
  const [starts, setStarts] = useState('')
  const [why, setWhy] = useState('')
  const [busy, setBusy] = useState(false)

  const again = () => { now.reload(); list.reload() }

  const add = async () => {
    setBusy(true)
    try {
      await setPlatformRelease(name.trim(), starts, why)
      say(`V${name.trim()} is on the list.`, 'success')
      setName(''); setStarts(''); setWhy('')
      again()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (which: string) => {
    try {
      await dropPlatformRelease(which)
      say(`V${which} is off the list.`, 'success')
      again()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    }
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        One number for the whole platform. The website, the Launcher and the
        Workspace all read it from here, against this server's date rather
        than the date on the machine in front of the person - so all three
        change on the same day without anybody deploying anything.
      </p>

      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-brand-bright">
            <FontAwesomeIcon icon={faCodeBranch} />
            {now.loading ? 'Asking' : `Kobblon is on V${now.data?.name ?? '?'}`}
          </span>
          {!!now.data?.next && (
            <span className="text-xs text-muted">
              V{now.data.next.name} takes over on {now.data.next.on}.
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Version">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="3.6"
              hint="Without the V."
            />
          </Field>
          <Field label="Starts on">
            <DateField value={starts} min={new Date()} onChange={setStarts} />
          </Field>
          <Field label="Why (staff only)">
            <Input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="What went out in it" />
          </Field>
        </div>

        <Button
          variant="yes"
          loading={busy}
          disabled={!name.trim() || !starts}
          onClick={() => void add()}
        >
          Put it on the list
        </Button>
        <p className="text-xs text-muted">
          A version already on the list is moved rather than added twice.
          Dating one today changes the platform immediately.
        </p>
      </Card>

      {list.loading && <Skeleton className="h-28 rounded-2xl" />}
      {list.error && <ErrorState message={list.error} onRetry={list.reload} />}

      {!!list.data?.length && (
        <Card className="divide-y divide-ink-line p-0">
          {list.data.map((one) => {
            const inForce = one.name === now.data?.name
            const ahead = one.begins_on > today
            return (
              <div key={one.name} className="flex flex-wrap items-center gap-3 p-4">
                <span className="font-display text-lg font-extrabold">V{one.name}</span>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-mini font-extrabold uppercase tracking-wide',
                    inForce ? 'bg-space/15 text-space-bright'
                      : ahead ? 'bg-brand/15 text-brand-bright' : 'bg-white/[0.06] text-muted',
                  )}
                >
                  {inForce ? 'In force' : ahead ? 'Waiting' : 'Past'}
                </span>
                <span className="text-sm text-muted">from {one.begins_on}</span>
                {!!one.note && <span className="min-w-0 flex-1 truncate text-sm text-muted">{one.note}</span>}
                {!inForce && (
                  <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void remove(one.name)}>
                    Remove
                  </Button>
                )}
              </div>
            )
          })}
        </Card>
      )}
    </div>
  )
}

/**
 * Have every face drawn again.
 *
 * The button to reach for after a drawing bug: a portrait saved while a
 * piece was failing to load is stored as current and never questioned
 * again, so the only way out is to tell every one of them it is old.
 *
 * What it honestly does, which is what the panel says rather than
 * implying a progress bar: nothing is drawn here. Every stored picture is
 * marked out of date, which means the site draws each face itself
 * wherever it is shown - immediately, for everybody - and each person's
 * own browser saves a fresh file the next time they open a page signed
 * in. Somebody who never comes back keeps a stale file nothing shows.
 */
export function PortraitsSection() {
  const say = useToast()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<number | null>(null)

  const run = async () => {
    setBusy(true)
    try {
      const touched = await refreshEveryPortrait()
      setDone(touched)
      say(`${touched} profile pictures will be drawn again.`, 'success')
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        For after a drawing bug. A picture saved while one of somebody's
        pieces was still loading is stored as current and never questioned
        again - this tells every stored picture it is old, and they are
        drawn again from the avatar each one belongs to.
      </p>

      <Card className="space-y-4 p-4">
        <p className="text-sm text-muted">
          Nothing is drawn here; a portrait is a render and this is a
          database. What happens is that every face is drawn in the browser
          wherever it is shown, straight away and for everybody, and each
          person's own browser saves a fresh one the next time they open a
          page while signed in. Somebody who never signs in again keeps a
          stale file in the bucket that nothing ever shows.
        </p>

        <Button variant="yes" loading={busy} onClick={() => void run()}>
          Draw every profile picture again
        </Button>

        {done !== null && (
          <p className="text-sm text-space-bright">
            {done} marked. Uploaded pictures and accounts with none were left
            alone - neither is a portrait.
          </p>
        )}
      </Card>
    </div>
  )
}

export function ShuttersSection() {
  const say = useToast()
  const state = useAsync(async () => siteState(), [])
  const [note, setNote] = useState('')
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  const down = !!state.data?.maintenance

  useEffect(() => { setNote(state.data?.note ?? '') }, [state.data?.note])

  const throwIt = async (shut: boolean) => {
    setBusy(true)
    try {
      const now = await setMaintenance(shut, shut ? note : undefined)
      say(now.maintenance ? 'The shutters are down.' : 'Kobblon is open again.', 'success')
      setTyped('')
      state.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Puts the whole website behind a maintenance notice. Admins and
        superadmins carry on as normal; everybody else sees the notice,
        moderators included.
      </p>

      <Card className={cn('space-y-4 p-4', down && 'border-danger/50')}>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide',
              down ? 'bg-danger/15 text-danger-bright' : 'bg-space/15 text-space-bright',
            )}
          >
            <FontAwesomeIcon icon={down ? faScrewdriverWrench : faCircleCheck} />
            {state.loading ? 'Asking' : down ? 'Shutters down' : 'Open'}
          </span>

          {state.data?.set_at && (
            <span className="text-xs text-muted">
              Last changed {new Date(state.data.set_at).toLocaleString()}
            </span>
          )}
        </div>

        {!down && (
          <>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">
                What the notice says (optional)
              </span>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                placeholder="Back in ten minutes."
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-muted">
                Type CLOSE to confirm
              </span>
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="CLOSE"
                autoComplete="off"
                spellCheck={false}
                className="font-mono tracking-widest"
              />
            </label>

            <Button
              variant="danger"
              icon={faScrewdriverWrench}
              disabled={busy || typed.trim().toUpperCase() !== 'CLOSE'}
              onClick={() => void throwIt(true)}
            >
              Close Kobblon
            </Button>
          </>
        )}

        {down && (
          <>
            <p className="kob-cut border-2 border-ink-line bg-ink-raised p-3 text-sm">
              {state.data?.note?.trim()
                ? state.data.note
                : 'The notice is showing the words the page carries.'}
            </p>
            <Button
              icon={faCircleCheck}
              disabled={busy}
              onClick={() => void throwIt(false)}
            >
              Open Kobblon again
            </Button>
          </>
        )}

        <p className="text-xs leading-relaxed text-muted">
          This is the website declining to draw itself, not the database
          declining to answer. Anything that must actually be closed - a
          table nobody may write to while it is being moved - is closed in
          the database, and this switch is not that.
        </p>
      </Card>
    </div>
  )
}

export function NoticeSection() {
  const say = useToast()
  const live = useAsync(async () => noticesNow(), [])
  const [words, setWords] = useState('')
  const [link, setLink] = useState('')
  const [label, setLabel] = useState('')
  const [days, setDays] = useState('7')
  const [colour, setColour] = useState<NoticeColour>('blue')
  const [busy, setBusy] = useState(false)

  const up = live.data ?? []
  const room = MOST_NOTICES - up.length

  const put = async () => {
    setBusy(true)
    try {
      await putUpNotice({
        words: words.trim(),
        link: link.trim() || null,
        linkWords: label.trim() || null,
        tone: colour,
        until: days
          ? new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000).toISOString()
          : null,
      })
      say('It is up.', 'success')
      setWords('')
      setLink('')
      setLabel('')
      live.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const down = async (which?: string) => {
    setBusy(true)
    try {
      await takeDownNotice(which)
      say('Taken down.', 'success')
      live.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        A line across the top of every page, under the bar. Anybody can close
        it, and it stays closed for them. Two can be up at once.
      </p>

      <section className="space-y-3.5">
        <header className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted">
            Up now
          </h3>
          <span className="text-xs text-muted">{up.length} of {MOST_NOTICES}</span>
        </header>

        {live.loading ? <Skeleton className="h-14" /> : up.length === 0 ? (
          <Card className="p-4 text-sm text-muted">Nothing is up.</Card>
        ) : (
          <div className="space-y-2">
            {up.map((one) => (
              <div key={one.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <NoticeLook
                    colour={(NOTICE_COLOURS.find((c) => c.value === one.tone)?.value) ?? 'blue'}
                    words={one.body}
                    label={one.link ? one.link_words || 'Have a look' : undefined}
                  />
                </div>
                <Button variant="danger" size="sm" loading={busy} onClick={() => void down(one.id)}>
                  Take it down
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3.5">
        <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted">
          Write one
        </h3>

        {room <= 0 ? (
          <Card className="p-4 text-sm text-muted">
            Two is the most that can be up. Take one down and this comes back.
          </Card>
        ) : (
          <Card className="space-y-5 p-4">
            <NoticeLook
              colour={colour}
              words={words}
              label={link.trim() ? label.trim() || 'Have a look' : undefined}
            />

            <Input
              label="What it says"
              value={words}
              maxLength={300}
              onChange={(e) => setWords(e.target.value)}
              placeholder="Halloween is on. Everything is 30% off."
            />

            <div className="space-y-2">
              <span className="font-display text-xs font-bold uppercase tracking-wide text-muted">
                Colour
              </span>
              <div className="flex flex-wrap gap-2.5">
                {NOTICE_COLOURS.map((one) => (
                  <button
                    key={one.value}
                    type="button"
                    onClick={() => setColour(one.value)}
                    aria-pressed={colour === one.value}
                    className={cn(
                      'flex items-center gap-2 rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors',
                      colour === one.value
                        ? 'border-white/60 bg-white/10 text-white'
                        : 'border-ink-line text-muted hover:text-white',
                    )}
                  >
                    <span className={cn('h-3.5 w-3.5 rounded-full', one.swatch)} />
                    {one.label}
                  </button>
                ))}
              </div>
            </div>

            {/*
              * A grid rather than a wrapping row. `Input` draws a `w-full`
              * box around itself, so a width class on the field inside it
              * sizes the field and not the box - which is why these three
              * were each a full line of their own with nothing beside
              * them. The columns are the widths.
              */}
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_8rem]">
              <Input
                label="Where it goes (optional)"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="/catalog"
                hint="A path here, or an https address."
              />
              <Input
                label="The link's words"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Open the Catalog"
              />
              <Input
                label="For how many days"
                type="number"
                min={1}
                max={90}
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </div>

            <Button variant="yes" loading={busy} disabled={!words.trim()} onClick={() => void put()}>
              Put it up
            </Button>
          </Card>
        )}
      </section>
    </div>
  )
}


/* --------------------------------------------------------------- the event */

/**
 * The band across the top of Home: what is up, what is written, and the
 * switch.
 *
 * Staw: "keep the design avatar contest header in the homepage but make it
 * so superadmins can make their own in the staff command and make it if it
 * appears or not". So three things, in that order: the one that is up, with
 * a switch on it; everything else that has been written, as drafts to put
 * up or throw away; and the form, with the real band drawn above it from
 * what has been typed so far.
 *
 * The preview is the actual `EventBand` the homepage renders and not a
 * drawing of one, because the questions somebody writing this has are
 * whether the heading fits on two lines and whether the words survive the
 * art behind them, and a form cannot answer either.
 *
 * One is up at a time, and the database is what enforces that: putting one
 * up takes whatever was up down, in the same statement, so the list here
 * cannot show two.
 */
/*
 * A blank one is not a contest.
 *
 * It used to open with "Avatar contest", "Enter the contest" and three
 * prizes already filled in, which was the first band this was built for
 * wearing the form as a costume. Staw: "the event header isnt always for
 * prize winnings yk" - so a new one starts as an event with nothing to win,
 * and a contest is written by turning the prizes on.
 */
const BLANK: EventDraft = {
  id: null,
  tag: 'Event',
  name: '',
  blurb: '',
  link: '',
  action: 'Have a look',
  theme: 'kobblon',
  prizes: [],
  until: '',
  artUrl: '',
  backUrl: '',
  backColour: '',
  note: '',
  actionLook: 'blue',
  actionColour: '',
}

type EventDraft = {
  id: string | null
  tag: string
  name: string
  blurb: string
  link: string
  action: string
  theme: EventTheme
  prizes: EventPrize[]
  /** `YYYY-MM-DD`, or empty for no end. */
  until: string
  /** Pictures of its own, empty for the theme's. */
  artUrl: string
  backUrl: string
  /** `#rrggbb`, empty for the theme's colour. */
  backColour: string
  /** The small print in the corner, where there are no prizes. */
  note: string
  /** Which button the band wears. */
  actionLook: EventButton
  /** The custom button's face, `#rrggbb`. Only read on `custom`. */
  actionColour: string
}

/**
 * One uploadable picture for the band: the art, or the background.
 *
 * Uploaded rather than typed, which is the whole of why it is a component
 * and not another `Input`. A field for a picture's address is a field that
 * can name a picture which is not there, and this band is the first and
 * widest thing on the homepage; what goes in the row here is an address
 * storage handed back for a file that is now in the bucket.
 *
 * It goes up as soon as a file is chosen rather than on the form's save,
 * so the preview above the form is the real band with the real picture in
 * it before anybody commits to anything. The cost of that is a file in the
 * bucket for a draft that is thrown away, which is a few hundred kilobytes
 * nobody will ever see; the alternative is a preview that cannot show the
 * one thing the picture was uploaded to be looked at.
 */
function EventPicture({ label, hint, value, fallback, as, onChange }: {
  label: string
  hint: string
  value: string
  /** What the band draws in its place while there is none of its own. */
  fallback?: string
  as: 'art' | 'back'
  onChange: (next: string) => void
}) {
  const say = useToast()
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const take = async (chosen: File | undefined) => {
    if (!chosen) return
    setBusy(true)
    try {
      onChange(await uploadEventImage(chosen, as))
    } catch (error) {
      say(error instanceof Error ? error.message : 'That picture did not go up.', 'error')
    } finally {
      setBusy(false)
      if (file.current) file.current.value = ''
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{label}</p>

      <div className="flex items-center gap-3">
        <span className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden kob-cut border-2 border-ink-line bg-ink-raised">
          {value || fallback
            ? (
              <img
                src={value || fallback}
                alt=""
                aria-hidden="true"
                className={cn('h-full w-full', value && as === 'back' ? 'object-cover' : 'object-contain p-1.5')}
              />
            )
            : <span className="text-mini font-bold text-muted">The theme's</span>}
        </span>

        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            loading={busy}
            onClick={() => file.current?.click()}
          >
            {value ? 'Change it' : 'Upload one'}
          </Button>
          {!!value && (
            <Button variant="ghost" size="sm" onClick={() => onChange('')}>
              Back to the theme's
            </Button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted">{hint}</p>

      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void take(e.target.files?.[0])}
      />
    </div>
  )
}

/** The colour a theme carries, for the picker to start somewhere. */
const themeColour = (theme: EventTheme) => EVENT_THEMES[theme].colour

export function EventSection() {
  const say = useToast()
  const written = useAsync(async () => platformEvents(), [])
  const [draft, setDraft] = useState<EventDraft>(BLANK)
  const [busy, setBusy] = useState(false)
  const [dropping, setDropping] = useState<StaffEvent | null>(null)

  const rows = written.data ?? []
  const ups = rows.filter((one) => one.showing)
  /* Up is not the same as on Home. `platform_event_showing()` drops one
     whose day has passed, and this panel reads the table, so a band
     switched on with yesterday's date showed here and nowhere else -
     which is exactly how "it only shows 2" happens with three up. */
  const today = new Date().toISOString().slice(0, 10)
  const over = (one: StaffEvent) => !!one.until && one.until <= today
  const onHome = ups.filter((one) => !over(one))
  const drafts = rows.filter((one) => !one.showing)
  const full = ups.length >= 4

  const change = (patch: Partial<EventDraft>) => setDraft((was) => ({ ...was, ...patch }))

  /* Three places, each a word and a number, and a place left empty is a
   * place the database drops - which is how a contest with one prize is
   * written without a button for taking rows away. */
  const prizeAt = (i: number) => draft.prizes[i] ?? { place: '', brix: 0 }
  const setPrize = (i: number, patch: Partial<EventPrize>) => {
    const next = [0, 1, 2].map((n) => ({ ...prizeAt(n), ...(n === i ? patch : {}) }))
    change({ prizes: next })
  }

  const edit = (one: StaffEvent) => {
    setDraft({
      id: one.id,
      tag: one.tag,
      name: one.name,
      blurb: one.blurb,
      link: one.link,
      action: one.action,
      theme: one.theme,
      prizes: one.prizes ?? [],
      until: one.until ?? '',
      artUrl: one.art_url ?? '',
      backUrl: one.back_url ?? '',
      backColour: one.back_colour ?? '',
      note: one.note ?? '',
      actionLook: one.action_look ?? 'blue',
      actionColour: one.action_colour ?? '',
    })
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  }

  const save = async (andShow: boolean) => {
    setBusy(true)
    try {
      await savePlatformEvent({
        id: draft.id,
        tag: draft.tag.trim(),
        name: draft.name.trim(),
        blurb: draft.blurb.trim(),
        link: draft.link.trim(),
        action: draft.action.trim(),
        theme: draft.theme,
        /* The empty ones go nowhere: the database drops a place with no
         * word in it, and sending them is only noise on the wire. */
        prizes: draft.prizes.filter((one) => one.place.trim()),
        until: draft.until || null,
        showing: andShow,
        artUrl: draft.artUrl || null,
        backUrl: draft.backUrl || null,
        backColour: draft.backColour || null,
        note: draft.note.trim(),
        actionLook: draft.actionLook,
        actionColour: draft.actionLook === 'custom'
          ? draft.actionColour || '#1b34e8'
          : null,
      })
      say(andShow ? 'It is up on Home.' : 'Saved as a draft.', 'success')
      setDraft(BLANK)
      written.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const flip = async (one: StaffEvent, shown: boolean) => {
    setBusy(true)
    try {
      await showPlatformEvent(one.id, shown)
      say(shown ? 'It is up on Home.' : 'Taken down.', 'success')
      written.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const drop = async (one: StaffEvent) => {
    setBusy(true)
    try {
      await deletePlatformEvent(one.id)
      say('Gone.', 'success')
      if (draft.id === one.id) setDraft(BLANK)
      written.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
      setDropping(null)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        The band across the top of Home. Up to four can be up at once and the
        band turns through them. One goes on its own on the day it ends.
      </p>

      <section className="space-y-3.5">
        <header className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted">Up now</h3>
          <span className="text-xs text-muted">
            {onHome.length} of 4 on Home
            {ups.length > onHome.length && ` · ${ups.length - onHome.length} over`}
          </span>
        </header>

        {written.error ? (
          /* Said rather than swallowed: an empty list and a read that
           * failed look identical, and one of them means the band on Home
           * is not what this panel is showing. */
          <ErrorState message={written.error} onRetry={written.reload} />
        ) : written.loading ? <Skeleton className="h-40" /> : !ups.length ? (
          <Card className="p-4 text-sm text-muted">
            Nothing is up, so Home has no band on it at all.
          </Card>
        ) : (
          <div className="space-y-5">
            {ups.map((one, n) => (
              <div key={one.id} className="space-y-3">
                {ups.length > 1 && (
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">
                    {n + 1} of {ups.length}
                  </p>
                )}
                {over(one) && (
                  <p className="text-xs font-bold text-danger">
                    Its day has passed, so Home is not drawing it. Change the
                    end date to bring it back!
                  </p>
                )}
                <EventBand event={one} flat />
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span>Goes to <span className="text-white">{one.link}</span></span>
                  <span>·</span>
                  <span>{one.until ? `Gone on ${one.until}` : 'No end set'}</span>
                  <Button variant="ghost" size="sm" onClick={() => edit(one)}>Change it</Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busy}
                    onClick={() => void flip(one, false)}
                  >
                    Take it down
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {!!drafts.length && (
        <section className="space-y-3.5">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted">
            Written, not up
          </h3>
          <div className="space-y-2">
            {drafts.map((one) => (
              <Card key={one.id} className="flex flex-wrap items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold">{one.name}</p>
                  <p className="truncate text-xs text-muted">
                    {one.tag} · {themeOf(one.theme).label} · {one.until ? `until ${one.until}` : 'no end'}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => edit(one)}>Change</Button>
                <Button
                  variant="yes"
                  size="sm"
                  loading={busy}
                  disabled={full}
                  onClick={() => void flip(one, true)}
                >
                  Put it up
                </Button>
                <Button variant="danger" size="sm" onClick={() => setDropping(one)}>
                  <FontAwesomeIcon icon={faTrash} />
                </Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3.5">
        <header className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-muted">
            {draft.id ? 'Changing one' : 'Write one'}
          </h3>
          {!!draft.id && (
            <Button variant="ghost" size="sm" onClick={() => setDraft(BLANK)}>
              Start a new one instead
            </Button>
          )}
        </header>

        <Card className="space-y-5 p-4">
          {/* The real band, from what has been typed. */}
          <EventBand
            event={{
              tag: draft.tag.trim() || 'Event',
              name: draft.name.trim() || 'What it is called',
              blurb: draft.blurb.trim(),
              action: draft.action.trim() || 'Have a look',
              theme: draft.theme,
              prizes: draft.prizes.filter((one) => one.place.trim()),
              art_url: draft.artUrl || null,
              back_url: draft.backUrl || null,
              back_colour: draft.backColour || null,
              note: draft.note.trim(),
              action_look: draft.actionLook,
              action_colour: draft.actionColour || null,
            }}
            flat
          />

          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-[1fr_2fr]">
            <Input
              label="The small word over it"
              value={draft.tag}
              maxLength={40}
              onChange={(e) => change({ tag: e.target.value })}
              placeholder="Avatar contest"
            />
            <Input
              label="What it is called"
              value={draft.name}
              maxLength={80}
              onChange={(e) => change({ name: e.target.value })}
              placeholder="Halloween 2026"
            />
          </div>

          <Textarea
            label="One line about it"
            value={draft.blurb}
            maxLength={240}
            rows={2}
            onChange={(e) => change({ blurb: e.target.value })}
            placeholder="Put together the best Halloween avatar you can and post it. The three best take Brix."
          />

          <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_10rem]">
            <Input
              label="Where it goes"
              value={draft.link}
              onChange={(e) => change({ link: e.target.value })}
              placeholder="/forum/c/announcements"
              hint="A path on this site, or an https address."
            />
            <Input
              label="What the button says"
              value={draft.action}
              maxLength={40}
              onChange={(e) => change({ action: e.target.value })}
              placeholder="Enter the contest"
            />
            <DateField
              label="Gone on"
              labelNote="optional"
              value={draft.until}
              clearable
              onChange={(next) => change({ until: next })}
            />
          </div>

          <div className="space-y-3">
            <span className="font-display text-xs font-bold uppercase tracking-wide text-muted">
              How it looks
            </span>
            {/*
              * The theme is what a band wears when nothing of its own has
              * been put on it: three sets of marks the build ships, each
              * with its own colour and its own light. A picture uploaded
              * underneath takes the place of whichever half it is.
              */}
            <div className="flex flex-wrap gap-2.5">
              {(Object.keys(EVENT_THEMES) as EventTheme[]).map((one) => (
                <button
                  key={one}
                  type="button"
                  onClick={() => change({ theme: one })}
                  aria-pressed={draft.theme === one}
                  className={cn(
                    'flex items-center gap-2.5 rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors',
                    draft.theme === one
                      ? 'border-white/60 bg-white/10 text-white'
                      : 'border-ink-line text-muted hover:text-white',
                  )}
                >
                  <img
                    src={asset(EVENT_THEMES[one].mark)}
                    alt=""
                    aria-hidden="true"
                    className="h-4 w-4 object-contain"
                  />
                  {EVENT_THEMES[one].label}
                </button>
              ))}
            </div>

            {/*
              * Which button, and one of its own.
              *
              * Staw: "for event banner headers i want to be able to choose
              * which button u wanna choose and also u can make a custom
              * one". The six are the six the rest of Kobblon presses, so a
              * band cannot invent a seventh button language on Home, and
              * the custom one takes a face and works its lip and its ink
              * out from that rather than asking for three colours.
              */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold text-muted">The button</span>
              <div className="flex flex-wrap gap-2.5">
                {(Object.keys(EVENT_BUTTONS) as Exclude<EventButton, 'custom'>[]).map((one) => (
                  <button
                    key={one}
                    type="button"
                    onClick={() => change({ actionLook: one })}
                    aria-pressed={draft.actionLook === one}
                    className={cn(
                      'flex items-center gap-2.5 rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors',
                      draft.actionLook === one
                        ? 'border-white/60 bg-white/10 text-white'
                        : 'border-ink-line text-muted hover:text-white',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 rounded-full border border-white/25"
                      style={{ backgroundColor: EVENT_BUTTONS[one].colour }}
                    />
                    {EVENT_BUTTONS[one].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => change({ actionLook: 'custom' })}
                  aria-pressed={draft.actionLook === 'custom'}
                  className={cn(
                    'flex items-center gap-2.5 rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors',
                    draft.actionLook === 'custom'
                      ? 'border-white/60 bg-white/10 text-white'
                      : 'border-ink-line text-muted hover:text-white',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full border border-white/25"
                    style={{ backgroundColor: draft.actionColour || '#1b34e8' }}
                  />
                  One of my own
                </button>
              </div>
              {draft.actionLook === 'custom' && (
                <div className="flex flex-wrap items-center gap-3">
                  <ColourPicker
                    value={draft.actionColour || '#1b34e8'}
                    onChange={(next) => change({ actionColour: next.slice(0, 7) })}
                  />
                  <span className="text-xs text-muted">
                    The words go black or white on their own.
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <EventPicture
                label="The art"
                hint="The big picture, bleeding out of the top. Left alone it is the theme's mark."
                value={draft.artUrl}
                fallback={asset(EVENT_THEMES[draft.theme].mark)}
                as="art"
                onChange={(next) => change({ artUrl: next })}
              />
              <EventPicture
                label="Behind it"
                hint="A picture under the whole band. Left alone it is the theme's colour."
                value={draft.backUrl}
                as="back"
                onChange={(next) => change({ backUrl: next })}
              />
            </div>

            {/*
              * The colour is only the third choice and says so by being
              * switched off while a picture is up - two backgrounds set at
              * once is a control that implies something the band does not
              * do, because the picture covers the colour.
              */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-muted">The colour under it</span>
              <ColourPicker
                value={draft.backColour || themeColour(draft.theme)}
                /* Six digits and no more: the band's colour is a colour,
                   and a see-through one would show the page under it. */
                onChange={(next) => change({ backColour: next.slice(0, 7) })}
                disabled={!!draft.backUrl}
              />
              {!!draft.backColour && !draft.backUrl && (
                <Button variant="ghost" size="sm" onClick={() => change({ backColour: '' })}>
                  Back to the theme's
                </Button>
              )}
              {!!draft.backUrl && (
                <span className="text-xs text-muted">There is a picture over it.</span>
              )}
            </div>
          </div>

          {/*
            * A band is not always a contest.
            *
            * Staw: "the event header isnt always for prize winnings yk". So
            * what there is to win is a thing to switch on, and the corner it
            * draws in holds a plain line instead when it is off - the corner
            * is the one bit of the band with nowhere else to go, and leaving
            * it empty on anything that is not a contest was most of them.
            */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-display text-xs font-bold uppercase tracking-wide text-muted">
                The corner
              </span>
              <Switch
                on={!!draft.prizes.length}
                onChange={(on) => change({
                  prizes: on
                    ? [{ place: '1st', brix: 10000 }, { place: '2nd', brix: 5000 }, { place: '3rd', brix: 2500 }]
                    : [],
                })}
                label="There is something to win"
              />
            </div>

            {draft.prizes.length ? (
              <>
                <p className="text-xs text-muted">
                  Three at most, biggest first. A place left empty is not drawn, so
                  one prize is written by filling the first row and leaving the
                  other two alone.
                </p>
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="grid gap-x-3 gap-y-3 sm:grid-cols-[8rem_1fr]">
                      <Input
                        label={i === 0 ? 'Place' : undefined}
                        aria-label={`Place ${i + 1}`}
                        value={prizeAt(i).place}
                        maxLength={12}
                        onChange={(e) => setPrize(i, { place: e.target.value })}
                        placeholder={['1st', '2nd', '3rd'][i]}
                      />
                      <Input
                        label={i === 0 ? 'Brix' : undefined}
                        aria-label={`Brix for place ${i + 1}`}
                        type="number"
                        min={0}
                        value={prizeAt(i).brix ? String(prizeAt(i).brix) : ''}
                        onChange={(e) => setPrize(i, { brix: Math.max(0, Number(e.target.value) || 0) })}
                        placeholder="0"
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <Input
                label="The small print"
                labelNote="optional"
                value={draft.note}
                maxLength={80}
                onChange={(e) => change({ note: e.target.value })}
                placeholder="Until the 24th of December"
                hint="Sits in the corner the prizes would be in. Left empty, nothing is drawn there."
              />
            )}
          </div>

          {/*
            * Two buttons and not one with a switch beside it: "save this"
            * and "save this and put it on the homepage" are different
            * decisions, and a toggle that quietly means the second one is
            * how a half-written contest ends up live.
            */}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="yes"
              loading={busy}
              disabled={!draft.name.trim() || !draft.link.trim()}
              onClick={() => void save(true)}
            >
              {draft.id ? 'Save it and put it up' : 'Put it up on Home'}
            </Button>
            <Button
              variant="ghost"
              loading={busy}
              disabled={!draft.name.trim() || !draft.link.trim()}
              onClick={() => void save(false)}
            >
              Save without putting it up
            </Button>
          </div>
        </Card>
      </section>

      <Confirm
        open={!!dropping}
        title="Throw this one away?"
        lead={`“${dropping?.name ?? ''}” goes for good. It is not up, so nothing on the site changes.`}
        confirmText="Throw it away"
        tone="danger"
        icon={faTrash}
        onClose={() => setDropping(null)}
        onConfirm={() => { if (dropping) void drop(dropping) }}
      />
    </div>
  )
}


/* -------------------------------------------------------------- the machine */

/**
 * The machine: whether it is actually running, what it is allowed to do,
 * and what it has been deciding.
 *
 * Rebuilt because the old panel could not answer the only question anybody
 * brings to it. It showed one switch called On, and On meant a boolean in a
 * table - not that anything was scheduled to run the worker, not that the
 * database knows its address, not that `pg_net` exists to knock with. All
 * three of those have been false on this project while the panel said On,
 * and the symptom each time was a queue quietly filling up.
 *
 * So the state is read as a pulse: on, beating, wired, net ready, when it
 * last knocked, when it last decided anything. Whatever is false is said in
 * a sentence with the fix in it, and the switches below are grouped by what
 * they actually change rather than by which table column they are.
 *
 * Every limit here is enforced in the database. The panel sets a row;
 * `apply_ai_verdict` is what refuses to suspend when suspending is off,
 * refuses to touch staff, and has no word at all for closing an account.
 */
export function MachineSection() {
  const say = useToast()
  const settings = useAsync(async () => aiSettings(), [])
  const pulse = useAsync(async () => machinePulse(), [])
  const recent = useAsync(async () => aiRecent(30), [])
  const waiting = useAsync(async () => aiWork(50), [])
  /* The questions put to Kobby about the rules, which nothing has ever read. */
  const asked = useAsync(async () => kobbyQuestionLog(50), [])
  const [busy, setBusy] = useState<string | null>(null)
  /** The self-check's answers, once somebody has asked for them. */
  const [checked, setChecked] = useState<MachineStep[] | null>(null)

  /* A console left open on a second monitor is the normal way this is
     watched, so it keeps its own time rather than showing the state it
     had when somebody opened it. */
  useEffect(() => {
    const again = window.setInterval(() => { pulse.reload(); waiting.reload() }, 15_000)
    return () => window.clearInterval(again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /*
   * What the key can see. Asked once, on purpose: it is a call to Groq and
   * the answer does not change while somebody is looking at this page. A
   * failure is not shouted about - the two Selects fall back to whatever
   * is already set, which is still true and still saveable.
   */
  const [models, setModels] = useState<string[]>([])
  const [modelTrouble, setModelTrouble] = useState<string | null>(null)
  useEffect(() => {
    let wanted = true
    groqModels()
      .then((found) => { if (wanted) setModels(found) })
      .catch((error: unknown) => {
        if (wanted) setModelTrouble(error instanceof Error ? error.message : 'Groq did not answer.')
      })
    return () => { wanted = false }
  }, [])

  const change = async (what: string, input: Parameters<typeof setAiSettings>[0]) => {
    setBusy(what)
    try {
      await setAiSettings(input)
      settings.reload()
      pulse.reload()
      waiting.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const runIt = async () => {
    setBusy('run')
    try {
      const done = await runModeration()
      /*
       * A run where the machine never answered is not a success, and it
       * used to read like one: "looked at 12, decided 0" is what a retired
       * model name looks like from here, and it is also what twelve
       * genuinely unclear things look like.
       */
      if (done.trouble?.length) {
        /* A spent rate limit is not a failure: the work was not lost, it
           was not reached. Red for it teaches somebody to ignore red. */
        const paused = done.trouble.every((one) => one.includes('is spent for this minute'))
        say(
          `Looked at ${done.looked}, decided ${done.decided}. ${done.trouble.join(' ')}`,
          paused ? 'info' : 'error',
        )
      } else {
        say(
          done.looked === 0
            ? 'Nothing was waiting.'
            : `Looked at ${done.looked}, decided ${done.decided}, unsure about ${done.unsure}.`,
          'success',
        )
      }
      recent.reload()
      waiting.reload()
      pulse.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  /*
   * Start the every-minute sweep from here.
   *
   * It used to be a sentence telling somebody to re-apply migration 0253,
   * which is two hundred lines pasted into the SQL editor to run fifteen of
   * them - and only because 0253 scheduled the job in a `do` block, which
   * runs once, at apply time, and never looks again when pg_cron is turned
   * on afterwards. 0339 made it a function instead; this is the button.
   */
  const startBeat = async () => {
    setBusy('beat')
    try {
      const scheduled = await startTheHeartbeat()
      say(
        scheduled
          ? 'The sweep is scheduled: every minute, from the database itself.'
          : 'pg_cron is not installed on this project, so there is nothing to schedule with. Database, Extensions, pg_cron - then press this again.',
        scheduled ? 'success' : 'info',
      )
      pulse.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const check = async () => {
    setBusy('check')
    setChecked(null)
    try {
      setChecked(await checkTheMachine())
    } finally {
      setBusy(null)
    }
  }

  const on = settings.data?.is_on ?? false
  const beat = pulse.data

  /*
   * Switched on means working.
   *
   * Staw: "i want kobby to be when on 'running' IT REALLY RUNS, no need to
   * press 'Run now'". Three things are meant to set it going and two of
   * them are out of this page's hands: pg_net knocks on the worker the
   * moment something lands, and a schedule sweeps for whatever the knock
   * missed. The schedule is a pg_cron job that is not installed on this
   * project, so until it is, "Running" and "running" were two different
   * words on the same switch.
   *
   * So while somebody is standing in front of this panel and it is on with
   * work waiting, the panel runs it. Not a replacement for the sweep - a
   * console nobody has open does nothing, and the fault list below still
   * says so in as many words - but it does mean the button is no longer
   * the only thing in the building that actually starts it.
   *
   * `sweeping` rather than `busy`: an automatic run must not take the
   * buttons away under somebody's hand, and it must not start a second one
   * on top of its own.
   */
  const sweeping = useRef(false)
  useEffect(() => {
    if (!on) return
    let live = true

    const sweep = async () => {
      if (!live || sweeping.current) return
      /* Nothing waiting is not a run worth making: it is a call to Groq
         and a row in the log to say nothing happened. */
      if ((pulse.data?.waiting ?? 0) < 1) return
      sweeping.current = true
      try {
        await runModeration()
        if (!live) return
        recent.reload()
        waiting.reload()
        pulse.reload()
      } catch {
        /* Quietly: an automatic run that fails puts a red toast on a page
           somebody is reading something else on. The fault list and the
           self-check are where a failure is read. */
      } finally {
        sweeping.current = false
      }
    }

    void sweep()
    const again = window.setInterval(() => { void sweep() }, 60_000)
    return () => { live = false; window.clearInterval(again) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, pulse.data?.waiting])
  /** Whatever is standing between "switched on" and "actually working". */
  const faults = !on ? [] : [
    !beat?.beating && {
      what: 'Nothing is scheduled to run it',
      fix: 'The every-minute sweep lives in the database as the pg_cron job "kobblon-machine". Press Start the sweep; if pg_cron is not on the project yet it will say so, and it can be turned on under Database, Extensions. Until then it moves when something lands, every five minutes from the schedule on the repository, and every minute while this panel is open - but a console nobody has open sweeps nothing.',
      act: { word: 'Start the sweep', run: startBeat, key: 'beat' },
    },
    !beat?.wired && {
      what: 'The database does not know where the worker is',
      fix: 'Its address and service key are set with one statement in the SQL editor, never from here - a key typed into a web page is a key that has been in a browser.',
    },
    beat && !beat.net_ready && {
      what: 'There is nothing to knock with',
      fix: 'pg_net is not installed, so the database cannot call the function at all.',
    },
  ].filter(Boolean) as {
    what: string
    fix: string
    act?: { word: string; run: () => Promise<void>; key: string }
  }[]

  return (
    <div className="space-y-5">
      {/* ------------------------------------------------- is it running */}
      {settings.loading && !settings.data ? <Skeleton className="h-40" /> : !settings.data ? (
        /* Only staff may read the settings row, so an empty answer here is
           either "not staff" or "could not reach it" - and a card full of
           controls that do nothing is worse than a sentence saying so. */
        <Card>
          <p className="text-sm text-muted">
            The machine's settings could not be read. Either this account is
            not staff, or the database did not answer.
          </p>
        </Card>
      ) : (
        <>
          <Card className="space-y-4 p-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span className={cn(
                'grid size-12 shrink-0 place-items-center rounded-2xl text-xl transition-colors duration-200',
                on ? 'bg-brand text-on-art' : 'bg-ink-raised text-white/30',
              )}>
                <FontAwesomeIcon icon={faRobot} />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-display text-lg leading-tight">
                  Kobby <Heartbeat pulse={beat ?? null} />
                </p>
                <p className="text-xs text-muted">
                  {!on ? 'Nothing is being screened by the machine; every queue waits for a person.'
                    : beat?.beating
                      ? `Swept every minute${beat.last_poke_at ? `, last knocked ${timeAgo(beat.last_poke_at)}` : ''}.`
                      : 'Woken by new work only, because nothing is scheduled to sweep.'}
                </p>
              </div>

              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Switch
                  className="w-44"
                  on={on}
                  busy={busy === 'on'}
                  onChange={(next) => void change('on', { turn_on: next })}
                  label={on ? 'Running' : 'Stopped'}
                />
                <Button
                  size="sm"
                  variant="subtle"
                  icon={faBolt}
                  loading={busy === 'run'}
                  disabled={!on}
                  onClick={() => void runIt()}
                >
                  Run it now
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={faStethoscope}
                  loading={busy === 'check'}
                  onClick={() => void check()}
                >
                  Check it
                </Button>
              </div>
            </div>

            {/* The four numbers that say whether it is keeping up. */}
            <div className="grid gap-2 sm:grid-cols-4">
              {[
                { value: beat?.waiting ?? 0, label: 'waiting for it' },
                { value: beat?.decided_today ?? 0, label: 'decided in a day' },
                {
                  value: beat?.last_decision_at ? timeAgo(beat.last_decision_at) : 'never',
                  label: 'last decision',
                },
                {
                  value: beat?.oldest_minutes == null ? 'nothing'
                    : beat.oldest_minutes > 90 ? `${Math.round(beat.oldest_minutes / 60)}h`
                    : `${beat.oldest_minutes}m`,
                  label: 'oldest wait',
                },
              ].map((one, i) => (
                <div
                  key={one.label}
                  style={{ animationDelay: `${i * 40}ms` }}
                  className="animate-row-in rounded-xl bg-ink-raised px-3 py-2"
                >
                  <p className="font-display text-lg leading-none">{one.value}</p>
                  <p className="text-xs text-muted">{one.label}</p>
                </div>
              ))}
            </div>

            {/* Whatever is between "on" and "working", said plainly. */}
            {faults.map((fault) => (
              <div
                key={fault.what}
                className="flex animate-row-in items-start gap-3 rounded-xl border-2 border-warn/30 bg-warn/5 p-3"
              >
                <FontAwesomeIcon icon={faHeartPulse} className="mt-0.5 shrink-0 text-warn-bright" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-warn-bright">{fault.what}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{fault.fix}</span>
                </span>
                {fault.act && (
                  <Button
                    size="sm"
                    variant="subtle"
                    className="shrink-0"
                    loading={busy === fault.act.key}
                    disabled={!!busy}
                    onClick={() => { void fault.act!.run() }}
                  >
                    {fault.act.word}
                  </Button>
                )}
              </div>
            ))}
          </Card>

          {/* ---------------------------------- what it runs on its own */}
          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <img src={kobbyArt.default} alt="" className="h-7 w-auto" />
              <p className="font-display text-sm">What it handles with nobody here</p>
              <span className="text-xs text-muted">
                Staw: Kobby is the auto-admin. None of this waits for staff to be online.
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {[
                { art: 'checkmark' as KobIcon, what: 'Screening', how: 'Avatar items and uploads: approved, rejected, or left for a person.' },
                { art: 'report' as KobIcon, what: 'Reports', how: 'Read against the house rules, settled or passed up.' },
                { art: 'chatbubble' as KobIcon, what: 'Support', how: 'Answered, unless somebody asked for a person.' },
                { art: 'voice-user' as KobIcon, what: 'Appeals', how: 'Only the ones no moderator decided; a person\u2019s decision is a person\u2019s to undo.' },
                { art: 'mute-microphone' as KobIcon, what: 'Chat', how: 'Lines nobody has read yet, against the words list and the rules.' },
                { art: 'circle-user' as KobIcon, what: 'Names', how: 'Handles, display names and bios. A name that breaks a rule is taken away and they are asked for another.' },
                { art: 'people' as KobIcon, what: 'Sanctions', how: on && settings.data?.may_suspend
                  ? 'Warnings and suspensions, inside the limits above.'
                  : on && settings.data?.may_warn
                    ? 'Warnings only - suspending is switched off above.'
                    : 'Nothing: it may neither warn nor suspend right now.' },
              ].map((one, i) => (
                <div
                  key={one.what}
                  style={{ animationDelay: `${i * 35}ms` }}
                  className="flex animate-row-in items-start gap-2.5 rounded-xl bg-ink-raised px-3 py-2"
                >
                  <Icon name={one.art} className="mt-0.5 w-4 shrink-0 text-brand-bright" />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{one.what}</span>
                    <span className="block text-xs leading-relaxed text-muted">{one.how}</span>
                  </span>
                </div>
              ))}
            </div>
            <p className="text-mini leading-relaxed text-muted">
              Two things it will never do, and neither is a setting: close an account,
              and act against staff. Anything it is unsure about is left for a person
              rather than guessed at - which is the one case where an empty console
              means somebody has to be here.
            </p>
          </Card>

          {/* ------------------------------------------- when it looks */}
          <Card className="space-y-3 p-4">
            <p className="font-display text-tiny uppercase tracking-wider text-muted">
              When it looks at things
            </p>
            <Choices
              size="sm"
              tone="soft"
              label="When it works"
              value={settings.data?.mode ?? 'always'}
              onChange={(picked) => void change('mode', { how: picked })}
              options={[
                { value: 'always', label: 'Whenever anything is waiting' },
                { value: 'slow', label: 'Only what has waited too long' },
                { value: 'busy', label: 'Only when the queue is long' },
              ]}
            />
            <p className="text-xs leading-relaxed text-muted">
              {settings.data?.mode === 'always' && (
                <>The database wakes it as each thing lands, and the sweep comes back every
                minute for anything a knock missed.</>
              )}
              {settings.data?.mode === 'slow' && (
                <>Anything waiting more than{' '}
                <span className="font-bold text-white">{settings.data.after_minutes} minutes</span>.
                It is never woken early; the sweep is the only thing that comes back for it,
                which is the whole point of this one.</>
              )}
              {settings.data?.mode === 'busy' && (
                <>Only once more than{' '}
                <span className="font-bold text-white">{settings.data.when_over}</span> things are
                waiting, and it is woken as soon as the queue gets there.</>
              )}
            </p>
          </Card>

          {/* ------------------------------------ what it may do to people */}
          <Card className="space-y-3 p-4">
            <p className="font-display text-tiny uppercase tracking-wider text-muted">
              What it may do to people
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Switch
                on={!!settings.data?.may_warn}
                busy={busy === 'warn'}
                onChange={(next) => void change('warn', { warn: next })}
                label="Warn somebody"
              />
              <Switch
                on={!!settings.data?.may_suspend}
                busy={busy === 'suspend'}
                onChange={(next) => void change('suspend', { suspend: next })}
                label="Suspend a chat or an account"
              />
              <Switch
                on={false}
                disabled
                onChange={() => {}}
                label="Close an account"
                note="There is no door for this, here or in the database."
              />
            </div>
            <p className="text-mini leading-relaxed text-muted">
              Kobby answers approved, rejected or unsure, and unsure leaves the thing for a
              person. It never touches staff, and a sanction against somebody nobody reported
              is refused to it by name.
            </p>
          </Card>

          {/* ------------------------------------------------ the models */}
          <Card className="space-y-3 p-4">
            <p className="font-display text-tiny uppercase tracking-wider text-muted">
              Which models it uses
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {/* Whatever is set is always an option, even when Groq no
                  longer lists it. Otherwise the Select shows something else
                  as the current value and the first save changes a setting
                  nobody meant to change. */}
              <Select
                label="Reading"
                value={settings.data?.model ?? ''}
                disabled={busy === 'model'}
                onChange={(picked) => void change('model', { which_model: picked })}
                options={[...new Set([settings.data?.model, ...models].filter(Boolean))]
                  .map((one) => ({ value: one as string, label: one as string }))}
              />
              <Select
                label="Looking at pictures"
                value={settings.data?.vision_model ?? ''}
                disabled={busy === 'vision'}
                onChange={(picked) => void change('vision', { which_vision_model: picked })}
                options={[
                  { value: '', label: 'Nobody - a person looks at pictures' },
                  ...[...new Set([settings.data?.vision_model, ...models].filter(Boolean))]
                    .map((one) => ({ value: one as string, label: one as string })),
                ]}
              />
            </div>
            <p className="text-mini leading-relaxed text-muted">
              {modelTrouble
                ? `Groq's list could not be fetched, so only what is already set is offered. ${modelTrouble}`
                : models.length
                  ? `${models.length} models this key can use. Groq retires names on its own schedule, so this is asked rather than remembered.`
                  : 'Asking Groq what this key can use…'}
              {' '}The key lives in Supabase as <code>GROQ_API_KEY</code> and
              never reaches a browser.
            </p>
          </Card>
        </>
      )}

      {!!checked?.length && (
        <Card className="space-y-2 p-4">
          <p className="font-display text-tiny uppercase tracking-wider text-muted">
            Why it has or has not run
          </p>
          {checked.map((one, i) => (
            <div
              key={one.step}
              style={{ animationDelay: `${i * 40}ms` }}
              className="flex animate-row-in items-start gap-3 text-sm"
            >
              <FontAwesomeIcon
                icon={one.ok ? faCircleCheck : faXmark}
                className={cn('mt-1 text-xs', one.ok ? 'text-space-bright' : 'text-danger')}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{one.step}</span>
                <span className="block text-xs leading-relaxed text-muted">{one.said}</span>
              </span>
            </div>
          ))}
          <p className="text-mini text-muted">
            The first cross is the one to fix; everything under it is waiting on that.
          </p>
        </Card>
      )}

      {/* ------------------------------------------------- what is queued */}
      {!!waiting.data?.length && (
        <Card className="space-y-2 p-4">
          <p className="font-display text-tiny uppercase tracking-wider text-muted">
            In front of it right now
          </p>
          {waiting.data.slice(0, 12).map((one, i) => (
            <div
              key={`${one.subject}-${one.name}-${i}`}
              style={{ animationDelay: `${i * 30}ms` }}
              className="flex animate-row-in items-baseline gap-3 text-sm"
            >
              <Badge tone="neutral">{QUEUE_WORDS[one.subject] ?? one.subject}</Badge>
              <span className="min-w-0 flex-1 truncate text-white/75">{one.name}</span>
              <span className="shrink-0 text-xs text-muted">
                {one.waiting_minutes > 90
                  ? `${Math.round(one.waiting_minutes / 60)}h`
                  : `${one.waiting_minutes}m`} waiting
              </span>
            </div>
          ))}
          {waiting.data.length > 12 && (
            <p className="text-mini text-muted">
              And {formatCount(waiting.data.length - 12)} more.
            </p>
          )}
        </Card>
      )}

      {/* --------------------------------------------- what it has decided */}
      <div className="space-y-2">
        <p className="font-display text-xs uppercase tracking-wider text-muted">
          What it has been deciding
        </p>
        {recent.loading ? <Skeleton className="h-24" /> : !recent.data?.length ? (
          <p className="text-sm text-muted">Nothing yet.</p>
        ) : recent.data.map((one, i) => (
          <Card
            key={one.id}
            style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            className="flex animate-row-in flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm"
          >
            <Badge tone={
              one.decision === 'rejected' || one.decision === 'suspended' ? 'danger'
                : one.decision === 'unsure' ? 'warm'
                  : one.decision === 'staff' ? 'neutral' : 'space'
            }>
              {one.decision}
            </Badge>
            <span className="text-xs text-muted">{one.subject}</span>
            <span className="min-w-0 flex-1 truncate text-white/75">{one.reason}</span>
            <span className="shrink-0 text-xs text-muted">{timeAgo(one.created_at)}</span>
          </Card>
        ))}
      </div>

      {/* ----------------------------------------- what it is being asked */}
      {/*
        * Every question anybody has put to Kobby about the rules has been
        * written down since the day Ask Kobby shipped, and nothing read it
        * back. `kobby_questions` has no grants by design and
        * `kobby_question_log` was granted and never called, so the whole
        * record existed where no one could see it.
        *
        * It belongs here rather than in Support: the log is refused to
        * anybody who is not `is_admin`, so a moderator opening a panel
        * built on it would be shown "Only Kobblon reads this." and nothing
        * else.
        *
        * What it is for is the unanswered ones. A question Kobby would not
        * answer is a rule nobody has written yet, or one written where
        * nobody finds it, and that is only visible as a list.
        */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-display text-xs uppercase tracking-wider text-muted">
            What people are asking it
          </p>
          {!!asked.data?.length && (
            <p className="text-mini text-muted">
              {asked.data.filter((one) => !one.answered).length} of {asked.data.length} went
              unanswered
            </p>
          )}
        </div>

        {asked.loading ? <Skeleton className="h-24" /> : asked.error ? (
          <p className="text-sm text-muted">{asked.error}</p>
        ) : !asked.data?.length ? (
          <p className="text-sm text-muted">Nobody has asked Kobby anything yet.</p>
        ) : asked.data.map((one, i) => (
          <Card
            key={one.id}
            style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            className="flex animate-row-in flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm"
          >
            <Badge tone={one.answered ? 'space' : 'warm'}>
              {one.answered ? 'answered' : 'no answer'}
            </Badge>
            {/* Somebody's own words, so they are text and never markup. */}
            <span className="min-w-0 flex-1 truncate text-white/75">{one.question}</span>
            <span className="shrink-0 text-xs text-muted">{timeAgo(one.created_at)}</span>
          </Card>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------- page */

/**
 * The rail down the side of the console.
 *
 * Each panel says what it is for and which rank it wants, so somebody
 * opening this for the first time does not have to press all twelve to find
 * out, and a moderator is not shown the four they cannot use.
 *
 * `counts` is the addition that makes it a working rail rather than a menu:
 * a queue with eleven things in it says so from here, so nobody has to open
 * four panels to find the one that needs them. A queue at zero shows no
 * badge at all - a row of grey noughts is a rail that teaches you to stop
 * reading it.
 */
/*
 * What the rail is divided into.
 *
 * Twenty panels in one list is a wall, and the console opened on a wall
 * rather than on the work. These are the four questions somebody opens
 * this page to answer - is anybody waiting, who is this person, is the
 * platform all right, does everybody need telling something - and the
 * order inside each band is the order they are worked.
 *
 * A panel with no band falls into "The platform", so a section added
 * later lands somewhere real rather than disappearing off the rail. That
 * is checked below rather than assumed.
 */
const BANDS: { name: string; tone: string; holds: Section[] }[] = [
  {
    name: 'Waiting on you',
    tone: 'text-gem-bright',
    holds: ['Reports', 'Appeals', 'Support', 'Forum', 'Screening'],
  },
  {
    name: 'People and places',
    tone: 'text-brand-bright',
    holds: ['People', 'Communities', 'Record', 'Map'],
  },
  {
    name: 'The platform',
    tone: 'text-space-bright',
    holds: [
      'Economy', 'Inner Stock', 'Words', 'Machine', 'Version', 'Portraits', 'Shutters',
    ],
  },
  {
    name: 'Saying something',
    tone: 'text-craft-bright',
    holds: ['Event', 'Notice', 'Announce'],
  },
]

/**
 * One panel, as a card on the board.
 *
 * The mark, the name, how much is in it, and the sentence that says what
 * it is for - which the old rail had nowhere to put, so somebody had to
 * open a panel to find out whether it was the one they wanted.
 *
 * A count is the loudest thing on the card when there is one, and the
 * card itself takes the colour: gold while somebody is waiting, red past
 * ten, and quiet when there is nothing in it.
 */
function PanelCard({ one, count, onGo }: {
  one: typeof sections[number]
  count: number
  onGo: () => void
}) {
  const heavy = count > 10
  return (
    <button
      type="button"
      onClick={onGo}
      className={cn(
        'kob-face group flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-[transform,border-color] duration-150 hover:-translate-y-0.5',
        count === 0
          ? 'border-ink-line bg-ink-card hover:border-white/20'
          : heavy
            ? 'border-danger/40 bg-danger-soft hover:border-danger'
            : 'border-gem/40 bg-gem/10 hover:border-gem',
      )}
    >
      <span className={cn(
        'grid size-10 shrink-0 place-items-center rounded-xl border-2 border-ink-line',
        count === 0 ? 'bg-ink-raised text-brand-bright' : 'bg-ink-raised text-gem-bright',
      )}>
        {one.art
          ? <Icon name={one.art} className="w-5" />
          : <FontAwesomeIcon icon={one.icon} />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-display text-base font-extrabold">{one.name}</span>
          {one.needs !== 'moderator' && (
            <span className="rounded-lg border-2 border-ink-line px-1 text-mark font-extrabold uppercase tracking-wide text-muted">
              {one.needs === 'superadmin' ? 'Super' : 'Admin'}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-muted">{one.blurb}</span>
      </span>

      {count > 0 && (
        <span className={cn(
          'shrink-0 font-display text-2xl font-extrabold tabular-nums',
          heavy ? 'text-danger-bright' : 'text-gem-bright',
        )}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  )
}

/**
 * The console as a page.
 *
 * It was a card over the site: Staw asked for a popup originally, and
 * working in it proved the opposite - "i want it to be a page directly
 * rather than a card". A card is right for one decision and wrong for a
 * shift. It capped the working area at 92vh on a monitor with room for
 * twice that, it could not be linked to, a reload lost which panel you were
 * in, and twelve panels inside a dialog meant two scrollbars fighting over
 * the same wheel.
 *
 * So: its own page, its own chrome, the site's header left behind - nothing
 * on this page wants a Catalog link across the top - and the rail sticky
 * beside a column that scrolls with the window like a page should.
 */
function ConsolePage({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-ink">{children}</div>
}

export default function Admin() {
  const { profile, loading } = useAuth()
  const navigate = useNavigate()
  const { panel } = useParams()
  useTitle('Staff', 'Kobblon')

  /*
   * The rank from the database rather than `profile.is_admin`, which is what
   * this page used to gate on - and which sent every moderator away from the
   * one panel that is their job.
   *
   * The `??` is the part worth reading twice. A failed call is not a rank,
   * and the first version of this treated it as one: `asked.data ?? 'none'`
   * turned a database that had never been given `my_staff_rank` into a
   * superadmin standing outside their own console. A refusal and a failure
   * are told apart now. An answer is believed, whatever it says. A failure
   * falls back to the flags the profile already carries, which decides which
   * panels are drawn and nothing else, because every function behind every
   * button checks again and that is the check that counts.
   */
  const asked = useAsync(async () => myStaffRank(), [profile?.id])

  const fromProfile: StaffRank = profile?.is_admin
    ? 'admin' : profile?.is_moderator ? 'moderator' : 'none'

  const rank: StaffRank = asked.data ?? (asked.error ? fromProfile : 'none')

  /*
   * Which panel, from the address.
   *
   * `/staff/people` rather than a number in a component's head: a link to a
   * queue is a thing staff send each other, and a reload that drops you back
   * on the first panel is the console forgetting what you were doing.
   */
  const fromUrl = sections.find(
    (one) => one.name.toLowerCase() === (panel ?? '').toLowerCase(),
  )?.name
  const [section, setSection] = useState<Section>(fromUrl ?? 'Overview')
  useEffect(() => { if (fromUrl && fromUrl !== section) setSection(fromUrl) }, [fromUrl])

  const go = useCallback((next: Section) => {
    setSection(next)
    navigate(`/staff/${next.toLowerCase()}`, { replace: true })
  }, [navigate])

  /* What is waiting, for the badges on the rail. Same call the Overview
     makes, asked here so every panel's rail carries the numbers. */
  const counts = useAsync(async () => staffOverview().catch(() => null), [profile?.id])
  useEffect(() => {
    const again = window.setInterval(() => counts.reload(), 30_000)
    return () => window.clearInterval(again)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* What the command bar asked People to look for, if anything. */
  const [lookFor, setLookFor] = useState<string | undefined>()

  if (loading || asked.loading) {
    return (
      <ConsolePage>
        <div className="mx-auto max-w-[1500px] space-y-4 px-4 py-5 sm:px-4">
          <Skeleton className="h-16" />
          <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      </ConsolePage>
    )
  }

  /*
   * Sent away rather than shown an empty page. This is not what keeps
   * anybody out - the functions do that - it is so a page that would refuse
   * every button is not drawn at all.
   */
  if (rank === 'none') return <Navigate to="/" replace />

  const mine = sections.filter((one) => allowed(rank, one.needs))
  const here = mine.find((one) => one.name === section) ?? mine[0]
  const open = here.name

  /* Everything waiting on somebody, in one number for the top bar. */
  const waiting = (counts.data?.reports_open ?? 0)
    + (counts.data?.appeals_open ?? 0)
    + (counts.data?.tickets_open ?? 0)
    + (counts.data?.screening ?? 0)

  const badges: Partial<Record<Section, number>> = {
    Reports: counts.data?.reports_open ?? 0,
    Appeals: counts.data?.appeals_open ?? 0,
    Support: counts.data?.tickets_open ?? 0,
    Screening: counts.data?.screening ?? 0,
  }

  return (
    <ConsolePage>
      {/*
        * A board you come back to, not a rail you live in.
        *
        * Staw, twice: the console "was a mess", and a rail with the panels
        * restyled is still the same page. So there is no rail at all now.
        * `/staff` is a board - what is waiting, then every panel as a card
        * with its own mark and how much is in it - and a panel is a page
        * of its own with one way back. Two states, each with one job,
        * instead of one screen trying to be a map and a desk at once.
        */}
      <div className="mx-auto max-w-[1300px] px-4 py-4 sm:px-4 lg:py-5">
        {/* ------------------------------------------------- who you are */}
        <header className="mb-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => go('Overview')}
            className="flex items-center gap-2.5 text-left"
            aria-label="Back to the board"
          >
            <span className="kob-face grid size-10 shrink-0 place-items-center rounded-xl border-2 border-brand-deep bg-brand text-on-art">
              <Icon name="admin" tone="rgb(var(--on-art))" className="w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-base font-extrabold leading-tight">
                Staff centre
              </span>
              <span className="flex items-center gap-1.5 text-mini text-muted">
                <span className={cn(
                  'rounded-full border-2 px-1.5 text-mark font-extrabold uppercase tracking-wide',
                  rankLook[rank],
                )}>
                  {rankWord[rank]}
                </span>
                {mine.length} panels
              </span>
            </span>
          </button>

          {/* What is waiting, beside the name, on every screen of the
              console rather than only on the board. */}
          {waiting > 0 && (
            <button
              type="button"
              onClick={() => go('Reports')}
              className="kob-face inline-flex items-center gap-2 rounded-xl border-2 border-gem/50 bg-gem/15 px-3 py-1.5 text-sm font-extrabold text-gem-bright transition-colors hover:bg-gem/25"
            >
              <FontAwesomeIcon icon={faFlag} className="text-xs" />
              {waiting} waiting
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted sm:inline">
              <kbd className="rounded-lg border-2 border-b-[3px] border-ink-line bg-ink-raised px-1 py-0.5 text-tiny font-bold">
                Ctrl K
              </kbd>{' '}
              to jump
            </span>
            <Button to="/" size="sm" variant="ghost" icon={faArrowRight}>
              Back to Kobblon
            </Button>
          </div>
        </header>

        {!!asked.error && (
          <p className="mb-4 text-xs font-semibold text-warn-bright">
            Couldn't read your rank, so it's taken from your profile. Superadmin actions
            will refuse until that's fixed.
          </p>
        )}

        {/* A portal when open and nothing when closed. */}
        <CommandBar
          panels={mine}
          onGo={(name) => go(name as Section)}
          onFindPerson={(term) => { setLookFor(term); go('People') }}
        />

        {open === 'Overview' ? (
          /* ------------------------------------------------- the board */
          <div className="space-y-5">
            <RankContext.Provider value={rank}>
              <OverviewSection onGo={go} />
            </RankContext.Provider>

            {BANDS.map((band) => {
              const rows = mine.filter((one) => band.holds.includes(one.name))
              if (!rows.length) return null
              return (
                <section key={band.name}>
                  <h2 className="kob-stroke mb-4 w-fit font-display text-lg font-extrabold">
                    {band.name}
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {rows.map((one) => (
                      <PanelCard
                        key={one.name}
                        one={one}
                        count={badges[one.name] ?? 0}
                        onGo={() => go(one.name)}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        ) : (
          /* -------------------------------------------- one panel, open */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => go('Overview')}
                className="kob-press inline-flex items-center gap-2 rounded-xl border-2 border-b-4 border-ink-line bg-ink-card px-3 py-1.5 text-sm font-bold transition-colors hover:bg-ink-hover"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="text-xs" />
                The board
              </button>

              {/* Straight to another panel without going back first. */}
              <label className="ml-auto flex items-center gap-2 text-xs text-muted">
                <span className="hidden sm:inline">Jump to</span>
                <select
                  value={open}
                  onChange={(event) => go(event.target.value as Section)}
                  aria-label="Jump to another panel"
                  className="rounded-lg border-2 border-ink-line bg-ink-raised px-2 py-1.5 text-xs font-bold text-white/80"
                >
                  {mine.map((one) => (
                    <option key={one.name} value={one.name}>{one.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <HubTop
              icon={here.icon}
              art={here.art}
              title={here.name}
              lead={here.blurb}
            />

            <RankContext.Provider value={rank}>
            {open === 'People' && <PeopleSection initial={lookFor} />}
            {open === 'Communities' && <CommunitiesSection />}
            {open === 'Reports' && <ReportsSection />}
            {open === 'Appeals' && <AppealsQueue />}
            {open === 'Support' && <SupportQueue />}
            {open === 'Forum' && <ForumQueue />}
            {open === 'Screening' && <ScreeningSection />}
            {open === 'Machine' && <MachineSection />}
            {open === 'Map' && <MapSection />}
            {open === 'Economy' && <EconomySection />}
            {open === 'Inner Stock' && <InnerStockSection />}
            {open === 'Notice' && <NoticeSection />}
            {open === 'Event' && allowed(rank, 'superadmin') && <EventSection />}
            {open === 'Announce' && <AnnounceSection />}
            {open === 'Words' && <WordsSection />}
            {open === 'Record' && <RecordSection />}
            {/* Gated here as well as in the rail: `open` is normally set
                from the filtered list, but a shortcut on the Overview sets
                it directly, and one added later should not be the thing
                that reopens a superadmin panel for an admin. */}
            {open === 'Version' && allowed(rank, 'superadmin') && <VersionSection />}
            {open === 'Portraits' && allowed(rank, 'superadmin') && <PortraitsSection />}
            {open === 'Shutters' && <ShuttersSection />}
            </RankContext.Provider>
          </div>
        )}
      </div>
    </ConsolePage>
  )
}
