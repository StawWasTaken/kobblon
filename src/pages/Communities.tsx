import { Picture } from '@/components/brand/Picture'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  faUsers, faSeedling, faPlus, faLayerGroup, faCircleCheck, faUserGroup,
  faMagnifyingGlass,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import type { RailItem } from '@/components/browse/BrowseRail'
import { PageHeader } from '@/components/ui/PageHeader'
import { Slab } from '@/components/ui/Slab'
import { Folder } from '@/components/ui/Tabs'
import { Input } from '@/components/ui/Input'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { Verified } from '@/components/brand/Verified'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { listCommunities, listMemberCommunities } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { communityLink } from '@/lib/links'
import type { Community } from '@/types/db'
import { useTitle } from '@/hooks/useTitle'
import { useNewCommunity } from '@/components/community/NewCommunityDialog'
import { AdBanner } from '@/components/ads/AdBanner'

/*
 * Communities, put in order.
 *
 * What was wrong with it, in Staw's words: "the biggest" cards are three
 * different heights because the description sets them, and "just started" is
 * a second list of the same communities in a different shape. Both are the
 * same mistake - the page had two sections where it had one list, so the
 * same Community appeared twice on one screen wearing two different cards,
 * and whichever one you had just looked at, the other one looked like a bug.
 *
 * So there is one list and one card now, and the rail says which way you are
 * looking at it. A way of sorting is not a section: it does not deserve its
 * own heading, its own card shape and its own copy of the thing being
 * sorted.
 */

type Shelf = 'biggest' | 'new' | 'verified' | 'mine'

export default function Communities() {
  useTitle('Communities')
  const openNew = useNewCommunity()
  const { profile } = useAuth()
  const [params, setParams] = useSearchParams()
  const [term, setTerm] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(term)
  const [shelf, setShelf] = useState<Shelf>('biggest')

  // The search lives in the address, so the bar at the top of the site can
  // hand a search over to this page and a result can be linked to.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(term)
      setParams(term ? { q: term } : {}, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [term, setParams])

  // /communities/new used to be a page of its own; it now lands here and
  // opens the popup, so a link somebody kept still does what they expect.
  useEffect(() => {
    if (params.get('new') === null) return
    openNew()
    setParams((now) => {
      const next = new URLSearchParams(now)
      next.delete('new')
      return next
    }, { replace: true })
  }, [params, openNew, setParams])

  const all = useAsync(() => listCommunities(debounced), [debounced])

  /*
   * The ones you are in, asked for separately because membership is not on
   * the browse row. Asked once rather than when the shelf is opened: the
   * rail shows the count, and a count that appears only after you press the
   * thing it is counting is no use for deciding whether to press it.
   */
  const mine = useAsync(
    async () => (profile && !profile.is_guest ? listMemberCommunities(profile.id) : []),
    [profile?.id, profile?.is_guest],
  )

  const found = all.data ?? []
  const mineIds = useMemo(
    () => new Set((mine.data ?? []).map((one) => one.id)),
    [mine.data],
  )

  /*
   * One list, sorted four ways. Nothing here slices the list down to six and
   * calls it a section - the page shows what it found, in the order you
   * asked for, which is the only honest thing a directory can do.
   */
  const shown = useMemo(() => {
    const rows = [...found]
    if (shelf === 'mine') {
      return rows.filter((one) => mineIds.has(one.id))
        .sort((a, b) => b.member_count - a.member_count)
    }
    if (shelf === 'verified') {
      return rows.filter((one) => one.is_verified)
        .sort((a, b) => b.member_count - a.member_count)
    }
    if (shelf === 'new') {
      return rows.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    }
    return rows.sort((a, b) => b.member_count - a.member_count)
  }, [found, shelf, mineIds])

  const items: RailItem<Shelf>[] = [
    {
      value: 'biggest',
      label: 'The biggest',
      icon: faLayerGroup,
      count: all.loading ? null : found.length,
    },
    {
      value: 'new',
      label: 'Just started',
      icon: faSeedling,
      count: all.loading ? null : found.length,
    },
    {
      value: 'verified',
      label: 'Verified',
      icon: faCircleCheck,
      count: all.loading ? null : found.filter((one) => one.is_verified).length,
    },
    ...(profile && !profile.is_guest
      ? [{
        value: 'mine' as const,
        label: 'Yours',
        icon: faUserGroup,
        count: mine.loading ? null : (mine.data?.length ?? 0),
      }]
      : []),
  ]

  return (
    <Page width="wide" className="space-y-3">
      {/*
        * A new shape, and what it is made of.
        *
        * Staw almost hates this page, and looking at it says why: a hero
        * band, a rail down the left taking a quarter of the width, a
        * heading floating over the grid, and three enormous cards a row
        * with an empty cover on each. It is one row of header with the
        * search in it, a band of three numbers, and the folder tabs the
        * rest of the site switches with. The grid has the whole width and
        * the cards are the size of a Community rather than the size of a
        * poster.
        */}
      <PageHeader
        tone="line"
        icon={faUsers}
        title="Communities"
        lead="Go and find your people!"
        /* The search first, then the one thing you do from here. */
        actions={
          <>
            <div className="w-full sm:w-[16rem]">
              <Input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search every Community"
                icon={faMagnifyingGlass}
              />
            </div>
            <Button onClick={openNew} icon={faPlus}>Make one</Button>
          </>
        }
      />

      <Slab flush bodyClassName="flex flex-wrap divide-y-2 divide-ink-line sm:divide-y-0">
        <Tally icon={faLayerGroup} value={formatCount(found.length)} label="Communities" />
        <Tally
          icon={faCircleCheck}
          value={formatCount(found.filter((one) => one.is_verified).length)}
          label="verified"
        />
        <Tally icon={faUserGroup} value={formatCount(mine.data?.length ?? 0)} label="yours" />
      </Slab>

      <Folder
        label="How to look through the Communities"
        value={shelf}
        onChange={setShelf}
        bodyClassName="p-3.5"
        options={items.map((one) => ({
          value: one.value,
          label: one.count == null ? one.label : `${one.label} ${formatCount(one.count)}`,
          icon: one.icon,
        }))}
        /* Only while it is saying something the tabs do not: the chosen
           tab already prints its own name and its own count. */
        aside={
          all.loading || debounced ? (
            <span className="hidden text-tiny font-bold text-muted sm:inline">
              {all.loading ? 'Looking…' : `${formatCount(shown.length)} for "${debounced}"`}
            </span>
          ) : undefined
        }
      >
        {all.loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} className="h-[9.5rem] kob-cut" />
            ))}
          </div>
        )}

        {all.error && <ErrorState message={all.error} onRetry={all.reload} />}

        {!all.loading && !all.error && !shown.length && (
          <EmptyState
            mood="noResults"
            title={
              debounced
                ? 'Kobby could not find anything'
                : shelf === 'mine'
                  ? 'Not in one yet!'
                  : shelf === 'verified'
                    ? 'None verified yet'
                    : 'No Communities yet'
            }
            body={
              debounced
                ? `Nothing matches "${debounced}".`
                : shelf === 'mine'
                  ? 'Join one and it turns up here. Or start your own!'
                  : shelf === 'verified'
                    ? 'Verification is for Communities a lot of people are in.'
                    : 'Start the first one and people can join it.'
            }
            action={
              debounced
                ? <Button variant="subtle" onClick={() => setTerm('')}>Clear the search</Button>
                : shelf === 'biggest' || shelf === 'mine'
                  ? <Button onClick={openNew} icon={faPlus}>Make one</Button>
                  : <Button variant="subtle" onClick={() => setShelf('biggest')}>
                    Everything
                  </Button>
            }
          />
        )}

        {!all.loading && !!shown.length && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {shown.map((community) => (
              <CommunityTile
                key={community.id}
                community={community}
                joined={mineIds.has(community.id)}
              />
            ))}
          </div>
        )}
      </Folder>

      {/* The one slot, under the grid rather than cut into the middle of
          it or hidden in a rail nobody has on a phone. */}
      <AdBanner size="banner" quiet />
    </Page>
  )
}

/** One cell of the band across the top. */
function Tally({ icon, value, label }: {
  icon: typeof faUsers
  value: string
  label: string
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 border-ink-line px-3.5 py-2.5 sm:border-l-2 sm:first:border-l-0">
      <Glyph icon={icon} className="shrink-0 text-sm text-brand-bright" />
      <span className="min-w-0">
        <span className="block font-display text-lg font-extrabold leading-none tabular-nums">
          {value}
        </span>
        <span className="block truncate text-tiny font-bold uppercase tracking-wide text-muted">
          {label}
        </span>
      </span>
    </div>
  )
}

/**
 * One Community, the same size whatever it says about itself.
 *
 * The cover was a hundred pixels of empty blue on most of them and the
 * description had two lines of room whether or not it said anything, so
 * nine Communities filled three screens. A strip of cover, the emblem over
 * it, the name, the count and one line of what they say.
 */
function CommunityTile({ community, joined }: {
  community: Community
  joined?: boolean
}) {
  return (
    <Link
      to={communityLink(community)}
      className="group relative flex flex-col overflow-hidden kob-cut border-2 border-ink-line bg-ink-card transition-colors hover:border-brand/60"
    >
      <div className="relative h-14 shrink-0 overflow-hidden bg-media">
        {community.banner_url ? (
          <img
            src={community.banner_url}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <span aria-hidden="true" className="absolute inset-0 bg-brand/25" />
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-ink-card via-ink-card/30 to-transparent" />

        {joined && (
          <span className="absolute right-2 top-2 rounded-lg bg-ink/75 px-1.5 py-0.5 text-mini font-extrabold uppercase tracking-wide text-space-bright backdrop-blur">
            Joined
          </span>
        )}
      </div>

      <div className="relative z-10 flex flex-1 flex-col gap-1.5 px-3 pb-3">
        <div className="flex items-start gap-2.5">
          <span className="-mt-5 grid h-11 w-11 shrink-0 place-items-center overflow-hidden kob-cut bg-brand-deep font-display text-sm font-extrabold ring-2 ring-ink-card">
            <Picture src={community.icon_url} alt={community.name} className="h-full w-full" />
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-bold">{community.name}</span>
              {community.is_verified && <Verified className="text-xs" />}
            </span>
            <span className="block text-xs text-muted">
              {formatCount(community.member_count)}{' '}
              {community.member_count === 1 ? 'member' : 'members'}
            </span>
          </span>
        </div>

        {/* One line, so a Community that says nothing and one that says
            plenty make the same card. */}
        <span className="line-clamp-1 text-xs text-white/55">
          {community.description || 'No description yet.'}
        </span>
      </div>
    </Link>
  )
}
