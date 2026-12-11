import { nameOf } from '@/lib/avatars'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  faUserPlus, faCheck, faUser, faBolt, faSeedling,
  faArrowDownAZ, faUserGroup, faUsers, faComment,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { BrowseHero } from '@/components/browse/BrowseHero'
import { BrowseRail, BrowseFrame, BrowseHeading } from '@/components/browse/BrowseRail'
import type { RailItem } from '@/components/browse/BrowseRail'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { Pages } from '@/components/ui/Pages'
import { useTitle } from '@/hooks/useTitle'
import { listPeople, peopleList, sendFriendRequest, startConversation } from '@/lib/api'
import { useThoughts } from '@/hooks/useThoughtStore'
import { useChatDock } from '@/components/chat/ChatDock'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { usePersonActions } from '@/components/social/personActions'
import type { PeopleSort } from '@/lib/api'
import { profileLink } from '@/lib/links'
import { formatCount } from '@/lib/format'
import type { Profile } from '@/types/db'
import { AdBanner } from '@/components/ads/AdBanner'
import { PersonCard } from '@/components/social/PersonCard'
import { useWhereabouts } from '@/hooks/usePresenceStore'

/*
 * People, put in order.
 *
 * Staw, on what was wrong with it: "a grid of cards with an advert cut into
 * the middle of it, and every card the same weight whether it is you, a
 * friend or a stranger."
 *
 * Both fixed here, and they are the same fix twice - the page had no idea
 * who it was showing you. The advert is out of the grid and at the foot of
 * the rail; your own card is a strip above the grid rather than the
 * fourteenth tile in it; and a friend's card says so and offers the thing
 * you actually do with a friend, which is write to them, instead of offering
 * to befriend somebody you already befriended.
 */

type Shelf = PeopleSort | 'friends'

const SHELVES: { value: Shelf; label: string; icon: typeof faBolt }[] = [
  { value: 'active', label: 'Around now', icon: faBolt },
  { value: 'new', label: 'Newest', icon: faSeedling },
  { value: 'name', label: 'A to Z', icon: faArrowDownAZ },
]

export default function People() {
  useTitle('People')
  const { profile } = useAuth()
  const toast = useToast()
  const { openConversation } = useChatDock()

  const [params, setParams] = useSearchParams()
  const [term, setTerm] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(term)
  const [shelf, setShelf] = useState<Shelf>('active')
  const [sent, setSent] = useState<string[]>([])

  // The words live in the address, so the bar at the top of the site hands
  // its search straight to this page and a search can be linked to.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(term)
      setParams(term ? { q: term } : {}, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [term, setParams])

  const sort: PeopleSort = shelf === 'friends' ? 'active' : shelf

  /*
   * Paged on the server, unlike the Library's grids: this one is a query
   * against every account on Kobblon rather than a list already in hand,
   * so it fetches the page it is showing and nothing else. The page is
   * reset by the search and the sort being in the same dependency list -
   * a new search on page four would otherwise land on an empty grid.
   */
  const [page, setPage] = useState(0)
  useEffect(() => { setPage(0) }, [debounced, sort])

  const people = useAsync(
    () => listPeople({ search: debounced, sort, limit: 48, page }),
    [debounced, sort, page],
  )

  /*
   * Who you are already friends with, so a card can weigh itself. Asked
   * once for the page rather than per card: forty-eight cards each asking
   * about one person is forty-eight requests to answer a question one
   * request answers.
   */
  /* What the people on this page are thinking, asked once for the lot. */
  useThoughts(people.data?.people ?? [])

  const friends = useAsync(
    async () => (profile && !profile.is_guest ? peopleList(profile.id, 'friends') : []),
    [profile?.id, profile?.is_guest],
  )

  const friendIds = useMemo(
    () => new Set((friends.data ?? []).map((one) => one.id)),
    [friends.data],
  )

  const add = async (person: Profile) => {
    if (!profile) return
    try {
      await sendFriendRequest(profile.id, person.id)
      setSent((all) => [...all, person.id])
      toast(`Friend request sent to ${nameOf(person)}.`, 'success')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'That did not send.'
      toast(
        message.includes('row-level security')
          ? 'Guests cannot add friends. Make an account and you can.'
          : message.includes('duplicate')
            ? 'You already asked this person.'
            : message,
        'error',
      )
    }
  }

  const actions = usePersonActions(() => people.reload())

  /*
   * Writing to a friend opens the chat dock, the way the friend list's hover
   * card does. Not a link to /inbox with a username on it: no such address
   * exists, and a button that goes nowhere is the fake functionality the
   * ethos rules out.
   */
  const chat = async (person: Profile) => {
    try {
      openConversation(await startConversation(person.id))
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not open that chat.', 'error')
    }
  }

  const menuFor = (person: Profile) => (
    <Menu
      label={`Options for ${nameOf(person)}`}
      trigger={
        <MoreButton variant="ghost" size="sm" />
      }
      items={[
        { label: 'Open profile', icon: faUser, to: profileLink(person) },
        ...actions.itemsFor(person, {}),
      ]}
    />
  )

  const found = people.data?.people ?? []

  /*
   * You are in the grid, as a card like everybody else's.
   *
   * It went the other way for a round: your card was lifted out into a wide
   * banner above the grid, on the argument that a tile you can do nothing
   * with is a tile wasted. Staw, looking at that banner: "in people i want
   * the self-view to be amongst the other people but seen as yourself ofc,
   * but like everyone else". He is right, and the argument was wrong about
   * what the page is - People is everybody on Kobblon, and a page of
   * everybody that puts you in a different shape at the top is a page that
   * says you are not one of them.
   *
   * So: the same `PersonCard`, first in the list so it is where you look,
   * wearing "You" where a friend wears "Friend", and with your own profile
   * where the Message and Add buttons are - because those two are the only
   * things on the card that cannot be done to yourself.
   *
   * Not on the friends shelf. "Your friends" is a list of other people by
   * definition, and you are not on it.
   */
  const others = useMemo(() => {
    if (shelf === 'friends') {
      return found.filter((one) => one.id !== profile?.id && friendIds.has(one.id))
    }
    const me = profile ? found.find((one) => one.id === profile.id) ?? null : null
    const rest = found.filter((one) => one.id !== profile?.id)
    return me ? [me, ...rest] : rest
  }, [found, profile?.id, shelf, friendIds])

  /* Where the people on this grid are, asked once for the grid. Without
     it the card can only say whether somebody had a tab open. */
  useWhereabouts(others)

  const items: RailItem<Shelf>[] = [
    /* No count on the three sorts: it would be the length of whatever is
       on screen printed three times, true of one of them. "Your friends" is
       a real number of its own, so it keeps one. */
    ...SHELVES.map((one) => ({
      value: one.value,
      label: one.label,
      icon: one.icon,
    })),
    ...(profile && !profile.is_guest
      ? [{
        value: 'friends' as const,
        label: 'Your friends',
        icon: faUserGroup,
        count: friends.loading ? null : (friends.data?.length ?? 0),
      }]
      : []),
  ]

  const heading = debounced
    ? 'Results'
    : shelf === 'friends'
      ? 'Your friends'
      : shelf === 'new'
        ? 'Newest here'
        : shelf === 'name'
          ? 'Everybody, A to Z'
          : 'Around now'

  return (
    <Page width="wide" className="space-y-4">
      <BrowseHero
        title="People"
        lead="Everybody who is here. Go say hello!"
        icon={faUsers}
        value={term}
        onChange={setTerm}
        placeholder="Search everybody"
      />

      <BrowseFrame
        rail={
          <BrowseRail
            label="How to look through the people"
            items={items}
            value={shelf}
            onChange={setShelf}
            foot={<AdBanner size="tall" quiet />}
          />
        }
      >
        <BrowseHeading
          title={heading}
          note={
            people.loading
              ? 'Looking…'
              : debounced
                ? `${formatCount(others.length)} for "${debounced}"`
                : `${formatCount(others.length)} ${others.length === 1 ? 'person' : 'people'}`
          }
        />

        {people.loading && (
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-[7.5rem] rounded-2xl" />
            ))}
          </div>
        )}

        {people.error && <ErrorState message={people.error} onRetry={people.reload} />}

        {!people.loading && !people.error && !others.length && (
          <Card className="p-4">
            <EmptyState
              mood="noResults"
              title={
                shelf === 'friends'
                  ? 'Nobody yet!'
                  : 'Kobby could not find anybody'
              }
              body={
                debounced
                  ? `Nothing matches "${debounced}".`
                  : shelf === 'friends'
                    ? 'Ask somebody on this page. They show up here the second they say yes!'
                    : 'Nobody to show yet. Give it a minute!'
              }
              action={
                debounced
                  ? <Button variant="subtle" onClick={() => setTerm('')}>Clear the search</Button>
                  : shelf === 'friends'
                    ? <Button variant="subtle" onClick={() => setShelf('active')}>
                      Everybody
                    </Button>
                    : undefined
              }
            />
          </Card>
        )}

        {!people.loading && !!others.length && (
          <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {others.map((person) => {
              const mine = person.id === profile?.id
              const friend = friendIds.has(person.id)
              const asked = sent.includes(person.id)
              return (
                <PersonCard
                  key={person.id}
                  person={person}
                  square
                  bio
                  friend={friend}
                  mine={mine}
                  /* No menu on your own card: every item on it - report,
                     block, add - is a thing you do about somebody else. */
                  menu={mine ? undefined : menuFor(person)}
                  tag={mine ? (
                    <span className="text-mini font-extrabold uppercase tracking-wide text-brand-bright">
                      You
                    </span>
                  ) : friend ? (
                    <span className="text-mini font-extrabold uppercase tracking-wide text-space-bright">
                      Friend
                    </span>
                  ) : undefined}
                  actions={
                    <>
                      {mine ? (
                        <Button size="sm" variant="subtle" icon={faUser} to={profileLink(person)}>
                          Your profile
                        </Button>
                      ) : friend ? (
                        <Button size="sm" variant="subtle" icon={faComment} onClick={() => chat(person)}>
                          Message
                        </Button>
                      ) : (
                        /* Offering to befriend somebody who is already your
                           friend is the kind of control that teaches people
                           not to read the buttons. */
                        <Button
                          size="sm"
                          variant={asked ? 'subtle' : 'primary'}
                          icon={asked ? faCheck : faUserPlus}
                          disabled={asked}
                          onClick={() => add(person)}
                        >
                          {asked ? 'Sent' : 'Add'}
                        </Button>
                      )}
                      {!mine && (
                        <Button size="sm" variant="ghost" to={profileLink(person)}>Profile</Button>
                      )}
                    </>
                  }
                />
              )
            })}
          </ul>
        )}

        {/* No total: counting every account that matches three `ilike`s
            is a scan to draw a number nobody reads, so the row is the one
            `Pages` draws when nothing has counted - this page, between two
            arrows, and no last button to lie about. The friends shelf is
            filtered in the browser, so paging it would page the wrong
            list. */}
        {!people.loading && shelf !== 'friends' && (page > 0 || people.data?.more) && (
          <div className="mt-5 flex justify-center">
            <Pages
              page={page}
              more={people.data?.more}
              onGo={(next) => { setPage(next); window.scrollTo({ top: 0 }) }}
              label="Pages of people"
            />
          </div>
        )}

        {/* The rail's foot is hidden on a phone, so the slot goes under the
            grid there rather than into the middle of it. */}
        {!people.loading && !!others.length && <AdBanner className="mt-6 lg:hidden" quiet />}
      </BrowseFrame>

      {actions.dialog}
    </Page>
  )
}

