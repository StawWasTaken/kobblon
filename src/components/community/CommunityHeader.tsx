import { useState } from 'react'
import { Linkify } from '@/components/ui/Linkify'
import {
  faGear, faRightFromBracket, faLink, faFlag, faUserPlus, faClock,
  faStar, faStarHalfStroke, faAlignLeft, faChartSimple,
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

  /* Spelled out in the Statistics box, where there is room for it. */
  const sinceLong = new Date(group.created_at).toLocaleDateString(undefined, {
    month: 'long', year: 'numeric',
  })

  const menu = (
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
  )

  return (
    /*
     * Three boxes down a narrow column: who this is and the way in, then
     * what they say about themselves, then the numbers.
     *
     * Staw, with a guild page beside ours: *"same thing for the community
     * side card thingy (ofc i dont want the same words and names, just for
     * the frames layout)"*. So the identity card carries the cover, the
     * emblem over it, the name, the leader line and one wide way in, and
     * the words and the numbers each get their own named box under it.
     * Everything was in one box before, which read as a list.
     */
    <aside className="space-y-4">
      <Slab flush>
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

          {/* The menu sits on the cover so the way in gets the whole width. */}
          <div className="absolute right-2 top-2">{menu}</div>

          <div className="px-3.5 pb-3.5 text-center">
            <Emblem
              src={group.icon_url}
              name={group.name}
              rounded="kob-cut"
              className="-mt-12 mx-auto h-24 w-24 border-2 border-ink-line text-2xl"
            />

            <h1 className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 font-display text-xl font-extrabold leading-tight">
              <span className="break-words">{group.name}</span>
              {group.is_verified && <Verified className="text-base" />}
            </h1>
            {ownerName && (
              <div className="mt-1 flex items-center justify-center gap-1.5 text-xs">
                <span className="font-extrabold uppercase tracking-wide text-muted">Leader</span>
                <By person={{ username: ownerName }} word="" />
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              <Badge tone={group.join_policy === 'approval' ? 'warm' : 'neutral'}>
                {group.join_policy === 'approval' ? 'Ask to get in' : 'Open to all'}
              </Badge>
              {rights?.my_rank_name && <Badge tone="brand">{rights.my_rank_name}</Badge>}
              {isMain && <Badge tone="neutral">My main</Badge>}
            </div>
          </div>
        </div>

        {/* One wide way in, across the bottom of the card. */}
        <div className="border-t-2 border-ink-line p-3.5">
          {isMember ? (
            <Button variant="subtle" className="w-full" to={`/c/${group.slug}/configure`}
              icon={faGear}
              disabled={!rights?.can_manage_community}
            >
              {rights?.can_manage_community ? 'Configure' : "You're in!"}
            </Button>
          ) : rights?.is_banned ? (
            <Badge tone="warm">Banned</Badge>
          ) : rights?.has_requested ? (
            <Button variant="subtle" className="w-full" icon={faClock} loading={pending} onClick={onUnask}>
              Asked! Take it back
            </Button>
          ) : (
            <Button className="w-full" icon={faUserPlus} loading={pending} onClick={onJoin}>
              {group.join_policy === 'approval' ? 'Ask to join' : 'Join'}
            </Button>
          )}
        </div>
      </Slab>

      {description && (
        <Slab title="Description" icon={faAlignLeft}>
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
        </Slab>
      )}

      <Slab title="Statistics" icon={faChartSimple} flush>
        <dl className="divide-y-2 divide-ink-line">
          <Fact label="Members" value={formatCount(group.member_count)} />
          <Fact label="Funds" value={`${formatCount(group.funds)} Brix`} />
          <Fact label="Getting in" value={group.join_policy === 'approval' ? 'By ask' : 'Open'} />
          <Fact label="Made" value={sinceLong} />
        </dl>
      </Slab>
    </aside>
  )
}

/** One label-and-number row of the Statistics box. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <dt className="truncate text-xs font-extrabold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="truncate font-display text-sm font-extrabold tabular-nums">{value}</dd>
    </div>
  )
}
