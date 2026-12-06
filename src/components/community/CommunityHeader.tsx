import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faGear, faRightFromBracket, faLink, faFlag, faUserPlus, faClock,
  faStar, faStarHalfStroke, faAlignLeft, faChartSimple, faCrown,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Slab, SlabRow } from '@/components/ui/Slab'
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

  const since = new Date(group.created_at).toLocaleDateString(undefined, {
    month: 'short', year: 'numeric',
  })

  return (
    <aside className="space-y-3">
      <Slab flush>
        {/*
          * The cover, where a Community has one. No stock picture and no
          * reserved gap when it does not: the card simply starts at the
          * emblem, which is Staw's rule from the old header and still right.
          */}
        {group.banner_url && (
          <div className="relative h-24 overflow-hidden border-b-2 border-ink-line">
            <img src={group.banner_url} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink-card/80 to-transparent" />
          </div>
        )}

        <div className="p-3.5">
          <div className="flex items-start gap-3">
            <Emblem
              src={group.icon_url}
              name={group.name}
              rounded="kob-cut"
              className={cn('h-16 w-16 shrink-0 text-lg', group.banner_url && '-mt-9 border-2 border-ink-line')}
            />
            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-1.5 font-display text-lg font-extrabold leading-tight">
                <span className="break-words">{group.name}</span>
                {group.is_verified && <Verified className="text-base" />}
              </h1>
              {ownerName && (
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/60">
                  <Glyph icon={faCrown} className="text-mini text-brand-bright" />
                  <Link to={`/u/${ownerName}`} className="truncate font-semibold hover:underline">
                    {ownerName}
                  </Link>
                </p>
              )}
            </div>
          </div>

          {(isMember || rights?.my_rank_name) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {rights?.my_rank_name && <Badge tone="brand">{rights.my_rank_name}</Badge>}
              {isMain && <Badge tone="neutral">My main</Badge>}
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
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
      </Slab>

      {description && (
        <Slab title="Description" icon={faAlignLeft}>
          <p
            className={cn(
              'whitespace-pre-wrap break-words text-sm leading-relaxed text-white/70',
              !expanded && long && 'line-clamp-6',
            )}
          >
            {description}
          </p>
          {long && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-1.5 text-xs font-bold text-link hover:underline"
            >
              {expanded ? 'See less' : 'See more'}
            </button>
          )}
        </Slab>
      )}

      <Slab title="Statistics" icon={faChartSimple} flush>
        <Stat label="Join type">
          <Badge tone={group.join_policy === 'approval' ? 'warm' : 'brand'}>
            {group.join_policy === 'approval' ? 'Approval' : 'Public'}
          </Badge>
        </Stat>
        <Stat label="Members">{formatCount(group.member_count)}</Stat>
        <Stat label="Vault">{formatCount(group.funds)}</Stat>
        <Stat label="Around since">{since}</Stat>
      </Slab>
    </aside>
  )
}

/** One line of the statistics box: the name, then the number at the end. */
function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <SlabRow>
      <span className="text-sm text-muted">{label}</span>
      <span className="ml-auto text-sm font-extrabold text-white">{children}</span>
    </SlabRow>
  )
}
