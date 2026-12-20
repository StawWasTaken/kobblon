import { useState } from 'react'
import { Linkify } from '@/components/ui/Linkify'
import {
  faGear, faRightFromBracket, faLink, faFlag, faUserPlus, faClock,
  faStar, faStarHalfStroke,
} from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Slab } from '@/components/ui/Slab'
import { By } from '@/components/brand/By'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Emblem } from '@/components/community/Emblem'
import type { Community, CommunityOverview } from '@/types/db'
import { Verified } from '@/components/brand/Verified'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/components/ui/Toast'
import { setPrimaryCommunity } from '@/lib/api'

/**
 * Everything about a Community that is not a tab, as the page's left rail.
 *
 * It used to be a wide banner across the top with the tabs under it, which
 * cost the first screen to a picture and pushed the Community's own words
 * below the fold. Staw, with the guild page beside ours: *"i want something
 * similar in terms of ideas"* - the idea being that who this is, how to get
 * in, what they say about themselves and the numbers all live in one narrow
 * column you never have to scroll back up to, and the whole right side is
 * what the Community is actually doing.
 *
 * So the cover is a strip at the top of that column rather than the page's
 * sky, and the join is under the name where a person looking at the name is
 * already pointing.
 */
export function CommunityHeader({
  group, rights, ownerName, pending, onJoin, onUnask, onLeave, onReport,
}: {
  group: Community
  rights?: CommunityOverview | null
  ownerName?: string
  pending?: boolean
  onJoin?: () => void
  /** Taking back a request to join that nobody has answered. */
  onUnask?: () => void
  onLeave?: () => void
  onReport?: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)
  const { profile, refreshProfile } = useAuth()
  const toast = useToast()

  const isMember = Boolean(rights?.my_rank_id)

  /*
   * The one somebody puts at the front of their profile.
   *
   * Staw: "on communities in the more button we can click on a button to
   * make the community primary which displays it as your main community on
   * your profile and in your communities sidebar". Only one at a time, so
   * picking a second does not need the first taken off first - the function
   * simply writes the new one over it. Pressing it on the one that is
   * already there takes it off, which is what a person expects of a thing
   * that is either on or not.
   */
  const isMain = profile?.primary_community === group.id

  const makeMain = async () => {
    try {
      await setPrimaryCommunity(isMain ? null : group.id)
      await refreshProfile()
      toast(
        isMain
          ? `${group.name} is no longer your main Community.`
          : `${group.name} is your main Community now.`,
        'success',
      )
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That did not work.', 'error')
    }
  }

  const description = group.description ?? ''
  /*
   * Long enough to hide is not a character count on its own. Staw's own
   * Community describes itself in nine short lines that come to under two
   * hundred characters, so the count said "short" and the page ran ten lines
   * deep before the tabs. Either measure being over is enough.
   */
  const long = description.length > 260 || description.split('\n').length > 6

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard access can be refused; the address bar still has it.
    }
  }

  /* Two digits on the year: the cell is a third of a 19rem rail, and
     "Apr 2025" came out as "Apr 20…". */
  const since = new Date(group.created_at).toLocaleDateString(undefined, {
    month: 'short', year: '2-digit',
  })

  return (
    /*
      * One box, not three.
      *
      * Staw: "a layout that concentrates lots in a sort of stylish way".
      * The rail was an identity card, then a Description box, then a
      * Statistics box, each with its own strip and its own border, so a
      * Community with four facts about it filled a screen. The cover, the
      * name, the way in, the numbers and the words are one card now, with
      * rules between them rather than gaps.
      */
    <aside>
      <Slab flush>
        {/*
          * The cover, and the emblem standing on it.
          *
          * Staw: "i still dont like the design of a singular community
          * page". The card was a column of blocks each the same weight -
          * a thin cover, a small emblem beside the name, two rows of
          * chips, a button row - so nothing in it was the thing you
          * looked at first. The cover is twice the height, the emblem is
          * twice the size and hangs off it, and the name is on its own
          * line under them. That is one composition instead of five
          * stacked rows.
          */}
        <div className="relative">
          {group.banner_url ? (
            <div className="relative h-32 overflow-hidden">
              <img src={group.banner_url} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-ink-card via-ink-card/30 to-transparent" />
            </div>
          ) : (
            /* No stock picture: the Community's own blue, and the emblem
               still has something to stand on. */
            <div className="relative h-24 overflow-hidden bg-brand/20">
              <span className="absolute inset-0 bg-gradient-to-t from-ink-card to-transparent" />
            </div>
          )}

          <div className="px-3.5 pb-3.5">
            <Emblem
              src={group.icon_url}
              name={group.name}
              rounded="kob-cut"
              className="-mt-10 h-20 w-20 border-2 border-ink-line text-xl"
            />

            <h1 className="mt-2.5 flex flex-wrap items-center gap-1.5 font-display text-xl font-extrabold leading-tight">
              <span className="break-words">{group.name}</span>
              {group.is_verified && <Verified className="text-base" />}
            </h1>
            {ownerName && (
              <By person={{ username: ownerName }} className="mt-0.5 text-xs" />
            )}

            {/* One row of small chips, wrapping only when it has to. */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Badge tone={group.join_policy === 'approval' ? 'warm' : 'neutral'}>
                {group.join_policy === 'approval' ? 'Ask to get in' : 'Open to all'}
              </Badge>
              {rights?.my_rank_name && <Badge tone="brand">{rights.my_rank_name}</Badge>}
              {isMain && <Badge tone="neutral">My main</Badge>}
            </div>
          </div>
        </div>

        <div className="border-t-2 border-ink-line p-3.5">
          <div className="flex items-center gap-2">
            {isMember ? (
              <Button variant="subtle" className="flex-1" to={`/c/${group.slug}/configure`}
                icon={faGear}
                disabled={!rights?.can_manage_community}
              >
                {rights?.can_manage_community ? 'Configure' : "You're in!"}
              </Button>
            ) : rights?.is_banned ? (
              <Badge tone="warm">Banned</Badge>
            ) : rights?.has_requested ? (
              /*
               * Yours to take back. It was a dead button that said
               * "Requested" and did nothing, which leaves somebody who
               * changed their mind with no way to say so - Staw: "add that
               * we can cancel your own request to join a community".
               */
              <Button variant="subtle" className="flex-1" icon={faClock} loading={pending} onClick={onUnask}>
                Asked! Take it back
              </Button>
            ) : (
              <Button className="flex-1" icon={faUserPlus} loading={pending} onClick={onJoin}>
                {group.join_policy === 'approval' ? 'Ask to join' : 'Join'}
              </Button>
            )}

            <Menu
              label="More"
              trigger={<MoreButton />}
              items={[
                ...(rights?.can_manage_community
                  ? [{ label: 'Configure Community', icon: faGear, to: `/c/${group.slug}/configure` }]
                  : []),
                ...(isMember
                  ? [{
                      label: isMain ? 'Remove as my main' : 'Make this my main',
                      icon: isMain ? faStarHalfStroke : faStar,
                      onSelect: () => void makeMain(),
                    }]
                  : []),
                { label: copied ? 'Link copied' : 'Copy link', icon: faLink, onSelect: copyLink },
                ...(isMember && onLeave
                  ? [{
                      label: 'Leave Community', icon: faRightFromBracket,
                      separated: true, danger: true, onSelect: onLeave,
                    }]
                  : []),
                ...(onReport
                  ? [{
                      label: 'Report abuse', icon: faFlag,
                      separated: !isMember, danger: true, onSelect: onReport,
                    }]
                  : []),
              ]}
            />
          </div>
        </div>

        {/* The numbers, as a band of three cells across the card. */}
        <div className="flex border-t-2 border-ink-line">
          <Tally label="Members" value={formatCount(group.member_count)} />
          <Tally label="Funds" value={formatCount(group.funds)} />
          <Tally label="Since" value={since} />
        </div>

        {description && (
          <div className="border-t-2 border-ink-line p-3.5">
            <p
              className={cn(
                'whitespace-pre-wrap break-words text-sm leading-relaxed text-white/70',
                !expanded && long && 'line-clamp-5',
              )}
            >
              <Linkify>{description}</Linkify>
            </p>
            {long && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="mt-1.5 text-xs font-bold text-link hover:underline"
              >
                {expanded ? 'Less' : 'More'}
              </button>
            )}
          </div>
        )}
      </Slab>
    </aside>
  )
}

/** One cell of the band across the card: the number, then what it counts. */
function Tally({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 flex-1 border-ink-line px-3 py-2.5 text-center [&+&]:border-l-2">
      <p className="truncate font-display text-base font-extrabold tabular-nums">{value}</p>
      <p className="truncate text-mini font-extrabold uppercase tracking-wide text-muted">{label}</p>
    </div>
  )
}

