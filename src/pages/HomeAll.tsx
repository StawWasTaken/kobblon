import { useParams } from 'react-router-dom'
import { Page } from '@/components/layout/AppShell'
import { BackLink } from '@/components/ui/BackLink'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { Button } from '@/components/ui/Button'
import { WorldTile } from '@/components/worlds/Shelf'
import { ClipCard } from '@/components/clips/ClipCard'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  clipPoster, clipsFromFriends, listFavouriteWorlds, listRecentlyPlayedWorlds,
  listWorlds, myWorlds,
} from '@/lib/api'

/**
 * One home shelf, all of it, on a page of its own.
 *
 * Staw: "for the 'all of them' or for the arrow u click next to the
 * subtitles, it must lead to actually a new page (with ontop ofc the
 * 'back to homepage') to see all of each (except for discover it leads u
 * to the discover page)".
 *
 * A shelf holds a dozen and slides; this holds sixty and wraps. Same
 * tiles, same readers, one more row of them - the page does not invent a
 * second way to draw a World.
 */
const SHELVES = {
  played: {
    title: 'Where you left off!',
    lead: 'Everything you have been in lately.',
    mine: true,
  },
  saved: {
    title: 'You kept these!',
    lead: 'The Worlds you favourited.',
    mine: true,
  },
  yours: {
    title: 'Yours to tinker with!',
    lead: 'Every World you have built.',
    mine: true,
  },
  busy: {
    title: 'Being played right now!',
    lead: 'The busiest Worlds on Kobblon.',
    mine: false,
  },
  clips: {
    title: 'Your friends made these!',
    lead: 'Clips and pictures from people you know.',
    mine: true,
  },
} as const

type Which = keyof typeof SHELVES

export default function HomeAll() {
  const { what = '' } = useParams()
  const { profile } = useAuth()
  const which = (what in SHELVES ? what : null) as Which | null
  const shelf = which ? SHELVES[which] : null

  useTitle(shelf?.title ?? 'Home')

  const worlds = useAsync(async () => {
    if (!which || which === 'clips') return []
    if (which === 'played') return profile ? listRecentlyPlayedWorlds(60) : []
    if (which === 'saved') return profile ? listFavouriteWorlds(profile.id) : []
    if (which === 'yours') return profile ? myWorlds() : []
    return listWorlds({ sort: 'trending', limit: 60 })
  }, [which, profile?.id])

  const clips = useAsync(
    async () => (which === 'clips' && profile ? clipsFromFriends(60) : []),
    [which, profile?.id],
  )

  if (!shelf) {
    return (
      <Page>
        <EmptyState
          title="No such shelf!"
          body="That one is not on the home page. Have a look at what is!"
          action={<Button to="/">Back to the homepage</Button>}
        />
      </Page>
    )
  }

  const loading = which === 'clips' ? clips.loading : worlds.loading
  const empty = which === 'clips' ? !clips.data?.length : !worlds.data?.length

  return (
    <Page className="space-y-4">
      <BackLink to="/">Back to the homepage</BackLink>
      <PageHeader tone="line" title={shelf.title} lead={shelf.lead} />

      {loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="aspect-square rounded-2xl" />
          ))}
        </div>
      )}

      {!loading && empty && (
        <EmptyState
          mood="noResults"
          title="Nothing here yet!"
          body={shelf.mine && !profile
            ? 'Log in and this fills up with your own things.'
            : 'Go and play something. It turns up here!'}
          action={<Button to="/discover">Discover a World</Button>}
        />
      )}

      {which === 'clips' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clips.data?.map((clip) => (
            <ClipCard key={clip.id} clip={clip} poster={clipPoster(clip)} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {worlds.data?.map((world) => <WorldTile key={world.id} world={world} />)}
        </div>
      )}
    </Page>
  )
}
