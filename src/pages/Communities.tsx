import { Picture } from '@/components/brand/Picture'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  faUsers, faSeedling, faPlus, faLayerGroup, faCircleCheck, faUserGroup,
  faMagnifyingGlass,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { BrowseRail, BrowseFrame } from '@/components/browse/BrowseRail'
import type { RailItem } from '@/components/browse/BrowseRail'
import { Pages } from '@/components/ui/Pages'
import { usePaged } from '@/hooks/usePaged'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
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

  const paged = usePaged(shown, 24)

  return (
    /*
      * A rail down the left, the grid beside it, the pages under it.
      *
      * Staw, with a guild directory beside ours: *"i want the layout more
      * something like that"*. Tabs over a grid pushed the grid down and
      * read as somebody else's page, so the ways of looking went into the
      * rail every browsing page here already wears, and the advert went to
      * the foot of it instead of cutting across the cards.
      */
    <Page width="wide" className="space-y-4">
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

      <BrowseFrame
        rail={
          <BrowseRail
            label="How to look through the Communities"
            heading="Communities"
            items={items}
            value={shelf}
            onChange={setShelf}
            foot={<AdBanner size="box" quiet />}
          />
        }
      >
        {/*
          * A heading, not a box.
          *
          * The grid sat inside a `Slab` inside `BrowseFrame`, so every
          * card had three borders around it before the page edge. One
          * line over the grid says the same thing and gives the cards
          * the room back.
          */}
        <div>
          {/*
            * The count, and no heading.
            *
            * The heading here said "The biggest" while the open tab
            * two centimetres to its left also said "The biggest". The
            * tab is the heading: that is what the folder shape is for,
            * and saying it twice is the page explaining itself.
            */}
          <div className="mb-3 flex items-baseline justify-end gap-3">
            <span className="text-tiny font-bold text-muted">
              {all.loading
                ? 'Looking…'
                : debounced
                  ? `${formatCount(paged.total)} for "${debounced}"`
                  : formatCount(paged.total)}
            </span>
          </div>
          {all.loading && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <Skeleton key={i} className="h-[9.5rem] kob-cut" />
              ))}
            </div>
          )}

          {all.error && (
            <div className="p-3.5">
              <ErrorState message={all.error} onRetry={all.reload} />
            </div>
          )}

          {!all.loading && !all.error && !shown.length && (
            <div className="p-3.5">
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
            </div>
          )}

          {!all.loading && !!paged.slice.length && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {paged.slice.map((community: Community) => (
                <CommunityTile
                  key={community.id}
                  community={community}
                  joined={mineIds.has(community.id)}
                />
              ))}
            </div>
          )}

          {/* The pages row the rest of the site uses, across the foot. */}
          {paged.pages > 1 && (
            <div className="flex justify-center border-t-2 border-ink-line p-2.5">
              <Pages
                page={paged.page}
                pages={paged.pages}
                onGo={paged.go}
                label="Communities"
              />
            </div>
          )}
        </div>

        {/* A phone has no rail to hang the advert off. */}
        <div className="mt-4 lg:hidden">
          <AdBanner size="banner" quiet />
        </div>
      </BrowseFrame>
    </Page>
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
            className="h-full w-full object-cover"
          />
        ) : (
          /*
            * Nothing, where there is nothing.
            *
            * A Community with no banner used to get a blue wash across
            * the whole band, so twelve of them read as twelve blue
            * slabs and the page was one colour. Staw: too many effects,
            * and it does not fit the rest of the site. The emblem
            * carries the colour; the band stays dark.
            */
          <span aria-hidden="true" className="absolute inset-0 bg-ink-raised" />
        )}
        {community.banner_url && (
          <span className="absolute inset-0 bg-gradient-to-t from-ink-card to-transparent" />
        )}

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
            {/* Two lines before it gives up. At one line the grid was
                full of "Cooki3's Kobv..." and "The Avatar crea...", and
                a name you cannot read does the card's one job badly. */}
            <span className="flex items-start gap-1.5">
              <span className="line-clamp-2 text-sm font-bold leading-tight">{community.name}</span>
              {community.is_verified && <Verified className="mt-0.5 shrink-0 text-xs" />}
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
