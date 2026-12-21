import { Pages } from '@/components/ui/Pages'
import { usePaged } from '@/hooks/usePaged'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faCalendarDay, faLock, faComments, faBagShopping, faCalendarDays, faUsers, faHandshake,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { CommunityHeader } from '@/components/community/CommunityHeader'
import { CommunityWall } from '@/components/community/CommunityWall'
import { CommunityMembers } from '@/components/community/CommunityMembers'
import { AffiliateGrid } from '@/components/community/AffiliateGrid'
import { EventCard } from '@/components/community/EventCard'
import { Announcements } from '@/components/community/Announcements'
import { AssetTile } from '@/components/create/AssetTile'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { useTitle, useSocialCard } from '@/hooks/useTitle'
import {
  addressNow, cancelJoinRequest, communitySlugById, getCommunity, getCommunityOverview,
  joinCommunity, leaveCommunity,
  listCommunityAssets, listCommunityEvents, listRelations,
  setEventAttendance,
} from '@/lib/api'
import { supabase } from '@/lib/supabase'
import { communityLink } from '@/lib/links'
import { AdBanner } from '@/components/ads/AdBanner'
import { LiveEventBar } from '@/components/community/LiveEventBar'
import { Shop } from '@/components/catalog/Shop'
import { Folder } from '@/components/ui/Tabs'
import { Slab } from '@/components/ui/Slab'

const tabs = [
  { name: 'Wall', icon: faComments },
  { name: 'Shop', icon: faBagShopping, tone: 'space' },
  { name: 'Events', icon: faCalendarDays },
  { name: 'Members', icon: faUsers },
  { name: 'Affiliates', icon: faHandshake },
] as const
type Tab = (typeof tabs)[number]['name']

export default function CommunityPage() {
  const { slug: slugParam = '', id } = useParams()
  const navigate = useNavigate()

  const byId = useAsync(async () => (id ? communitySlugById(Number(id)) : null), [id])
  const slug = id ? byId.data ?? '' : slugParam
  const { profile } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('Wall')
  const [pending, setPending] = useState(false)
  const [reporting, setReporting] = useState(false)

  const community = useAsync(async () => (slug ? getCommunity(slug) : null), [slug])
  const group = community.data

  // The address says what the Community is called now, not what it was
  // called when somebody sent the link.
  useCanonicalPath(id && group?.content_id === Number(id) ? communityLink(group) : null)

  useEffect(() => {
    if (id || community.loading || group || !slug) return
    let live = true
    void addressNow('community', slug).then((now) => {
      if (live && now && now !== slug) navigate(`/c/${now}`, { replace: true })
    })
    return () => { live = false }
  }, [id, community.loading, group, slug, navigate])

  const rights = useAsync(
    async () => (group ? getCommunityOverview(group.id) : null),
    [group?.id, profile?.id],
  )
  const owner = useAsync(
    async () => {
      if (!group) return null
      const { data } = await supabase.from('profiles').select('username')
        .eq('id', group.owner_id).maybeSingle()
      return (data as { username: string } | null)?.username ?? null
    },
    [group?.owner_id],
  )
  /*
   * Three lists out of the one call, and the split is the database's.
   *
   * `is_over` is "its last moment has passed" and `just_over` is "and that
   * was within the day", both decided where the clock is. A cancelled event
   * is in none of them: it did not happen and is not going to.
   */
  const events = useAsync(
    async () => (group ? listCommunityEvents(group.id) : []),
    [group?.id],
  )

  const live = (events.data ?? []).filter((one) => !one.is_cancelled)
  /** Still to happen. */
  const coming = live.filter((one) => !one.is_over)
  /** Still on the About page: coming up, or finished within the day. */
  const onNow = live.filter((one) => !one.is_over || one.just_over)
  /** Been and gone, newest first. */
  const gone = live
    .filter((one) => one.is_over)
    .slice()
    .reverse()
  const store = useAsync(
    async () => (group ? listCommunityAssets(group.id) : []),
    [group?.id],
  )
  /* Less in front of you, same amount reachable: the density rule. */
  const pagedGone = usePaged(gone, 9)
  const pagedStore = usePaged(store.data ?? [], 20)

  const allies = useAsync(async () => (group ? listRelations(group.id, 'ally') : []), [group?.id])
  const enemies = useAsync(async () => (group ? listRelations(group.id, 'enemy') : []), [group?.id])

  useTitle(group?.name ?? 'Community')
  useSocialCard({
    title: group ? `${group.name} - Kobblon` : null,
    description: group?.description
      ?? (group ? `A Community on Kobblon with ${group.member_count} members.` : null),
    image: group?.icon_url ?? group?.banner_url ?? null,
  })

  // A name-only community link answers, then swaps itself for the numbered one.
  useEffect(() => {
    if (!id && group?.content_id) navigate(communityLink(group), { replace: true })
  }, [id, group?.content_id, navigate])

  const join = async () => {
    if (!group) return
    setPending(true)
    try {
      const result = await joinCommunity(group.id)
      toast(result === 'joined' ? 'You are in.' : 'Asked to join. They will let you know.', 'success')
      community.reload()
      rights.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    } finally {
      setPending(false)
    }
  }

  /** Taking back a request nobody has answered yet. */
  const unask = async () => {
    if (!group) return
    setPending(true)
    try {
      await cancelJoinRequest(group.id)
      toast('Taken back.', 'success')
      rights.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    } finally {
      setPending(false)
    }
  }

  const leave = async () => {
    if (!group || !profile) return
    try {
      await leaveCommunity(group.id, profile.id)
      toast('You left the Community.', 'info')
      community.reload()
      rights.reload()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    }
  }

  if (community.loading) {
    return <Page className="space-y-4"><Skeleton className="h-56 w-full" /></Page>
  }

  if (community.error) {
    return <Page><ErrorState message={community.error} onRetry={community.reload} /></Page>
  }

  if (!group) {
    return (
      <Page>
        <Card>
          <EmptyState
            mood="noResults"
            title="Nobody lives here!"
            body={`There is no community at "${slug}".`}
            action={<Button to="/communities">All communities</Button>}
          />
        </Card>
      </Page>
    )
  }

  /*
   * Closed by staff, and serving the two months before the data goes. The
   * row is readable for exactly this - one sentence, and nothing else on
   * the page, because everything else on it belongs to a Community that is
   * running and this one is not.
   */
  if (group.closed_at) {
    return (
      <Page width="narrow" className="py-6">
        <Card className="flex flex-col items-center gap-4 py-6 text-center">
          <span className="grid h-14 w-14 place-items-center kob-cut-lg border-2 border-ink-line bg-ink-raised text-xl text-muted">
            <Glyph icon={faLock} />
          </span>
          <h1 className="font-display text-2xl font-extrabold">
            This Community is locked
          </h1>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            A moderator closed it. The owner was told why.
          </p>
          <Button to="/communities" variant="subtle">All communities</Button>
        </Card>
      </Page>
    )
  }

  return (
    <>
      {/* Under the bar, on this page only, while something is on. */}
      <LiveEventBar communityId={group.id} />

      {/*
        * Two columns: who they are on the left, what they are doing on the
        * right. Staw, with a guild page beside ours: the identity, the join
        * and the numbers belong in one narrow rail you never scroll back to.
        */}
      <Page width="wide" className="grid items-start gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-[4.5rem]">
          <CommunityHeader
            group={group}
            rights={rights.data}
            ownerName={owner.data ?? undefined}
            pending={pending}
            onJoin={join}
            onUnask={unask}
            onLeave={leave}
            onReport={() => setReporting(true)}
          />
        </div>

        <div className="min-w-0 space-y-4">
          <Announcements communityId={group.id} rights={rights.data} />

          {/*
            * What is on, kept short here with the rest under its own tab.
            *
            * Staw: "when events are finished they still display in the about
            * part of the community but then disappears after a day and gets
            * stored into the past events in the events tab". So this is the
            * upcoming ones plus whatever ended within the day - an event
            * people turned up to yesterday evening is still the thing the
            * Community is talking about this morning.
            *
            * `is_over` and `just_over` are the database's answers, not this
            * page's. A clock comparison written here is a clock comparison
            * against the reader's machine, which is a different clock from
            * the one the event was set by.
            */}
          {!!onNow.length && (
            <Slab
              title="On soon"
              icon={faCalendarDay}
              aside={
                <button
                  onClick={() => setTab('Events')}
                  className="text-xs font-bold text-link hover:underline"
                >
                  All of them
                </button>
              }
            >
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {onNow.slice(0, 3).map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onJoin={async (going) => {
                      try {
                        await setEventAttendance(event.id, going)
                        events.reload()
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'That did not work.', 'error')
                      }
                    }}
                  />
                ))}
              </div>
            </Slab>
          )}

          <Folder
            label="Which part of this Community"
            bodyClassName="p-3.5"
            value={tab}
            onChange={setTab}
            options={tabs.map((one) => ({
              value: one.name, label: one.name, icon: one.icon,
              tone: 'tone' in one ? one.tone : undefined,
            }))}
          >
            {tab === 'Wall' && (
              <CommunityWall communityId={group.id} rights={rights.data} bare />
            )}

            {tab === 'Events' && (
              <div className="space-y-5">
                {events.loading && <Skeleton className="h-40" />}

                {!events.loading && !events.data?.length && (
                  <EmptyState
                    mood="noResults"
                    title="Nothing on yet!"
                    body={
                      rights.data?.can_manage_community
                        ? 'Pop something in the calendar and everybody sees it here.'
                        : `${group.name} has not announced anything.`
                    }
                    action={
                      rights.data?.can_manage_community
                        ? <Button to={`/c/${group.slug}/configure?section=Events`}>Make an event</Button>
                        : undefined
                    }
                  />
                )}

                {!!coming.length && (
                  <section className="space-y-2.5">
                    <h3 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
                      Coming up
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {coming.map((event) => (
                        <EventCard
                          key={event.id}
                          event={event}
                          onJoin={async (going) => {
                            try {
                              await setEventAttendance(event.id, going)
                              events.reload()
                            } catch (err) {
                              toast(err instanceof Error ? err.message : 'That did not work.', 'error')
                            }
                          }}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Everything that has been and gone, kept rather than
                    dropped: a Community with nothing behind it looks like one
                    nothing has ever happened in. Newest first, which is the
                    opposite order from what is coming. */}
                {/* Paged: what is coming is short and stays whole, what
                    has been is a year of events and was the wall. */}
                {!!gone.length && (
                  <section className="space-y-2.5">
                    <h3 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
                      Been and gone
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {pagedGone.slice.map((event) => (
                        <EventCard key={event.id} event={event} past />
                      ))}
                    </div>
                    {pagedGone.pages > 1 && (
                      <div className="flex justify-center pt-1">
                        <Pages
                          page={pagedGone.page}
                          pages={pagedGone.pages}
                          onGo={pagedGone.go}
                          size="sm"
                          label="Pages of past events"
                        />
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {tab === 'Members' && (
              <CommunityMembers
                communityId={group.id}
                ownerId={group.owner_id}
                rights={rights.data}
                onChanged={() => { community.reload(); rights.reload() }}
              />
            )}

            {/*
              * What the Community sells, under its own name, with whatever
              * it has made beneath it. A Community with a shop is a shop,
              * and burying it behind the member list is hiding the front
              * door.
              */}
            {tab === 'Shop' && (
              <div className="space-y-5">
                <Shop
                  owner={{ community: group.id }}
                  who={group.name}
                  handle={group.slug}
                  isMine={!!rights.data?.can_manage_community}
                />

                {!!store.data?.length && (
                  <section className="space-y-2.5">
                    <h3 className="font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
                      Made by {group.name}
                    </h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                      {pagedStore.slice.map((item) => <AssetTile key={item.id} item={item} />)}
                    </div>
                    {pagedStore.pages > 1 && (
                      <div className="flex justify-center pt-1">
                        <Pages
                          page={pagedStore.page}
                          pages={pagedStore.pages}
                          onGo={pagedStore.go}
                          size="sm"
                          label="Pages of what they made"
                        />
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}

            {tab === 'Affiliates' && (
              <div className="space-y-4">
                <AffiliateGrid
                  title="Allies"
                  relations={allies.data}
                  loading={allies.loading}
                  empty="No allies yet!"
                />
                <AffiliateGrid
                  title="Enemies"
                  relations={enemies.data}
                  loading={enemies.loading}
                  empty="Nobody has been declared an enemy."
                />
              </div>
            )}
          </Folder>

          <AdBanner size="banner" quiet />
        </div>
      </Page>

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="profile"
        targetId={group.owner_id}
        targetName={group.name}
      />
    </>
  )
}
