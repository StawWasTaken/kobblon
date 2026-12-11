import { Weather } from '@/components/brand/Weather'
import { Page } from '@/components/layout/AppShell'
import { TopicCard, useTopTopics } from '@/components/forum/TopicCard'
import { FriendsRail } from '@/components/social/FriendsRail'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { Shelf, WorldTile, WorldFeature } from '@/components/worlds/Shelf'
import { ClipCard } from '@/components/clips/ClipCard'
import { TopNow } from '@/components/home/TopNow'
import { ArrangeHome } from '@/components/home/ArrangeHome'
import { Button } from '@/components/ui/Button'
import { Slab } from '@/components/ui/Slab'
import { Glyph } from '@/components/brand/Glyph'
import { Link } from 'react-router-dom'
import {
  faSliders, faCompass, faBookmark, faHammer, faWandMagicSparkles,
} from '@fortawesome/free-solid-svg-icons'
import { greeting } from '@/lib/greeting'
import { AdBanner } from '@/components/ads/AdBanner'
import { Wall } from '@/components/social/Wall'
import { EventBanner } from '@/components/home/EventBanner'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  clearThought, clipsFromFriends, clipPoster, getThought, listFavouriteWorlds, listMemberCommunities, listRecentlyPlayedWorlds,
  listWorlds, myWorlds, setThought, myHomeShelves,
} from '@/lib/api'
import { ThoughtOver, ThoughtDialog } from '@/components/profile/Thought'
import { useToast } from '@/components/ui/Toast'
import { useEffect, useState } from 'react'
import { CommunityCard } from '@/components/community/CommunityCard'

export default function Home() {
  useTitle('Home')
  const { profile } = useAuth()
  const toast = useToast()
  /* The forum, drawn as a shelf below and not at all when it is quiet. */
  const talk = useTopTopics(8)

  const mine = useAsync(async () => (profile ? myWorlds() : []), [profile?.id])

  /* The line over your own head, and the card that writes it. */
  const thought = useAsync(async () => (profile ? getThought(profile.id) : null), [profile?.id])
  const [thinking, setThinking] = useState(false)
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
    <Page width="wide" className="grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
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
          <div className="flex items-center gap-3 p-3.5 lg:flex-col lg:text-center">
            {profile && (
              /* Your own, over your own picture, the same as on your profile -
                 and pressable here too, because this is the page you open. */
              <ThoughtOver
                thought={thought.data?.body}
                face={thought.data?.face}
                onEdit={() => setThinking(true)}
                className="shrink-0"
              >
                <PersonAvatar person={profile} size="xl" className="lg:h-24 lg:w-24" />
              </ThoughtOver>
            )}
            <div className="min-w-0 lg:w-full">
              <h1 className="font-display text-xl font-extrabold leading-tight">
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

        {/* The four places this page sends people, as rows rather than as
            another shelf of tiles. Rule four. */}
        <Slab title="Go on then" icon={faCompass} flush>
          {/* Quests wears Staw's laurel, the same one the Brix rail uses.
              `Glyph` prefers ours over the Font Awesome one behind it. */}
          {([
            ['Discover', faCompass, '/discover', undefined],
            ['Your library', faBookmark, '/library', undefined],
            ['Build something', faHammer, '/create', undefined],
            ['Quests', faWandMagicSparkles, '/quests', 'laurel-quest'],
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
      <Slab flush className="mb-4">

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
        <Shelf inside title="Where you left off!" more={{ to: '/library', label: 'Your library' }}>
          {played.data.map((world) => <WorldTile key={world.id} world={world} />)}
        </Shelf>
      )}

      {on('clips') && !!clips.data?.length && (
        <Shelf inside title="Your friends made these!">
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
        <Shelf inside title="Yours to tinker with!" more={{ to: '/create/worlds', label: 'All of them' }}>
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
        <Shelf inside title="You kept these!" more={{ to: '/library', label: 'Your library' }}>
          {saved.data.map((world) => <WorldTile key={world.id} world={world} />)}
        </Shelf>
      )}

      {on('communities') && !!communities.data?.length && (
        <Shelf inside title="Your crowds!" more={{ to: '/communities', label: 'See all' }}>
          {/*
            * The same card the Communities page draws, in a fixed width so
            * it sits on a shelf. Home had its own copy of it, three lines
            * shorter and missing the tick - so a verified Community looked
            * unverified here and verified one page over, which is the kind
            * of thing a second implementation of a card is always for.
            */}
          {communities.data.map((community) => (
            <div key={community.id} className="w-56 shrink-0">
              <CommunityCard community={community} />
            </div>
          ))}
        </Shelf>
      )}

      {/*
        * The forum, on the page somebody lands on. A platform this size has
        * one conversation going at a time and the front door should say
        * what it is.
        *
        * A shelf, like everything else on this page. It was a bordered list
        * of five rows and Staw is right that it did not belong: "the 'From
        * the forum' stuff in the logged in homepage doesnt match at all the
        * design of the homepage". This page is shelves that slide, so this
        * is one.
        */}
      {on('forum') && !!talk.length && (
        <Shelf inside title="People are talking!" more={{ to: '/forum', label: 'All topics' }}>
          {talk.map((topic) => (
            <TopicCard key={topic.id} topic={topic} />
          ))}
        </Shelf>
      )}
      </Slab>

      {/*
        * The feed, under the shelves rather than inside the card with
        * them: a shelf slides sideways and a feed scrolls down, and two
        * gestures in one box is a box nobody is sure how to use.
        *
        * Signed in only. It is what the people you follow and your
        * friends have said, which is nothing at all to somebody who has
        * neither.
        */}
      {!!profile && (
        <section className="mt-4">
          <h2 className="mb-3 font-display text-lg font-extrabold">What people are saying!</h2>
          <Wall feed />
        </section>
      )}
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
              thought.reload()
            } catch {
              toast('That did not save.', 'error')
            }
          }}
        />
      )}

    </Page>
  )
}
