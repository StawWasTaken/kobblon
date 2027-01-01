import { Weather } from '@/components/brand/Weather'
import { Page } from '@/components/layout/AppShell'
import { TopicCard } from '@/components/forum/TopicCard'
import { FriendsRail } from '@/components/social/FriendsRail'
import { PersonFigure } from '@/components/avatar/PersonFigure'
import { Shelf, WorldTile, WorldFeature } from '@/components/worlds/Shelf'
import { ClipCard } from '@/components/clips/ClipCard'
import { TopNow } from '@/components/home/TopNow'
import { ArrangeHome } from '@/components/home/ArrangeHome'
import { Button } from '@/components/ui/Button'
import { Slab } from '@/components/ui/Slab'
import { QuestsShelf } from '@/components/quests/QuestsShelf'
import { Skeleton } from '@/components/ui/States'
import { Glyph } from '@/components/brand/Glyph'
import { Link } from 'react-router-dom'
import {
  faFilm, faSliders, faCompass, faComment, faComments, faUsers, faArrowRight, faBookmark, faHammer,
} from '@fortawesome/free-solid-svg-icons'
import { greeting } from '@/lib/greeting'
import { AdBanner } from '@/components/ads/AdBanner'
import { Wall } from '@/components/social/Wall'
import { Folder } from '@/components/ui/Tabs'
import { EventBanner } from '@/components/home/EventBanner'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  clearThought, clipsFromFriends, clipPoster, forumTopics, getThought, listCommunities, listFavouriteWorlds, listMemberCommunities, listRecentlyPlayedWorlds, newestFlickAt, postToWall, wallFeed,
  listWorlds, myWorlds, setThought, myHomeShelves,
} from '@/lib/api'
import { ThoughtOver, ThoughtDialog } from '@/components/profile/Thought'
import { useToast } from '@/components/ui/Toast'
import { useEffect, useState } from 'react'
import { CommunityCard } from '@/components/community/CommunityCard'
import { FlickShelf } from '@/components/flicks/FlickShelf'

export default function Home() {
  useTitle('Home')
  const { profile } = useAuth()
  const toast = useToast()
  /* The forum, drawn as a shelf below and not at all when it is quiet. */
  /* Newest on the forum, minus Kobblon's own announcements: the reader
     has no "everything except" filter, so the list asks for a few more
     than it needs and drops those. */
  const lately = useAsync(() => forumTopics({ sort: 'new', limit: 18 }), [])
  const chatter = (lately.data ?? [])
    .filter((one) => one.category !== 'announcements')
    .slice(0, 6)
  /* Ones to join: the busiest public Communities, minus the ones you are
     already in. Worked out below, once both lists are in. */
  const crowds = useAsync(() => listCommunities(), [])


  const mine = useAsync(async () => (profile ? myWorlds() : []), [profile?.id])

  /* The line over your own head, and the card that writes it. */
  const thought = useAsync(async () => (profile ? getThought(profile.id) : null), [profile?.id])
  const [thinking, setThinking] = useState(false)
  /** Which half of the big card is open. */
  const [side, setSide] = useState<'play' | 'feed' | 'flicks'>('play')
  /*
   * Whether there is anything in the feed you have not seen.
   *
   * The newest post's time against the last time you opened the tab,
   * kept per account in this browser. Not on the server: "seen" is a
   * thing about this screen rather than about the account, and a row for
   * it would be a write on every page load.
   */
  const seenKey = profile ? `kob.feed.seen.${profile.id}` : null
  const newest = useAsync(async () => (profile ? wallFeed(1) : []), [profile?.id])
  const [seen, setSeen] = useState<string>(() => {
    try { return (seenKey && localStorage.getItem(seenKey)) || '' } catch { return '' }
  })
  const latest = newest.data?.[0]?.created_at ?? ''
  const unread = !!latest && latest > seen && side !== 'feed'

  /* Opening the tab is what marks it read. */
  useEffect(() => {
    if (side !== 'feed' || !latest || !seenKey) return
    setSeen(latest)
    try { localStorage.setItem(seenKey, latest) } catch { /* private window */ }
  }, [side, latest, seenKey])

  /*
   * The same thing for Flicks. Staw: "we also want the blue notif on
   * the flicks page when theres newly uploaded flicks".
   *
   * Its own key, because the two tabs are read at different times and
   * one mark for both would clear a tab nobody opened.
   */
  const flickKey = profile ? `kob.flicks.seen.${profile.id}` : null
  const newestFlick = useAsync(async () => (profile ? newestFlickAt() : ''), [profile?.id])
  const [flicksSeen, setFlicksSeen] = useState<string>(() => {
    try { return (flickKey && localStorage.getItem(flickKey)) || '' } catch { return '' }
  })
  const lastFlick = newestFlick.data ?? ''
  const newFlicks = !!lastFlick && lastFlick > flicksSeen && side !== 'flicks'

  useEffect(() => {
    if (side !== 'flicks' || !lastFlick || !flickKey) return
    setFlicksSeen(lastFlick)
    try { localStorage.setItem(flickKey, lastFlick) } catch { /* private window */ }
  }, [side, lastFlick, flickKey])

  /** Which half of the second card is open. */
  const [below, setBelow] = useState<'crowds' | 'forum'>('crowds')
  /*
   * Which shelves this person has switched off, and the dialog that changes
   * them. Held here rather than read by each shelf, so turning one off is one
   * render of this page and not eight reads of the same row.
   */
  const [arranging, setArranging] = useState(false)
  const [hidden, setHidden] = useState<string[]>([])
  useEffect(() => {
    let live = true
    void myHomeShelves().then((off) => { if (live) setHidden(off) }).catch(() => {})
    return () => { live = false }
  }, [profile?.id])
  const on = (key: string) => !hidden.includes(key)
  /*
   * Three different questions, not one list cut into three.
   *
   * "Being played right now" is the busiest, and it is a board at the top
   * of the page rather than a rail. Under it, what is new and what people
   * liked - which are shelves because they are for scanning, and which are
   * honest headings because the database really sorts by those two things.
   * The old page asked `trending` once for twenty-four and then had to
   * invent the names "More to look at" and "Still more" for slices nine to
   * sixteen and seventeen to twenty-four.
   */
  const busiest = useAsync(() => listWorlds({ sort: 'trending', limit: 5 }), [])
  /*
   * Thirty seconds somebody you know kept.
   *
   * The nearest thing to a feed this platform has, and deliberately only
   * friends and the people you follow. A wall of clips from strangers is
   * the thing Staw's own list says not to build.
   */
  const clips = useAsync(async () => (profile ? clipsFromFriends(12) : []), [profile?.id])
  const fresh = useAsync(() => listWorlds({ sort: 'new', limit: 12 }), [])
  const liked = useAsync(() => listWorlds({ sort: 'popular', limit: 12 }), [])
  /*
   * Where you have already been, which is the first thing anybody opening
   * Home is actually after. It needs an account, so signed out it asks for
   * nothing at all rather than asking and being told no.
   */
  const played = useAsync(
    async () => (profile ? listRecentlyPlayedWorlds(14) : []),
    [profile?.id],
  )
  const saved = useAsync(
    async () => (profile ? listFavouriteWorlds(profile.id) : []),
    [profile?.id],
  )
  const communities = useAsync(
    async () => (profile ? listMemberCommunities(profile.id) : []),
    [profile?.id],
  )

  /* Six to join, and never one you are already in. */
  const joined = new Set((communities.data ?? []).map((one) => one.id))
  const suggested = (crowds.data ?? []).filter((one) => !joined.has(one.id)).slice(0, 6)

  /*
   * No standing card here any more.
   *
   * Every decision - a warning, a feature block, a suspension, a closure -
   * is `StandingGate`'s, in front of whatever page somebody is on. This
   * page had its own copy of the card and its own copy of the answering,
   * so a warning could be read in two places that did not agree with each
   * other, and Staw was still being shown the old one.
   */

  /*
   * Worked out once a render from the clock. Not state and not an effect:
   * there is nothing to keep in sync, and a greeting that arrives a frame
   * after the page did is a greeting that flickers.
   */
  const hello = greeting(profile?.display_name || profile?.username || 'there')

  /*
   * The board takes the top five, so a shelf under it has nothing to say
   * about a World the board is already showing. On a platform with six
   * published Worlds that is most of them, which is exactly when a page
   * repeating itself is most obvious.
   */
  const top = busiest.data ?? []
  const already = new Set(top.map((world) => world.id))
  const newer = (fresh.data ?? []).filter((world) => !already.has(world.id))
  const best = (liked.data ?? []).filter((world) => !already.has(world.id))

  return (
    <Page
      width="wide"
      /*
       * The left is wider than it was and the right is narrower.
       *
       * Staw: "i want u to make the first part of the homepage (left)
       * bigger while the second part (right) smaller". 18rem was a rail
       * holding a headshot. It holds a whole avatar and the quests now,
       * and both were squeezed. The right column loses what the left
       * gains, so the page is no wider than it was.
       */
      className="grid items-start gap-4 lg:grid-cols-[23rem_minmax(0,1fr)]"
    >
      {/* "sometimes theres effects around the website ... not that much
          either, just sometime and somewhere". Home is the somewhere: it is
          the page somebody lands on, it has room above the fold, and it is
          not a page anybody is trying to read carefully. It draws nothing
          at all unless a seasonal appearance is being worn. */}
      <Weather className="pointer-events-none fixed inset-0 z-0 overflow-hidden" />
      {/* Not the word "Home". Somebody who has just signed in knows where
          they are; what they do not get anywhere else on the site is being
          greeted by name, with their own avatar beside it - the same thing
          the Workspace opens with, from the same two lines of copy. */}
      {/*
        * You, down the left, and everything Kobblon is doing on the right.
        * `docs/compact.md` rule three: a rail that stays and a column that
        * moves. The greeting used to be a row across the top of the page
        * and then eight shelves under it, which is one long scroll.
        */}
      <div className="relative z-10 space-y-3 lg:sticky lg:top-[4.5rem]">
        <Slab flush>
          {/*
            * Tall, like the reference Staw handed over.
            *
            * "i dont like how it looks like for the welcome thing (also
            * you should make this one bigger - taller actually, as big
            * and tall as in the second image which is a reference)". So
            * the greeting leads at the top and the avatar stands under
            * it with room around it, rather than a headshot and two
            * lines sharing a row. The figure gets the height: it is the
            * thing somebody spends their Brix on and the reason to look
            * at this card at all.
            */}
          {/*
            * The same column on a phone as on a desktop.
            *
            * It was a row there, with the figure `w-full` beside the
            * greeting: the figure took the whole width and squeezed
            * "Good morning" into a column one letter wide down the
            * edge. Staw saw exactly that. A row only works with a
            * headshot, and this is a whole body now, so the row is
            * gone and the figure gets the width everywhere.
            */}
          <div className="flex flex-col-reverse justify-end gap-4 p-3.5 lg:gap-4 lg:p-5 lg:text-center">
            {profile && (
              /*
               * You, head to toe, not a headshot.
               *
               * Staw: "actually i want it to be the full avatar 2d". A
               * headshot says who you are. The whole figure says what you
               * are wearing, which is the half of Kobblon people spend
               * their Brix on, and this is the page they open.
               *
               * The thought bubble still sits over it and is still
               * pressable, the same as on your profile.
               */
              <ThoughtOver
                thought={thought.data?.body}
                face={thought.data?.face}
                onEdit={() => setThinking(true)}
                tall
                className="w-full shrink-0"
              >
                <PersonFigure
                  person={profile}
                  backdrop
                  className="h-[17rem] w-full lg:h-[21rem]"
                />
              </ThoughtOver>
            )}
            <div className="min-w-0 lg:w-full lg:text-left">
              <h1 className="font-display text-xl font-extrabold leading-tight lg:text-2xl">
                {hello.hello}
              </h1>
              <p className="mt-0.5 text-sm leading-snug text-muted">{hello.aside}</p>
            </div>
          </div>

          {profile && (
            <div className="border-t-2 border-ink-line p-2">
              <Button
                size="sm"
                variant="subtle"
                icon={faSliders}
                className="w-full"
                onClick={() => setArranging(true)}
              >
                Arrange this page
              </Button>
            </div>
          )}
        </Slab>

        {/*
          * Quests are on this page now, not a row pointing at a page.
          *
          * Staw: "move the quest tab to the homepage". A quest is a thing
          * with a number on it that moves, and a number that moves belongs
          * where somebody looks every day. The three still open, with what
          * they pay and how far along you are, and "All of them" for the
          * rest.
          */}
        <QuestsShelf />

        {/* Brixback is closed. Staw: "close brixback - it finished (keep
            how we made it tho, archive it idk)". The card is off the home
            page and off the Brix menu, so nothing sends anybody there any
            more. The page, the card and the counting function are all kept
            exactly as they were, and /brixback still answers for anybody
            holding a link, because a year somebody shared should not turn
            into a 404. See docs/brixback.md. */}

        {/* The three places this page sends people, as rows rather than as
            another shelf of tiles. Rule four. */}
        <Slab title="Go on then" icon={faCompass} flush>
          {([
            ['Discover', faCompass, '/discover', undefined],
            ['Your library', faBookmark, '/library', undefined],
            ['Build something', faHammer, '/create', undefined],
          ] as const).map(([label, icon, to, ours]) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-2.5 border-b-2 border-ink-line/60 px-3 py-2.5 text-sm font-bold transition-colors last:border-b-0 hover:bg-ink-hover"
            >
              <Glyph icon={icon} name={ours} className="w-4 text-white/40" />
              {label}
            </Link>
          ))}
        </Slab>

        <AdBanner size="box" quiet className="hidden lg:block" />
      </div>

      <div className="relative z-10 min-w-0">


      {/*
        * Who is about, first. Staw: "the friends list should be above the
        * event thing header". It is the one row on this page that is about
        * people rather than about things, and it is the reason somebody
        * opens Home twice in an evening - a contest is read once.
        */}
      <FriendsRail />

      {/*
        * What Kobblon is running, over everything the page is made of and
        * under the things that are about you: the greeting, a notice about
        * your own account, and who is about. A contest banner sitting over
        * a suspension would be the page talking past somebody.
        */}
      <EventBanner className="relative z-10 mb-4" />

      {/*
        * One card, not nine.
        *
        * Staw: "for the homepage worlds make it so its one card for the
        * worlds+communities+ad". Every shelf, the board, the ad and the
        * Communities row are sections of it, divided by a rule. Nine
        * bordered boxes stacked down a page is nine starts and nine
        * stops; this is one thing with parts, which is what the page is.
        */}
      {/* `Folder`, the one switcher on this platform: tabs on top, the
          panel attached under them. */}
      <Folder
        className="mb-4"
        bodyClassName="p-0"
        label="What to play, or what people are saying"
        value={side}
        onChange={setSide}
        options={[
          { value: 'play', label: 'Play!', icon: faCompass },
          { value: 'feed', label: 'Community', icon: faComment, dot: unread },
          /* Staw: "we should add a 'flicks!' tab onto the homepage next
             to community". Kobblon's own mark on it, not a film strip -
             one picture for Flicks wherever Flicks is named. */
          { value: 'flicks' as const, label: 'Flicks!', icon: faFilm, ours: 'flicks' as const, dot: newFlicks },
        ]}
      >
      {side === 'flicks' ? (
        <div className="p-3.5">
          {profile ? (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-note text-muted">What people have been putting up.</p>
                <Button size="sm" variant="subtle" to="/flicks">Open the feed</Button>
              </div>
              {/* No `ownerId`: the feed, not your own. Staw: "for the
                  homepage tab it should be ur feed recommended flicks,
                  not only yours". */}
              <FlickShelf />
            </>
          ) : (
            <p className="p-4 text-center text-note text-muted">Sign in to have a look!</p>
          )}
        </div>
      ) : side === 'feed' ? (
        /*
          * The wall feed, in the card rather than under it. Staw: "that
          * tab on the card of the homepage will be called 'Play!' then
          * theres a second tab called 'Community' or Feed or idk and its
          * actually ur wall posts and wall posts from ur friends & people
          * u follow".
          */
        <div className="p-3.5">
          {profile
            ? <Wall feed />
            : <p className="py-6 text-center text-sm text-muted">Log in to see what people are saying!</p>}
        </div>
      ) : (<>

      {/*
        * Where you were last, before anything anybody else is doing. The
        * marks rather than the covers: a World's emblem is what it chose to
        * be known by, and a shelf of squares is for recognising something
        * you have already played rather than being sold it.
        *
        * It only appears once there is a history to show. Signed out, and
        * on a first visit, the board below takes the top of the page
        * instead - an empty row headed "Recently played" says nothing
        * except that the page has a hole in it.
        */}
      {on('played') && !!played.data?.length && (
        <Shelf inside title="Where you left off!" more={{ to: '/home/all/played', label: 'See all' }}>
          {played.data.map((world) => <WorldTile key={world.id} world={world} />)}
        </Shelf>
      )}

      {on('clips') && !!clips.data?.length && (
        <Shelf inside title="Your friends made these!" more={{ to: '/home/all/clips', label: 'See all' }}>
          {clips.data.map((clip) => (
            <ClipCard key={clip.id} clip={clip} poster={clipPoster(clip)} className="w-64 shrink-0" />
          ))}
        </Shelf>
      )}

      <TopNow inside worlds={top} loading={busiest.loading} />

      {/* Covers here and not marks: these are Worlds somebody has not
          played, so the shelf is for being shown one rather than for
          finding one again. */}
      {on('new') && newer.length > 0 && (
        <Shelf inside title="Brand new here!" more={{ to: '/discover', label: 'Discover' }}>
          {newer.map((world) => <WorldFeature key={world.id} world={world} />)}
        </Shelf>
      )}

      {/* The marks again, for the same reason Recently played has them:
          these are Worlds you already know, so the shelf is for finding one
          rather than for being sold one. */}
      {on('mine') && !!mine.data?.length && (
        <Shelf inside title="Yours to tinker with!" more={{ to: '/home/all/yours', label: 'See all' }}>
          {mine.data.map((world) => <WorldTile key={world.id} world={world} />)}
        </Shelf>
      )}

      {/* The phone's one ad. The rail carries the desktop's, and the two
          never show at once: one ad a page. */}
      <div className="border-b-2 border-ink-line/70 px-3 py-3 last:border-b-0 lg:hidden">
        <AdBanner quiet />
      </div>

      {/* Marks, not covers. Staw, round 339: a World is drawn two ways on
          Kobblon and the square one is the rule - the wide one is for a line
          or two a page, not for every other shelf. Home keeps two of them:
          the one World at the top of Top Now, and New on Kobblon, where the
          point is being shown something rather than finding it. */}
      {on('loved') && best.length > 0 && (
        <Shelf inside title="People loved these!" more={{ to: '/discover', label: 'Discover' }}>
          {best.map((world) => <WorldTile key={world.id} world={world} />)}
        </Shelf>
      )}

      {on('saved') && !!saved.data?.length && (
        <Shelf inside title="You kept these!" more={{ to: '/home/all/saved', label: 'See all' }}>
          {saved.data.map((world) => <WorldTile key={world.id} world={world} />)}
        </Shelf>
      )}

      </>)}
      </Folder>

      {/*
        * The other card: who you are in with, and what the forum is
        * saying. Staw: "lastly we have a new card with its first tab
        * being about Communities with the communities youve joined and
        * recommended communities you could join, then second tab we have
        * most recent posts from the forum (not including announcements
        * category)".
        */}
      <Folder
        className="mb-4"
        bodyClassName="p-0"
        label="Communities, or the forum"
        value={below}
        onChange={setBelow}
        options={[
          { value: 'crowds', label: 'Communities', icon: faUsers },
          { value: 'forum', label: 'From the forum', icon: faComments },
        ]}
      >
        {below === 'crowds' ? (
          <div className="space-y-4 p-3.5">
            {!!communities.data?.length && (
              <section>
                <p className="mb-2 font-display text-tiny font-extrabold uppercase tracking-wider text-muted">
                  Your crowds
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {communities.data.map((community) => (
                    <CommunityCard key={community.id} community={community} />
                  ))}
                </div>
              </section>
            )}

            {/* Ones to join, which is the half a page of joined
                Communities cannot do: somebody with none sees only this. */}
            <section>
              <p className="mb-2 font-display text-tiny font-extrabold uppercase tracking-wider text-muted">
                {communities.data?.length ? 'You might like these' : 'Find your crowd'}
              </p>
              {crowds.loading && <Skeleton className="h-28" />}
              {!crowds.loading && !suggested.length && (
                <p className="py-3 text-sm text-muted">
                  Nothing new to join right now. Start your own!
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {suggested.map((community) => (
                  <CommunityCard key={community.id} community={community} />
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-2 p-3.5">
            {/* Newest first and no announcements: an announcement is
                Kobblon talking, and this box is for everybody else. */}
            {!chatter.length && (
              <p className="py-3 text-center text-sm text-muted">
                The forum is quiet! Go and start something.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {chatter.map((topic) => <TopicCard key={topic.id} topic={topic} />)}
            </div>
            <Link
              to="/forum"
              className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-link hover:underline"
            >
              All topics
              <Glyph icon={faArrowRight} className="text-tiny" />
            </Link>
          </div>
        )}
      </Folder>
      </div>

      {profile && (
        <ArrangeHome
          open={arranging}
          onClose={() => setArranging(false)}
          hidden={hidden}
          onSaved={setHidden}
        />
      )}

      {profile && (
        <ThoughtDialog
          open={thinking}
          onClose={() => setThinking(false)}
          thought={thought.data?.body}
          face={thought.data?.face}
          onSave={async (next) => {
            try {
              if (next.thought) await setThought(profile.id, { body: next.thought, face: next.face })
              else await clearThought(profile.id)
              /* And on the wall, if they asked. The post is a separate
                 thing from that moment on: changing the thought later
                 does not rewrite what people already replied to. */
              if (next.post && next.thought) {
                await postToWall({ wall: profile.id, body: next.thought })
                toast('Up on your wall!', 'success')
              }
              thought.reload()
            } catch (err) {
              toast(err instanceof Error ? err.message : 'That did not save.', 'error')
            }
          }}
        />
      )}

    </Page>
  )
}
