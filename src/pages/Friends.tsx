import { useEffect, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faCheck, faComment, faFilter, faInbox, faUserGroup, faUserPlus,
  faUsers, faXmark, faBell, faBan, faEyeSlash, faUser,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Avatar } from '@/components/ui/Avatar'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { KobbyMood } from '@/components/brand/Kobby'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useChatDock } from '@/components/chat/ChatDock'
import { presenceNow, usePresenceVersion, useWhereabouts } from '@/hooks/usePresenceStore'
import { usePersonActions } from '@/components/social/personActions'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  getProfileByUsername, peopleList, removeFriendship, respondToFriendRequest,
  startConversation, usernameById,
} from '@/lib/api'
import type { PeopleList, PersonRow as Person } from '@/lib/api'
import { avatarOf, nameOf } from '@/lib/avatars'
import { profileLink } from '@/lib/links'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PersonCard, PersonGrid } from '@/components/social/PersonCard'
import { useThoughts } from '@/hooks/useThoughtStore'

/*
 * One page for everybody you are tied to, and everybody you are not.
 *
 * Friends, the requests either way, the two sides of following, and, on your
 * own page only, the people you have shut out. Blocking and ignoring belong
 * here rather than buried in settings: they are about people, so they live
 * with the people.
 */
const tabs = [
  { name: 'Friends', icon: faUserGroup, list: 'friends' },
  { name: 'Requests', icon: faInbox, list: 'requests', mineOnly: true },
  // Both sides of following wear the heart, because they are one relation
  // read from either end. The star used to mark followers and said nothing
  // about what a follower is.
  // The bell, like the Follow button on a profile: following is the thing
  // that brings you somebody's new Worlds. The heart stays for best friends.
  { name: 'Followers', icon: faBell, list: 'followers' },
  { name: 'Following', icon: faBell, list: 'following' },
  { name: 'Ignored', icon: faEyeSlash, list: 'ignored', mineOnly: true },
  { name: 'Blocked', icon: faBan, list: 'blocked', mineOnly: true },
] as const

type Tab = (typeof tabs)[number]['name']

const fromQuery: Record<string, Tab> = {
  friends: 'Friends', requests: 'Requests', followers: 'Followers',
  following: 'Following', ignored: 'Ignored', blocked: 'Blocked',
}

/**
 * One of the lists, as a tab.
 *
 * The six numbers used to be six big tiles across the top, which gave
 * "Blocked" the same weight on the page as "Friends" and pushed the people
 * below the fold. A tab with its count beside it says the same thing in a
 * row that leaves the page to the list.
 */
export function ListTab({
  icon, name, count, active, onClick,
}: {
  icon: IconDefinition
  name: string
  count: number | null
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition-colors',
        active ? 'bg-brand text-on-art' : 'text-muted hover:bg-ink-hover hover:text-white',
      )}
    >
      <Glyph icon={icon} className="text-xs" />
      {name}
      <span
        className={cn(
          'rounded-full px-1.5 py-0.5 text-mini tabular-nums',
          active ? 'bg-black/25 text-white' : 'bg-white/10 text-white/70',
        )}
      >
        {count ?? '·'}
      </span>
    </button>
  )
}

/** A heading over a run of people, with how many are in it. */
function Band({ icon, children, count }: {
  icon: IconDefinition
  children: React.ReactNode
  count?: number
}) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-muted">
      <Glyph icon={icon} />
      {children}
      {count !== undefined && <span className="text-white/35 tabular-nums">({count})</span>}
    </h2>
  )
}

function Loading() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[8.5rem] rounded-2xl" />)}
    </div>
  )
}

export default function Friends() {
  /* The split below reads presence directly, so this page re-renders when
     anybody's moves rather than holding the answer it had at mount. */
  usePresenceVersion()
  const { profile } = useAuth()
  const { openConversation } = useChatDock()
  const toast = useToast()

  /*
   * The same page, for anybody.
   *
   * Reached at /friends it is yours; reached from a profile it is theirs,
   * which is why the counts on a profile are links rather than lists opened
   * in place. Nobody else's requests, and nobody else's blocked list, is
   * anybody's business, so those are only there when the page is your own.
   */
  const { id } = useParams()
  const [search] = useSearchParams()

  const viewed = useAsync(
    async () => {
      if (!id) return null
      const name = await usernameById(Number(id))
      return name ? getProfileByUsername(name) : null
    },
    [id],
  )

  const who = id ? viewed.data : profile
  const isMe = !id || who?.id === profile?.id

  /*
   * One address for your own list.
   *
   * Staw: "id like that the pages /u/1010/stawrer/friends?list=friends and
   * /friends be actually the same". They rendered the same component
   * already, but as two addresses - which meant two entries in the back
   * button, two things to link to, and a page that had to fetch your own
   * profile by number before it could draw a list it already had. Reaching
   * your own through a profile now lands on /friends, carrying whichever
   * list was asked for.
   */
  const mineAtTheirAddress = !!id && !!profile && viewed.data?.id === profile.id

  const asked = (search.get('list') ?? '').toLowerCase()
  const [tab, setTab] = useState<Tab>(fromQuery[asked] ?? 'Friends')
  const shownTabs = tabs.filter((one) => isMe || !('mineOnly' in one && one.mineOnly))
  const current = shownTabs.find((one) => one.name === tab) ?? shownTabs[0]

  useTitle(
    !who ? 'Friends'
      : isMe ? 'My friends'
        : `${who.display_name}'s friends`,
  )

  const [term, setTerm] = useState('')
  const [filter, setFilter] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setFilter(term.trim().toLowerCase()), 200)
    return () => window.clearTimeout(timer)
  }, [term])

  /*
   * One list per kind, each asked for as it is needed and reloaded
   * together.
   *
   * Written out rather than through a little `ask(which)` helper that
   * called `useAsync` for each. That helper worked - it was called seven
   * times, unconditionally, in the same order every render - and it is
   * still the shape that breaks: the day somebody wraps one of those
   * seven in a condition, or loops over a list of kinds, the hooks stop
   * lining up and the page dies with React's #310. `check:hooks` refuses
   * it for that reason, and it is right to.
   */
  const list = (which: PeopleList) => async () => (who ? peopleList(who.id, which) : [])

  const friends = useAsync(list('friends'), [who?.id])
  const incoming = useAsync(list('requests'), [who?.id])
  const outgoing = useAsync(list('sent'), [who?.id])
  const followers = useAsync(list('followers'), [who?.id])
  const following = useAsync(list('following'), [who?.id])
  const ignored = useAsync(list('ignored'), [who?.id])
  const blocked = useAsync(list('blocked'), [who?.id])

  const reloadAll = () => {
    friends.reload()
    incoming.reload()
    outgoing.reload()
    followers.reload()
    following.reload()
    ignored.reload()
    blocked.reload()
  }

  const people = usePersonActions(reloadAll)

  const source = {
    Friends: friends, Requests: incoming, Followers: followers,
    Following: following, Ignored: ignored, Blocked: blocked,
  }[current.name]

  /*
   * Where everybody in the open list actually is, asked once for the list.
   *
   * This is what makes the split below honest. "Around now" used to mean
   * "has a browser tab open", so a friend standing in a World - who is as
   * present as anybody gets - sat under "Everybody else" saying Offline,
   * because the Launcher is not a browser and is not on the channel.
   */
  useWhereabouts(source.data ?? [])

  /* What they are thinking, asked once for the lot and kept live. */
  useThoughts(source.data ?? [])

  const matches = (person: Person) =>
    !filter
    || person.display_name.toLowerCase().includes(filter)
    || person.username.toLowerCase().includes(filter)

  const shown = (source.data ?? []).filter(matches)
  /*
   * Who is here, asked the same way the card under the name asks.
   *
   * It was `one.is_online` - the row's own flag, which `presenceOf` will
   * not believe once `last_seen_at` has gone stale. So three people sat
   * under "Around now" each saying Offline, which is the heading and the
   * label disagreeing rather than either of them being broken.
   */
  const online = (friends.data ?? []).filter((one) => presenceNow(one) !== 'offline').length
  const waiting = incoming.data?.length ?? 0

  const respond = async (requestId: string, accept: boolean) => {
    try {
      await respondToFriendRequest(requestId, accept)
      toast(accept ? 'You two are friends now.' : 'Request declined.', accept ? 'success' : 'info')
      reloadAll()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    }
  }

  const cancel = async (requestId: string) => {
    try {
      await removeFriendship(requestId)
      toast('Request taken back.', 'info')
      reloadAll()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not work.', 'error')
    }
  }

  const chat = async (otherId: string) => {
    try {
      openConversation(await startConversation(otherId))
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not open that chat.', 'error')
    }
  }

  /** The "..." behind every line on your own page. */
  const menuFor = (person: Person, standing: {
    are_friends?: boolean; i_blocked?: boolean; i_ignore?: boolean
  }) => {
    const items = [
      { label: 'Open profile', icon: faUser, to: profileLink(person) },
      ...people.itemsFor(person, standing),
    ]
    return (
      <Menu
        label={`Options for ${nameOf(person)}`}
        trigger={
          <MoreButton variant="ghost" size="sm" />
        }
        items={items}
      />
    )
  }

  const emptyFor: Record<Tab, { title: string; body: string }> = {
    Friends: {
      title: 'Nobody here yet!',
      body: 'Everybody on Kobblon is sitting on the People page, one press away. Go and ask somebody — they land here the second they say yes!',
    },
    Requests: {
      title: 'Nothing waiting!',
      body: 'Nobody has asked you, and you have not asked anybody. One of those two you can fix right now!',
    },
    Followers: {
      title: 'No followers yet!',
      body: 'Publish something brilliant and watch this fill up. That really is the whole trick.',
    },
    Following: {
      title: 'Not following anybody!',
      body: 'Follow somebody and every new World of theirs comes straight to you. No hunting required!',
    },
    Ignored: {
      title: 'Nobody ignored',
      body: 'Ignoring somebody keeps them as a friend and keeps them quiet. Nice and empty in here.',
    },
    Blocked: {
      title: 'Nobody blocked',
      body: 'Blocking ends everything between you and somebody, both ways. An empty list is a very good sign!',
    },
  }

  /*
   * Which drawing an empty tab gets, and it is not the same one for all
   * six. Four of these are "there is nobody here yet, go and meet
   * somebody", which is the wave; two of them are lists that being empty
   * is good news for, and a wave over "nobody blocked" would be reading
   * it as a shame. Filtering is always the lighthouse: that one did look
   * and did not find it.
   *
   * It was `filter ? 'noResults' : 'noResults'` before, which picked the
   * same drawing whichever way it went.
   */
  const moodFor: Record<Tab, KobbyMood> = {
    Friends: 'wave',
    Requests: 'wave',
    Followers: 'wave',
    Following: 'wave',
    Ignored: 'noResults',
    Blocked: 'noResults',
  }

  /*
   * Friends split by whether anybody is there. The page is mostly used to
   * start something with somebody, and somebody who is not there cannot be
   * started with, so the ones who are go first and say so.
   */
  const here = current.name === 'Friends'
    ? shown.filter((one) => presenceNow(one) !== 'offline')
    : []
  const away = current.name === 'Friends'
    ? shown.filter((one) => presenceNow(one) === 'offline')
    : shown

  const doorsFor = (person: Person) => (
    current.name === 'Blocked'
      ? (
        <Button
          size="sm" variant="subtle" block
          onClick={() => people.askFor({ kind: 'unblock', person })}
        >
          Unblock
        </Button>
      )
      : current.name === 'Ignored'
        ? (
          <Button size="sm" variant="subtle" block onClick={() => people.act('unignore', person)}>
            Stop ignoring
          </Button>
        )
        : (
          <>
            <Button size="sm" variant="subtle" className="flex-1" to={profileLink(person)}>
              Profile
            </Button>
            {isMe && current.name === 'Friends' && (
              <Button size="sm" icon={faComment} className="flex-1" onClick={() => chat(person.id)}>
                Chat
              </Button>
            )}
          </>
        )
  )

  const cardFor = (person: Person) => (
    <PersonCard
      key={person.id}
      person={person}
      quiet={current.name === 'Blocked' || person.i_ignore}
      friend={current.name === 'Friends'}
      note={
        current.name === 'Blocked' ? `Blocked ${timeAgo(person.since)}`
          : current.name === 'Ignored' ? `Ignored ${timeAgo(person.since)}`
            : undefined
      }
      actions={doorsFor(person)}
      menu={isMe && current.name !== 'Blocked' && current.name !== 'Ignored'
        ? menuFor(person, {
          are_friends: current.name === 'Friends',
          i_ignore: person.i_ignore,
        })
        : undefined}
    />
  )

  if (mineAtTheirAddress) {
    return <Navigate to={asked ? `/friends?list=${asked}` : '/friends'} replace />
  }

  return (
    <Page className="space-y-5">
      {/*
        * One band across the top: who this list belongs to, how many are in
        * it, the way to find more, and the filter - rather than a title, a
        * row of six tiles and a search box stacked down the page before
        * anybody appears.
        */}
      <header className="overflow-hidden kob-cut-lg border-2 border-b-4 border-ink-line bg-ink-card">
        <div className="flex flex-wrap items-center gap-4 bg-brand/15 px-5 py-5 sm:px-6">
          {who && (
            <Link to={profileLink(who)} className="shrink-0">
              <Avatar
                src={avatarOf(who)}
                personId={who.id}
                name={who.display_name}
                size="xl"
                className="rounded-2xl ring-2 ring-white/10"
              />
            </Link>
          )}

          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
              {isMe ? 'My friends' : who ? `${who.display_name}'s friends` : 'Friends'}
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {friends.data?.length
                ? `${friends.data.length} ${friends.data.length === 1 ? 'friend' : 'friends'}${isMe ? `, ${online} online` : ''}.`
                : isMe
                  ? 'Nobody yet. People is where you find somebody.'
                  : 'No friends yet.'}
            </p>
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            {current.name !== 'Requests' && (
              <Input
                icon={faFilter}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder={`Filter ${current.name.toLowerCase()}`}
                aria-label={`Filter ${current.name.toLowerCase()}`}
                className="w-full sm:w-56"
              />
            )}
            {isMe
              ? <Button variant="subtle" icon={faUsers} to="/people" className="shrink-0">Find people</Button>
              : who && (
                <Button variant="subtle" to={profileLink(who)} className="shrink-0">
                  Their profile
                </Button>
              )}
          </div>
        </div>

        {/* The lists, as tabs. On a phone it scrolls sideways, which is the
            one place sideways is right: six words, not sixty faces. */}
        <nav
          aria-label="Lists"
          className="flex gap-1 overflow-x-auto border-t border-ink-line px-2 py-2"
        >
          {shownTabs.map((one) => {
            const of = {
              Friends: friends, Requests: incoming, Followers: followers,
              Following: following, Ignored: ignored, Blocked: blocked,
            }[one.name]
            return (
              <ListTab
                key={one.name}
                icon={one.icon}
                name={one.name}
                count={of.loading ? null : of.data?.length ?? 0}
                active={current.name === one.name}
                onClick={() => setTab(one.name)}
              />
            )
          })}
        </nav>
      </header>

      {source.error && <ErrorState message={source.error} onRetry={source.reload} />}
      {source.loading && <Loading />}

      {current.name === 'Requests' && isMe ? (
        <div className="space-y-6">
          <section>
            <Band icon={faInbox} count={waiting}>Waiting on you</Band>
            {!incoming.loading && !incoming.data?.length && (
              <p className="text-sm text-muted">Nobody has asked.</p>
            )}
            {!!incoming.data?.length && (
              <PersonGrid>
                {incoming.data.map((person) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    note={`Asked ${timeAgo(person.since)}`}
                    actions={
                      <>
                        <Button
                          size="sm" icon={faCheck} className="flex-1"
                          onClick={() => person.link_id && respond(person.link_id, true)}
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm" variant="ghost" icon={faXmark}
                          aria-label={`Decline ${nameOf(person)}`}
                          onClick={() => person.link_id && respond(person.link_id, false)}
                        />
                      </>
                    }
                    menu={menuFor(person, { i_ignore: person.i_ignore })}
                  />
                ))}
              </PersonGrid>
            )}
          </section>

          <section>
            <Band icon={faUserPlus} count={outgoing.data?.length ?? 0}>You asked</Band>
            {!outgoing.data?.length ? (
              <p className="text-sm text-muted">You have not asked anybody.</p>
            ) : (
              <PersonGrid>
                {outgoing.data.map((person) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    note={`Sent ${timeAgo(person.since)}`}
                    actions={
                      <Button
                        size="sm" variant="subtle" block
                        onClick={() => person.link_id && cancel(person.link_id)}
                      >
                        Take back
                      </Button>
                    }
                  />
                ))}
              </PersonGrid>
            )}
          </section>
        </div>
      ) : (
        <>
          {!source.loading && !shown.length && (
            <Card>
              <EmptyState
                mood={filter ? 'noResults' : moodFor[current.name]}
                title={filter ? 'Nobody here matches' : emptyFor[current.name].title}
                body={filter ? 'Try fewer letters.' : emptyFor[current.name].body}
                action={
                  filter
                    ? <Button variant="subtle" onClick={() => setTerm('')}>Clear the filter</Button>
                    : current.name === 'Friends'
                      ? <Button icon={faUsers} to="/people">Find people</Button>
                      : undefined
                }
              />
            </Card>
          )}

          {!!here.length && (
            <section>
              <Band icon={faUserGroup} count={here.length}>Around now</Band>
              <PersonGrid>{here.map(cardFor)}</PersonGrid>
            </section>
          )}

          {!!away.length && (
            <section>
              {current.name === 'Friends' && !!here.length && (
                <Band icon={faUserGroup} count={away.length}>Everybody else</Band>
              )}
              <PersonGrid>{away.map(cardFor)}</PersonGrid>
            </section>
          )}
        </>
      )}

      {people.dialog}
    </Page>
  )
}
