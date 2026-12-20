import { Link } from 'react-router-dom'
import { faCheck, faGavel, faUserMinus, faXmark } from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/States'
import { Tooltip } from '@/components/ui/Tooltip'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { useAsync } from '@/hooks/useAsync'
import { usePaged } from '@/hooks/usePaged'
import { Pages } from '@/components/ui/Pages'
import { Slab } from '@/components/ui/Slab'
import { formatCount } from '@/lib/format'
import {
  answerJoinRequest, listCommunityRanks, listCommunityRequests, listCommunityRoster,
  removeMember, setMemberRank,
} from '@/lib/api'
import { timeAgo } from '@/lib/format'
import type { CommunityOverview } from '@/types/db'
import { avatarOf, nameOf } from '@/lib/avatars'
import { useAuth } from '@/hooks/useAuth'
import { profileLink } from '@/lib/links'
import { NameMarks } from '@/components/brand/Verified'
import { LivePresenceLabel } from '@/components/ui/PersonAvatar'
import { useWhereabouts } from '@/hooks/usePresenceStore'
import { useThoughts } from '@/hooks/useThoughtStore'

export function CommunityMembers({
  communityId, ownerId, rights, onChanged,
}: {
  communityId: string
  ownerId: string
  rights: CommunityOverview | null
  onChanged: () => void
}) {
  const toast = useToast()
  const { profile: me } = useAuth()
  const roster = useAsync(() => listCommunityRoster(communityId), [communityId])
  const ranks = useAsync(() => listCommunityRanks(communityId), [communityId])
  const requests = useAsync(
    async () => (rights?.can_manage_members ? listCommunityRequests(communityId) : []),
    [communityId, rights?.can_manage_members],
  )

  const guard = async (run: () => Promise<void>) => {
    try {
      await run()
      roster.reload()
      requests.reload()
      onChanged()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    }
  }

  const paged = usePaged(roster.data, 24)

  /* What the members are thinking, for the line under each name. */
  useThoughts(roster.data ?? [])
  /* And where they are, which the channel cannot see for anybody in
     the Launcher. */
  useWhereabouts(roster.data ?? [])

  return (
    <div className="space-y-4">
      {rights?.can_manage_members && !!requests.data?.length && (
        <section>
          <h3 className="mb-3 font-display text-lg font-extrabold">
            Waiting to join ({requests.data.length})
          </h3>
          <Card className="overflow-hidden">
            <ul>
              {requests.data.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center gap-3 border-b border-ink-line/70 px-4 py-3 last:border-0"
                >
                  <Avatar src={avatarOf(person)} personId={person.id} name={nameOf(person)} size="md" />
                  <div className="min-w-0 flex-1">
                    <Link to={profileLink(person)} className="block truncate font-bold hover:underline">
                      {nameOf(person)}
                    </Link>
                    <p className="text-xs text-muted">asked {timeAgo(person.created_at)}</p>
                  </div>
                  <Button
                    size="sm"
                    icon={faCheck}
                    onClick={() => guard(() => answerJoinRequest(communityId, person.id, true))}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={faXmark}
                    aria-label={`Decline ${nameOf(person)}`}
                    onClick={() => guard(() => answerJoinRequest(communityId, person.id, false))}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      <Slab
        title="Members"
        ours="people"
        flush
        aside={(
          <span className="text-tiny font-bold text-muted">
            {formatCount(paged.total)}
          </span>
        )}
      >
        {roster.loading && (
          <div className="grid grid-cols-3 gap-3 p-3.5 sm:grid-cols-4 lg:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="aspect-[3/4]" />)}
          </div>
        )}

        {!roster.loading && !roster.data?.length && (
          <p className="px-3 py-8 text-center text-sm text-muted">
            Nobody here yet. Go and invite somebody!
          </p>
        )}

        {/*
          * A wall of faces, not a list of rows.
          *
          * Staw pointed at a roster laid out as a grid with the pages
          * underneath: "i want profile pictures like we have right now but
          * i want that layout design". So the member is their face, their
          * name and their rank, and everything a manager can do to them is
          * on the tile rather than in a column beside it.
          */}
        {!!paged.slice.length && (
          <div className="grid grid-cols-3 gap-3 p-3.5 sm:grid-cols-4 lg:grid-cols-6">
            {paged.slice.map((member) => (
              <div
                key={member.id}
                className="group relative flex flex-col items-center gap-2 kob-cut border-2 border-ink-line bg-ink-raised p-3 text-center transition-colors hover:border-brand/60"
              >
                <Link to={profileLink(member)} aria-label={nameOf(member)}>
                  <Avatar src={avatarOf(member)} personId={member.id} name={nameOf(member)} size="lg" />
                </Link>

                <div className="min-w-0 w-full">
                  <Link
                    to={profileLink(member)}
                    className="flex items-center justify-center gap-1 truncate text-sm font-bold hover:underline"
                  >
                    <span className="truncate">{nameOf(member)}</span>
                    <NameMarks person={member} className="text-xs" />
                  </Link>
                  <LivePresenceLabel person={member} />
                </div>

                {rights?.can_manage_ranks && member.id !== ownerId && member.id !== me?.id ? (
                  <Select
                    label={`Rank for ${member.display_name}`}
                    value={member.rank_id ?? ''}
                    onChange={(next) => guard(() => setMemberRank(communityId, member.id, next))}
                    className="w-full"
                    options={(ranks.data ?? []).map((rank) => ({
                      value: rank.id,
                      label: rank.name,
                      note: String(rank.rank),
                    }))}
                  />
                ) : (
                  member.rank_name && <Badge tone="brand">{member.rank_name}</Badge>
                )}

                {rights?.can_manage_members && member.id !== ownerId && (
                  <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Tooltip label="Remove from the Community" side="top">
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={faUserMinus}
                        aria-label={`Remove ${member.display_name}`}
                        onClick={() => guard(() => removeMember(communityId, member.id))}
                      />
                    </Tooltip>
                    <Tooltip label="Remove and ban" side="top">
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={faGavel}
                        aria-label={`Ban ${member.display_name}`}
                        onClick={() => guard(() => removeMember(communityId, member.id, true))}
                      />
                    </Tooltip>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {paged.pages > 1 && (
          <div className="flex justify-center border-t-2 border-ink-line p-2.5">
            <Pages page={paged.page} pages={paged.pages} onGo={paged.go} label="Members" />
          </div>
        )}
      </Slab>
    </div>
  )
}
