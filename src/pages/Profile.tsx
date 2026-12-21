import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { useNickname, putNickname } from '@/hooks/useNicknames'
import {
  faComment, faUserPlus, faClock, faCoins, faStar, faFilm,
  faLink, faCubes, faEye, faAward, faUsers, faBan,
  faPalette, faPen, faCircleInfo, faShirt, faBagShopping, faArrowRight, faHeart, faShapes, faBell,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { MoreButton } from '@/components/ui/MoreButton'
import { Card } from '@/components/ui/Card'
import { Slab } from '@/components/ui/Slab'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { ThoughtOver, ThoughtDialog } from '@/components/profile/Thought'
import { Hop } from '@/components/ui/Hop'
import { EmptyState, ErrorState, SpaceCardSkeleton, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { SendBrixDialog } from '@/components/social/SendBrixDialog'
import { WorldCard } from '@/components/worlds/WorldCard'
import { BadgeTile } from '@/components/social/BadgeGrid'
import { Wall } from '@/components/social/Wall'
import { FlickShelf } from '@/components/flicks/FlickShelf'
import { MediaGallery } from '@/components/media/MediaWall'
import { useChatDock } from '@/components/chat/ChatDock'
import { faDiscord } from '@fortawesome/free-brands-svg-icons'
import { worldIcon } from '@/lib/naming'
import { Menu } from '@/components/ui/Menu'
import { Shop } from '@/components/catalog/Shop'
import { Folder } from '@/components/ui/Tabs'
import { Pages } from '@/components/ui/Pages'
import { usePaged } from '@/hooks/usePaged'
import { Places } from '@/components/social/Places'
import { Emblem } from '@/components/community/Emblem'
import { WearingPanel } from '@/components/avatar/WearingPanel'

import { usePersonActions } from '@/components/social/personActions'
import { Dialog } from '@/components/ui/Dialog'
import { Textarea } from '@/components/ui/Input'
import { ColourPicker } from '@/components/ui/ColourPicker'
import { GuestGate } from '@/components/ui/GuestGate'
import { useAuth } from '@/hooks/useAuth'
import { useNameMarks } from '@/hooks/useNameMarks'
import { useAsync } from '@/hooks/useAsync'
import { useCanonicalPath } from '@/hooks/useCanonicalPath'
import { useTitle, useSocialCard } from '@/hooks/useTitle'
import {
  addressNow, discordHandleOf, getProfileByUsername, getProfileOverview, isFollowing, listEarnedBadges, passesHeld, peopleList, postToWall,
  playtimeOf, playtimeTotal, playerScore, listEarnedWorldBadges,
  mediaOf,
  listFavouriteWorlds,
  listMemberCommunities, listWorldsByOwner, sendFriendRequest, setFollowing, standingWith,
  startConversation,
  usernameHistory, usernameById, updateProfile, lookOf,
  askBestFriend, answerBestFriend, unbestFriend, cancelFriendRequest,
  getThought, setThought, clearThought,
} from '@/lib/api'
import { playedFor, formatCount } from '@/lib/format'
import { communityLink, profileLink } from '@/lib/links'
import { Linkify } from '@/components/ui/Linkify'
import { cn } from '@/lib/cn'
import { GoneProfile } from '@/components/social/GoneProfile'
import { avatarOf, goneHandle, isGone } from '@/lib/avatars'
import { NameMark, NameMarks, Verified, type MarkName } from '@/components/brand/Verified'
import { FaceGrid } from '@/components/social/PersonCard'
import { ActivityLine } from '@/components/social/Whereabouts'
import { useWhereabouts } from '@/hooks/usePresenceStore'
import { PenIcon } from '@/components/brand/PenIcon'

/** The colour somebody chose for their page, or the house one. */
const BRAND = '#1B34E8'
const accentOf = (colour?: string | null) =>
  (colour && /^#[0-9a-f]{6}$/i.test(colour) ? colour : BRAND)

/** A number that earned its place, said in words rather than stacked in a wall. */
/**
 * The marks, in the order they are drawn after a name, each with what it
 * means. The words are `MARKS`' own `says` - one wording, here and in the
 * tooltip, rather than a second copy to drift from it.
 */
const MARK_WORDS: [MarkName, string][] = [
  ['verified', 'Verified by Kobblon'],
  ['staff', 'Kobblon staff'],
  ['klub', 'In Klub Kobblon'],
  ['guest', 'A guest account'],
]

function Fact({ icon, children }: { icon: IconDefinition; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-white/60">
      <Glyph icon={icon} className="text-xs" style={{ color: 'var(--me)' }} />
      {children}
    </span>
  )
}

export default function Profile() {
  const { username = '', id } = useParams()
  const { profile: me, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { openConversation } = useChatDock()

  const [following, setFollowingState] = useState(false)
  const [reporting, setReporting] = useState(false)
  /** The Send Brix card, which is a profile's own and nothing else's. */
  const [sending, setSending] = useState(false)
  const [about, setAbout] = useState(false)
  const [tab, setTab] = useState<'About' | 'Wall' | 'Flicks' | 'Creations' | 'Shop'>('About')
  const [bio, setBio] = useState('')
  const [writingBio, setWritingBio] = useState(false)
  const [savingBio, setSavingBio] = useState(false)
  const [picking, setPicking] = useState(false)
  /** Writing the line over your own head. */
  const [thinking, setThinking] = useState(false)

  const person = useAsync(
    async () => {
      const name = id ? await usernameById(Number(id)) : username
      return name ? getProfileByUsername(name) : null
    },
    [username, id],
  )
  const user = person.data
  const isMe = me?.id === user?.id
  const [colour, setColour] = useState<string | null>(null)
  const accent = accentOf(colour ?? user?.accent_color)

  const overview = useAsync(async () => (user ? getProfileOverview(user.id) : null), [user?.id])
  /*
   * What they are thinking, if the row lets you read it. Friends only
   * unless they said everyone, and that is the database's answer rather
   * than this page's: a thought you may not read does not arrive at all.
   */
  const thought = useAsync(async () => (user ? getThought(user.id) : null), [user?.id])
  const spaces = useAsync(
    async () => (user ? listWorldsByOwner(user.id, Boolean(isMe)) : []),
    [user?.id, isMe],
  )
  const badges = useAsync(async () => (user ? listEarnedBadges(user.id) : []), [user?.id])
  /* What they hold. Hidden ones come back only on your own page, which
     the reader decides rather than this component. */
  const passes = useAsync(async () => (user ? passesHeld(user.id) : []), [user?.id])
  /* What they kept. The Launcher records them; this is where they land. */
  const clips = useAsync(async () => (user ? mediaOf(user.id, 12) : []), [user?.id])
  const worldBadges = useAsync(
    async () => (user ? listEarnedWorldBadges(user.id) : []),
    [user?.id],
  )
  /*
   * The hours and the number. One ask, because they are read as one thing
   * and two spinners landing a beat apart in the same block reads as the
   * page thinking twice about the same question.
   */
  const hours = useAsync(async () => (user ? Promise.all([
    playtimeOf(user.id), playtimeTotal(user.id), playerScore(user.id),
  ]) : null), [user?.id])
  // Their handle, if they have said you may have it. The database decides.
  const handle = useAsync(
    async () => (user?.discord_display ? discordHandleOf(user.id) : null),
    [user?.id, user?.discord_display],
  )
  const communities = useAsync(async () => (user ? listMemberCommunities(user.id) : []), [user?.id])

  /*
   * Pages on the three lists that have no end.
   *
   * A profile is the page most likely to be a wall: somebody with sixty
   * Worlds, forty Communities and two hundred badges had all of it in
   * one scroll. Staw's rule - same amount reachable, less of it in front
   * of you at once.
   */
  const pagedWorlds = usePaged(spaces.data ?? [], 20)
  const pagedComms = usePaged(communities.data ?? [], 20)
  /* The two badge lists are drawn into one grid, so they are paged as the
     one list somebody actually sees. */
  const everyBadge = [
    ...(worldBadges.data ?? []).map((one) => ({
      id: one.id, badge: one, to: `/badge/${one.content_id}`,
    })),
    ...(badges.data ?? []).map((one) => ({
      id: one.id, badge: one, to: `/u/${one.space_owner}/${one.space_slug}`,
    })),
  ]
  const pagedBadges = usePaged(everyBadge, 24)
  const pagedPasses = usePaged(passes.data ?? [], 24)
  /* What they wear after their name, from `name_marks` and nowhere else -
     the same answer the marks beside the heading are drawn from. */
  const wears = useNameMarks(user?.id, user?.username)
  /*
   * The Worlds they kept.
   *
   * Filtered here rather than in the query: a favourite is a row pointing
   * at a World, and the World it points at can be unpublished, archived or
   * taken down afterwards. None of those should appear on somebody's page -
   * a dead card that goes nowhere reads as the profile being broken - and
   * the row is left alone, because un-favouriting somebody's World on their
   * behalf is not this page's business.
   */
  const kept = useAsync(
    async () => {
      if (!user) return []
      const all = await listFavouriteWorlds(user.id)
      return all.filter((world) => world.is_published !== false && !world.archived_at)
    },
    [user?.id],
  )

  /*
   * What they actually look like, which is the thing Staw asked for: "the
   * thing i absolutely want is the full 3d avatar, and what the person is
   * wearing".
   *
   * One call for both halves. `lookOf` is the site's single assembly of
   * somebody's look - it signs the models and carries each item's name and
   * Catalog number - so the figure standing here and the list of what it has
   * on cannot disagree, which is what two separate fetches would eventually
   * do.
   */
  const look = useAsync(async () => (user ? lookOf(user.id) : null), [user?.id])
  const names = useAsync(async () => (user ? usernameHistory(user.id) : []), [user?.id])

  const friends = useAsync(
    async () => (user ? peopleList(user.id, 'friends') : []),
    [user?.id],
  )

  /* The faces under Friends, so the dot on each is the roster's answer
     rather than the flag the row arrived with. */
  useWhereabouts(friends.data ?? [])

  /*
   * Where the two of you stand, in one answer: friends, a request either
   * way, following, blocked, ignored. A profile used to work this out by
   * reading every friendship you have and looking for their name in it.
   */
  const relationship = useAsync(
    async () => (me && user && !isMe ? standingWith(user.id) : null),
    [me?.id, user?.id, isMe],
  )

  /*
   * Your own name for them, and the editor that sets it.
   *
   * Up here with the rest of the hooks, and the comment under this one
   * says why: these two were written below the early returns, so a
   * profile that was still loading rendered two hooks fewer than the one
   * after it. That is React's #310, and it is what Staw photographed -
   * the apology screen on a page that had been working an hour earlier.
   * The rule has no exceptions: every hook runs on every render or none
   * of them do.
   */
  const mine = useNickname(user?.id)
  const [naming, setNaming] = useState(false)

  /*
   * Blocking and ignoring, with the same warnings they carry everywhere
   * else. It sits up here with the rest of the hooks: below the early
   * returns it would only run on some renders, which is not something React
   * allows and which took the whole page down with it.
   */
  const people = usePersonActions(() => {
    relationship.reload()
    friends.reload()
  })

  useTitle(user ? `${user.display_name} (@${user.username})` : 'Profile')
  useSocialCard({
    title: user ? `${user.display_name} (@${user.username}) - Kobblon` : null,
    description: user?.bio ?? (user ? `${user.display_name} on Kobblon.` : null),
    image: user?.avatar_url ?? null,
  })

  /*
   * Walking from one person to the next reuses this page, so everything it
   * holds about the last one is cleared here rather than left to be
   * overwritten: a follow state that has not arrived yet reads as not
   * following, not as whatever the last person was.
   */
  useEffect(() => {
    setFollowingState(false)
    setAbout(false)
    setThinking(false)
    setWritingBio(false)
    setTab('About')
  }, [user?.id])

  useEffect(() => {
    if (!me || !user || isMe) return
    isFollowing(me.id, user.id).then(setFollowingState)
  }, [me, user, isMe])

  useEffect(() => {
    setBio(user?.bio ?? '')
    setColour(null)
  }, [user?.id, user?.bio])

  /** Somebody writing about themselves, from their own page. */
  const saveBio = async () => {
    if (!user) return
    setSavingBio(true)
    try {
      await updateProfile(user.id, { bio: bio.trim() || null })
      toast('Saved.', 'success')
      setWritingBio(false)
      person.reload()
      refreshProfile()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'That did not save.', 'error')
    } finally {
      setSavingBio(false)
    }
  }

  /** And picking their colour, on the page the colour is for. */
  const saveColour = async (next: string) => {
    if (!user) return
    setColour(next)
    try {
      await updateProfile(user.id, { accent_color: next })
      refreshProfile()
    } catch {
      toast('That colour did not save.', 'error')
    }
  }

  // Arriving by name sends you on to the address with the number in it.
  useEffect(() => {
    if (!id && user?.content_id) navigate(profileLink(user), { replace: true })
  }, [id, user?.content_id, navigate])

  /*
   * Somebody who changed their name carries the new one in the address, and
   * a link holding the number they had before the people were renumbered is
   * rewritten to the number they have now.
   *
   * Only once the person on screen is the person the address asks for.
   * Clicking through to somebody else changes the address first and the
   * data a moment later, and rewriting in that moment sends you straight
   * back to the profile you just left - which is exactly what it did.
   */
  const asked = Number(id)
  const arrived =
    !!id && !!user && (user.content_id === asked || user.legacy_content_id === asked)
  useCanonicalPath(arrived ? profileLink(user!) : null)

  // A name somebody used to have still lands on them.
  useEffect(() => {
    if (id || person.loading || user || !username) return
    let live = true
    void addressNow('person', username).then((now) => {
      if (live && now && now.toLowerCase() !== username.toLowerCase()) {
        navigate(`/u/${encodeURIComponent(now)}`, { replace: true })
      }
    })
    return () => { live = false }
  }, [id, person.loading, user, username, navigate])

  const toggleFollow = async () => {
    if (!me || !user) return
    const next = !following
    setFollowingState(next)
    try {
      await setFollowing(me.id, user.id, next)
      overview.reload()
    } catch {
      setFollowingState(!next)
      toast('That did not save.', 'error')
    }
  }

  /*
   * Best friends, and taking a request back. One busy flag for both, because
   * they are the same button in different states and two flags would let
   * them both spin at once.
   */
  const [busyWith, setBusyWith] = useState<'best' | 'cancel' | null>(null)

  const bestFriend = async (what: 'ask' | 'yes' | 'no' | 'unbest') => {
    if (!user) return
    setBusyWith('best')
    try {
      if (what === 'ask') await askBestFriend(user.id)
      else if (what === 'yes') await answerBestFriend(user.id, true)
      else if (what === 'no') await answerBestFriend(user.id, false)
      else await unbestFriend(user.id)
      relationship.reload()
      friends.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusyWith(null)
    }
  }

  const takeBackRequest = async () => {
    if (!user) return
    setBusyWith('cancel')
    try {
      await cancelFriendRequest(user.id)
      toast('Taken back.', 'success')
      relationship.reload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusyWith(null)
    }
  }

  const addFriend = async () => {
    if (!me || !user) return
    try {
      await sendFriendRequest(me.id, user.id)
      toast('Friend request sent.', 'success')
      relationship.reload()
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

  const message = async () => {
    if (!user) return
    try {
      openConversation(await startConversation(user.id))
    } catch (err) {
      toast(err instanceof Error ? err.message : 'You can only message friends.', 'error')
    }
  }

  if (person.loading) {
    return (
      <Page className="space-y-4">
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-8 w-48" />
      </Page>
    )
  }

  if (person.error) return <Page><ErrorState message={person.error} onRetry={person.reload} /></Page>

  if (!user) {
    return (
      <Page>
        <Card>
          <EmptyState
            mood="noResults"
            title="Nobody here yet!"
            body={`There is no @${username} on Kobblon.`}
            action={<Button to="/discover">Discover Worlds</Button>}
          />
        </Card>
      </Page>
    )
  }

  /*
   * An account that is gone, or on its way.
   *
   * Staw asked for this page to be redesigned, and the thing that was
   * wrong with it is that it was a card in the middle of nothing: the
   * profile it replaced is a banner, a face over the edge of it and a
   * column of panels, and this was a small box floating where all of that
   * had been. It is the same shape as a profile now and empty inside it,
   * which is what being gone looks like - the page is still somebody's
   * page, and there is nobody in it.
   *
   * Nothing of theirs is drawn. No accent colour, because the accent was
   * theirs; the banner is the empty hatch and the face is the mark every
   * other missing picture on the site gets. Since 0331 the row itself is
   * renamed to AccountDeleted<id>, so the name printed here is the row's
   * own name and not a word painted over the top of a row that still says
   * who they were.
   */
  if (isGone(user)) {
    return (
      <Page width="narrow" className="py-5 sm:py-6">
        <GoneProfile handle={goneHandle(user)} />
      </Page>
    )
  }

  const standing = relationship.data
  const stats = overview.data
  const visits = (spaces.data ?? []).reduce((sum, world) => sum + (world.visit_count ?? 0), 0)

  return (
    <Page
      width="narrow"
      className="space-y-4 pt-6"
      /* Every accent on the page comes from here, so somebody's colour runs
         through their whole page rather than being dabbed on in places. */
      style={{ '--me': accent } as React.CSSProperties}
    >
      {/* ------------------------------------------------------- the person */}
      <section className="relative overflow-hidden kob-cut-lg border-2 border-ink-line">
        {/* Their own face, out of focus, is the backdrop: no stock banner,
            nothing everybody shares. */}
        <div className="absolute inset-0" aria-hidden="true">
          {!!avatarOf(user) && (
            <img
              src={avatarOf(user) ?? undefined}
              alt=""
              className="h-full w-full scale-125 object-cover opacity-25 blur-3xl"
            />
          )}
          <div
            className="absolute inset-0"
            style={{ background: `linear-gradient(135deg, ${accent}2e, transparent 55%)` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/40" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-4 sm:flex-row sm:p-7">
          {/*
            * The picture, which is nobody's to upload any more.
            *
            * It is a photograph of their avatar, taken again every time they
            * change it, so the way to change it is to change your avatar -
            * which is what the button over it does. The whole figure lives
            * under About, in Currently Wearing, where there is room for it
            * and for the list of what it has on; up here it was a tall card
            * pushing everything else down the page.
            */}
          {/*
            * What they are thinking, laid over the top of their picture in
            * a thinking bubble - the Launcher's bubble over a player in a
            * World, in two dimensions. It is over the picture rather than
            * above it, so writing one moves nothing. Only here: in a list
            * it is a line with no bubble, beside the dot.
            */}
          <ThoughtOver
            thought={thought.data?.body}
            face={thought.data?.face}
            mine={isMe}
            onEdit={() => setThinking(true)}
            className="shrink-0 self-center sm:self-start"
          >
            <PersonAvatar
              person={user}
              size="3xl"
              className="h-24 w-24 sm:h-28 sm:w-28"
              square
              frame={`0 0 0 3px ${accent}`}
              overlay={isMe ? (
                <Hop
                  to="/avatar"
                  aria-label="Change your avatar"
                  className="absolute inset-0 grid place-items-center gap-1 rounded-xl bg-black/55 text-[#fff] opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
                >
                  <Glyph icon={faShirt} />
                  <span className="text-tiny font-bold uppercase tracking-wide">Avatar</span>
                </Hop>
              ) : undefined}
            />
          </ThoughtOver>

          {/*
            * Room for the bubble. It is laid over the picture and reaches a
            * little past it, and the display name starts at the same height
            * - so the name moves down rather than the picture, which is the
            * one thing that must not move.
            */}
          <div className="min-w-0 flex-1">
            {/*
              * Your own name for them, where their name goes.
              *
              * Staw: it "calls ur friend like that everywhere you are with
              * them instead of their displayname but only you sees this".
              * A profile is the one page where their real name must still
              * be in sight, because this is the page you came to to find
              * out who they are - so it moves down beside the handle
              * rather than disappearing.
              */}
            <h1 className="flex flex-wrap items-center gap-2 font-display text-3xl font-extrabold sm:text-4xl">
              {mine || user.display_name}
              {/* The guest mark comes from `NameMarks` and nowhere else.
                  There used to be a word in a pill beside it saying the
                  same thing twice; Staw: "drop the text one". The staff
                  screens still spell it out, because those are lists of
                  facts about an account rather than a name on a page. */}
              <NameMarks person={user} className="text-xl" />
            </h1>

            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span>@{user.username}</span>
              {mine && (
                <>
                  <span aria-hidden="true" className="text-white/25">·</span>
                  <span className="truncate">really {user.display_name}</span>
                </>
              )}
            </p>

            {/* The three lists are links, because they are a page of their
                own rather than something to unfold here. */}
            {/* One line, always: three of these wrapping two-and-one is a
                row that looks broken rather than a row that ran out of
                space. They shrink instead. */}
            <div className="mt-4 flex flex-nowrap items-center gap-2">
              {([
                ['Friends', 'friends', friends.data?.length ?? stats?.friend_count ?? 0],
                ['Followers', 'followers', stats?.follower_count ?? 0],
                ['Following', 'following', stats?.following_count ?? 0],
              ] as const).map(([label, list, count]) => (
                <Link
                  key={label}
                  to={`${profileLink(user)}/friends?list=${list}`}
                  className="flex min-w-0 items-center gap-1.5 rounded-full border-2 border-ink-line bg-ink-card/80 px-3 py-1.5 text-sm font-bold transition-colors hover:bg-ink-hover sm:px-4"
                >
                  <span className="tabular-nums">{formatCount(count)}</span>
                  <span className="truncate text-white/60">{label}</span>
                </Link>
              ))}
            </div>

            {/*
              * A line or two of what they wrote, under the counts, with the
              * rest behind Read more - which is where Staw wants it and
              * where the page he sent puts it. The card it opens holds the
              * whole bio and the numbers nobody needs on the way past.
              */}
            <div className="mt-3 max-w-2xl">
              {user.bio ? (
                <p className="line-clamp-2 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                  {/* Staw: "we should make every link displayed on our
                      profile clickable". `Linkify` splits the words and
                      renders the addresses as anchors - it never turns
                      somebody's bio into markup, which is the one thing
                      that must not happen to text a person wrote. */}
                  <Linkify>{user.bio}</Linkify>
                </p>
              ) : (
                <p className="text-sm text-muted">
                  {isMe ? 'Say something about yourself.' : 'Nothing written yet.'}
                </p>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => { setAbout(true); if (isMe && !user.bio) setWritingBio(true) }}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-link hover:underline"
                >
                  {isMe && !user.bio
                    ? <><PenIcon className="text-xs" />Write your bio</>
                    : <><Glyph icon={faCircleInfo} className="text-xs" />Read more</>}
                </button>

              </div>
            </div>

          </div>

          <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:items-end">
            <div className="flex flex-wrap items-start justify-end gap-2">
            {isMe ? (
              <>
                {/* Your colour, changed where you can see what it does. */}
                <button
                  onClick={() => setPicking(true)}
                  aria-label="Your colour"
                  title="Your colour"
                  className="grid h-10 w-10 place-items-center kob-cut border-2 border-ink-line text-white/80 transition-colors hover:bg-ink-hover"
                  style={{ background: `${accent}33` }}
                >
                  <Glyph icon={faPalette} />
                </button>
              </>
            ) : (
              <>
                {/* Somebody you have blocked is somebody you have no
                    business doing anything with until you unblock them. */}
                {standing?.i_blocked ? (
                  <Button
                    variant="danger"
                    icon={faBan}
                    onClick={() => people.askFor({ kind: 'unblock', person: user })}
                  >
                    Blocked
                  </Button>
                ) : standing?.they_blocked ? (
                  /* The other way round, said plainly but without pointing
                     the finger: the buttons would only fail if they worked. */
                  <Button variant="subtle" icon={faBan} disabled>Unavailable</Button>
                ) : (
                  <>
                    {standing?.are_friends ? (
                      <>
                        <Button icon={faComment} onClick={message}>Chat</Button>
                        {/*
                          * Best friends, which is a step up from friends and
                          * so lives beside Chat rather than in the menu: it
                          * is something you do with a friend, not something
                          * you do about them.
                          */}
                        {standing.are_best ? (
                          <Button
                            variant="subtle"
                            icon={faHeart}
                            loading={busyWith === 'best'}
                            onClick={() => void bestFriend('unbest')}
                          >
                            Best friends
                          </Button>
                        ) : standing.best_asked_of_me ? (
                          <>
                            <Button
                              icon={faHeart}
                              loading={busyWith === 'best'}
                              onClick={() => void bestFriend('yes')}
                            >
                              Be best friends
                            </Button>
                            <Button
                              variant="ghost"
                              loading={busyWith === 'best'}
                              onClick={() => void bestFriend('no')}
                            >
                              Not now
                            </Button>
                          </>
                        ) : standing.best_asked_by_me ? (
                          <Button
                            variant="subtle"
                            icon={faClock}
                            iconName="clock-user"
                            loading={busyWith === 'best'}
                            onClick={() => void bestFriend('unbest')}
                          >
                            Asked - take it back
                          </Button>
                        ) : (
                          <Button
                            variant="subtle"
                            icon={faHeart}
                            iconName="heart-user"
                            loading={busyWith === 'best'}
                            onClick={() => void bestFriend('ask')}
                          >
                            Ask to be best friends
                          </Button>
                        )}
                      </>
                    ) : standing?.request_sent ? (
                      // Yours to take back, which is the thing somebody
                      // actually wants from a request that is going nowhere.
                      <Button
                        variant="subtle"
                        icon={faClock}
                        iconName="clock-user"
                        loading={busyWith === 'cancel'}
                        onClick={() => void takeBackRequest()}
                      >
                        Asked - take it back
                      </Button>
                    ) : standing?.request_received ? (
                      <Button icon={faUserPlus} to="/friends?list=requests">Answer their request</Button>
                    ) : (
                      <GuestGate action="add friends">
                        <Button icon={faUserPlus} onClick={addFriend} disabled={!me}>Add Friend</Button>
                      </GuestGate>
                    )}
                    {/*
                      * A bell, and the same bell as the notifications one in
                      * the topbar. Staw: "make that the follow icon (on the
                      * profiles) its the bell icon we also use for the
                      * notifications". It says what following actually does
                      * - their new Worlds come to you - where the heart only
                      * said you liked them. The person icons still belong to
                      * friendship, which is a request and an answer; the
                      * hearts on this page are best friends and kept Worlds,
                      * and the Followers and Following tabs still carry one.
                      */}
                    <Button
                      variant={following ? 'primary' : 'subtle'}
                      icon={faBell}
                      onClick={toggleFollow}
                      disabled={!me}
                    >
                      {following ? 'Following' : 'Follow'}
                    </Button>
                  </>
                )}
              </>
            )}

            <Menu
              label={`More about ${user.display_name}`}
              align="right"
              /*
                * The same button as Follow beside it, in a square - and the
                * one the whole site shares now. Staw: "make it so the more
                * button be similar to the follow button", and later "use the
                * one we use on the profile page" everywhere. `MoreButton` is
                * this button, so the dozen hand-rolled "..." triggers cannot
                * drift apart from it.
                */
              trigger={<MoreButton />}
              /*
                * What you can do *for* them, then what you can do *about*
                * them, with a line between. `itemsFor` draws the second
                * half and puts the lines in; this half is the two that are
                * only on a profile.
                */
              items={[
                /*
                 * Your own name for them, where the rest of what you can
                 * do about somebody lives. It was a button under their
                 * handle, which put a private note about one person on
                 * the same line as their public name.
                 */
                ...(me && !isMe && standing?.are_friends
                  ? [{
                      label: mine ? 'Change your name for them' : 'Give them a nickname',
                      icon: faPen,
                      onSelect: () => setNaming(true),
                    }]
                  : []),
                ...(me && !isMe && !standing?.i_blocked
                  ? [{
                      label: 'Send Brix',
                      icon: faCoins,
                      onSelect: () => setSending(true),
                    }]
                  : []),
                {
                  label: 'Copy link',
                  icon: faLink,
                  onSelect: () => {
                    void navigator.clipboard?.writeText(window.location.href)
                    toast('Link copied.', 'success')
                  },
                },
                ...(me && !isMe
                  ? people.itemsFor(
                      user,
                      {
                        are_friends: standing?.are_friends,
                        i_blocked: standing?.i_blocked,
                        i_ignore: standing?.i_ignore,
                      },
                      { onReport: () => setReporting(true) },
                    )
                  : []),
              ]}
            />
            </div>

            {/* Where they are, when they are somewhere, under the buttons
                rather than wedged between the name and the counts. Nothing
                is drawn when they are not in a World. */}
            <ActivityLine person={user} isMe={isMe} className="w-full sm:w-80" />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- the two */}
      <Folder
        accent={accent}
        label="About them, or what they made"
        bodyClassName="p-4 sm:p-4"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'About', label: 'About', icon: faCircleInfo },
          /* Staw's "profile wall": where people write to you. Gone
             entirely when they have turned it off, because an empty wall
             with no box reads as broken rather than as closed. Your own
             stays, so you can still see what is on it and turn it back
             on from Settings. */
          ...(user.wall_policy === 'nobody' && !isMe
            ? []
            : [{ value: 'Wall' as const, label: 'Wall', icon: faComment }]),
          /* Staw: "we should add a 'flicks!' tab ... on the people's
             profile too (and u see all of their flicks and when u click
             on it it leads to the flicks page to see that flick)". */
          { value: 'Flicks', label: 'Flicks', icon: faFilm, ours: 'flicks' as const },
          { value: 'Creations', label: 'Creations', icon: faShapes },
          /* Green, like a World's store and every other place money is. */
          { value: 'Shop', label: 'Shop', icon: faBagShopping, tone: 'space' },
        ]}
      >

      {/*
        * Their shop: what they sell, rather than everything they have made.
        *
        * The two are not the same list and the difference is the whole
        * reason this tab exists - Creations is a portfolio, a shop is a
        * shelf. Nothing waiting to be looked at is here; that lives in
        * Create, where it can say what it is waiting for.
        */}
      {tab === 'Wall' && (
        <Wall person={{ id: user.id, display_name: user.display_name }} />
      )}

      {/* A grid of stills. Pressing one opens the feed on that flick,
          which is where a flick is watched - sound, comments and the
          next one underneath. A second smaller player on a profile
          would be two things to build and two to keep right. */}
      {tab === 'Flicks' && <FlickShelf ownerId={user.id} mine={isMe} />}

      {tab === 'Shop' && (
        <div className="space-y-4">
          {/*
            * How much they have sold, over the shelf it was sold from.
            * Staw: "the catalog sales statistics goes into the shop tab".
            * It sat with World visits and assets made under Creations,
            * which put a sales figure under a portfolio and left the shop
            * with no number on it at all.
            */}
          <Places who={user.id} boards={['sales']} />
          <Shop
            owner={{ user: user.id }}
            who={user.display_name}
            handle={user.username}
            isMine={isMe}
          />
        </div>
      )}

      {/* Staw crossed out everything under the composer on the Wall tab:
          what somebody is wearing, their friends, their Communities and
          their favourites all belong to About. A tab that shows another
          tab's content under its own is not a tab. */}
      {/*
        * About's own content, and only under About.
        *
        * Staw crossed this out in red once already, when the Wall tab
        * was showing what somebody is wearing and who their friends
        * are underneath the wall. Adding Flicks made the same hole
        * again, because the list of tabs that are *not* About is
        * written here by name and a new tab is not in it by default.
        *
        * A tab showing another tab's content under its own is not a
        * tab.
        */}
      {tab === 'Shop' || tab === 'Wall' || tab === 'Flicks' ? null : tab === 'Creations' ? (
        <div className="space-y-4">
          {/*
            * Staw: "the 'their creator page' goes in the 'creations' tab".
            *
            * There is no creator page any more - it was a second, thinner
            * shelf of the same content the Marketplace already searches, so
            * seeing everything somebody has made is that search with their
            * name in it rather than a page of its own.
            */}
          <div className="space-y-4">
            <div className="flex items-center justify-end">
              <Button size="sm" variant="subtle" icon={faShapes} to={`/create/marketplace?by=${user.username}`}>
                Everything they have made
              </Button>
            </div>

            {/* What they have made, counted, with their place on the board
                where they are on one. Same read as the Leaderboards page.
                Catalog sales is not here; it is over their shelf, in Shop. */}
            <Places who={user.id} boards={['visits', 'assets']} />
          </div>

          <Slab
            title="Worlds"
            icon={worldIcon}
          >

            {spaces.loading && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {[0, 1, 2].map((i) => <SpaceCardSkeleton key={i} />)}
              </div>
            )}

            {!spaces.loading && !spaces.data?.length && (
              <Card>
                <EmptyState
                  mood="noResults"
                  title={isMe ? 'Nothing made yet!' : 'No Worlds yet'}
                  body={
                    isMe
                      ? 'Build one in Workspace, hit publish, and it is on this page four seconds later!'
                      : `${user.display_name} has not published anything yet. Early days!`
                  }
                  action={undefined}
                />
              </Card>
            )}

            {/* Pages. Somebody with sixty Worlds had sixty cards in one
                scroll, which is the density rule's whole point. */}
            {!!spaces.data?.length && (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {pagedWorlds.slice.map((world) => <WorldCard key={world.id} world={world} />)}
                </div>
                {pagedWorlds.pages > 1 && (
                  <div className="mt-4 flex justify-center">
                    <Pages
                      page={pagedWorlds.page}
                      pages={pagedWorlds.pages}
                      onGo={pagedWorlds.go}
                      label="Pages of Worlds"
                    />
                  </div>
                )}
              </>
            )}
          </Slab>

        </div>
      ) : (
        <div className="space-y-4">
          {/* --------------------------------------------- currently wearing */}
          {/*
            * Them, standing there, and everything they have on beside them.
            *
            * This is the shape Staw asked for and it is the right one: the
            * figure is the thing people recognise each other by, and a hat
            * you like with nowhere to go from it is a dead end - so every
            * piece is a link to its page in the Catalog. It sits under
            * About rather than at the top, because at the top it was a tall
            * card pushing the whole page down.
            */}
          <Slab
            title="Wearing right now"
            icon={faShirt}
          >
            <WearingPanel look={look.data ?? null} loading={look.loading} />
          </Slab>

          {/* `spill`, because each face carries a hover card that hangs
              below it and a box clips its own children. */}
          <Slab
            spill
            title={<>Friends{friends.data?.length ? ` (${friends.data.length})` : ''}</>}
            icon={faUsers}
            ours="users"
            aside={
              <Link
                to={`${profileLink(user)}/friends`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-link hover:underline"
              >
                See all
                <Glyph icon={faArrowRight} className="text-tiny" />
              </Link>
            }
          >
            {/* Somebody's friends, so `users` - `people` is people in
                general and communities, which is the heading below. */}

            {friends.loading && (
              <div className="grid grid-cols-3 gap-4 sm:grid-cols-5 lg:grid-cols-8">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-16 rounded-full" />)}
              </div>
            )}

            {!friends.loading && !friends.data?.length && (
              <p className="text-sm text-muted">
                {isMe ? 'Nobody yet. Add somebody from their profile.' : 'No friends yet.'}
              </p>
            )}

            {/* Eight, like the row Staw sent, and the rest behind See all. */}
            {!!friends.data?.length && <FaceGrid people={friends.data.slice(0, 8)} />}
          </Slab>

          {!!communities.data?.length && (
            <Slab
              title="Communities"
              icon={faUsers}
            >
              {/*
                * The emblem big and square with the name under it, which is
                * how the page Staw sent shows a group: a community is a
                * picture people recognise before it is a name.
                */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {pagedComms.slice.map((community) => (
                  <Link
                    key={community.id}
                    to={communityLink(community)}
                    className="group rounded-2xl transition-colors"
                  >
                    {/*
                      * The main one wears a ring and says so. It is already
                      * first - `member_communities` orders by it - and
                      * first on its own is not something anybody reads as
                      * meaning anything.
                      */}
                    <div className="relative">
                      <Emblem
                        src={community.icon_url}
                        name={community.name}
                        rounded="rounded-xl"
                        className={cn(
                          'aspect-square h-auto w-full text-3xl transition-colors group-hover:brightness-110',
                          community.is_primary && 'ring-2 ring-brand-bright ring-offset-2 ring-offset-ink',
                        )}
                      />
                      {community.is_primary && (
                        <span className="absolute -right-1.5 -top-1.5 grid size-7 place-items-center rounded-full border-2 border-ink bg-brand text-mini text-on-art">
                          <Glyph icon={faStar} />
                        </span>
                      )}
                    </div>
                    <p className="mt-2 flex items-center gap-1.5 text-sm font-bold group-hover:text-link">
                      <span className="truncate">{community.name}</span>
                      {community.is_verified && <Verified className="shrink-0 text-xs" />}
                    </p>
                    <p className="text-xs text-muted">
                      {community.is_primary
                        ? 'Their main Community'
                        : `${formatCount(community.member_count)} members`}
                    </p>
                  </Link>
                ))}
              </div>
              {pagedComms.pages > 1 && (
                <div className="mt-4 flex justify-center">
                  <Pages
                    page={pagedComms.page}
                    pages={pagedComms.pages}
                    onGo={pagedComms.go}
                    label="Pages of Communities"
                  />
                </div>
              )}
            </Slab>
          )}

          {/* ------------------------------------- the ones they favourited */}
          {/*
            * Staw: "make that we see favourited worlds onto profiles".
            *
            * Under Friends and Communities rather than in Creations,
            * because this is not something they made - it is something
            * they like, which is what the About side of a profile is for.
            *
            * Drawn only when there is something to draw. An empty
            * "Favourites" heading on every profile on the platform is a
            * row of nothing that teaches people the feature is broken; the
            * one person who should be told the list is empty is the owner,
            * and they already know.
            */}
          {!!kept.data?.length && (
            <Slab
              title={<>{/* Staw: favourited Worlds, with our own star. "Kept" was a word for it that nothing else on the platform uses - the button that puts a World here says favourite. */} Favourited Worlds</>}
              icon={faStar}
              ours="favourite"
              aside={
                <span className="text-xs text-muted">
                  {formatCount(kept.data.length)}{' '}
                  {kept.data.length === 1 ? 'World' : 'Worlds'}
                </span>
              }
            >
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {kept.data.slice(0, 10).map((world) => (
                  <WorldCard key={world.id} world={world} />
                ))}
              </div>
            </Slab>
          )}

          {/*
            * What they have kept out of a World: clips and pictures, one
            * wall. Staw's own word for the two of them together is media,
            * and a profile with a Clips shelf and no pictures was telling
            * half the story depending on which button they pressed in the
            * Launcher.
            *
            * Drawn only when there are some. A profile is not the place to
            * tell somebody that a feature they have never used exists.
            */}
          {!!clips.data?.length && (
            <Slab
              title="Media"
              icon={faFilm}
            >
              <MediaGallery items={clips.data} />
            </Slab>
          )}

          {!!(badges.data?.length || worldBadges.data?.length) && (
            <Slab
              title="Badges"
              icon={faAward}
              aside={
                hours.data?.[2]
                  ? <span className="text-xs font-bold text-muted tabular-nums">
                      {formatCount(hours.data[2])} score
                    </span>
                  : undefined
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {/* Its own page where the badge belongs to one of their
                    Worlds, the World's page where it was earned somewhere
                    else. Staw asked for a page for each of these, and
                    this tile is where anybody meets one. The address is
                    worked out above, where the two lists are joined. */}
                {pagedBadges.slice.map(({ id, badge, to }) => (
                  <Link key={id} to={to}>
                    <BadgeTile
                      badge={{ ...badge, awarded_count: 0 }}
                      earned
                      className="h-full transition-colors hover:border-brand/60"
                    />
                  </Link>
                ))}
              </div>
              {pagedBadges.pages > 1 && (
                <div className="mt-4 flex justify-center">
                  <Pages
                    page={pagedBadges.page}
                    pages={pagedBadges.pages}
                    onGo={pagedBadges.go}
                    label="Pages of badges"
                  />
                </div>
              )}
            </Slab>
          )}

          {!!passes.data?.length && (
            <Slab title="Gamepasses" icon={faBagShopping}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {pagedPasses.slice.map((pass) => (
                  <Link
                    key={pass.id}
                    to={`/pass/${pass.content_id}`}
                    className={cn(
                      'kob-cut border-2 border-ink-line bg-ink-card p-3 text-center transition-colors hover:border-brand/60',
                      /* A hidden one is only ever on your own page, and it
                         says so by being quiet rather than by a label. */
                      !pass.shown && 'opacity-50',
                    )}
                  >
                    <span className="mx-auto grid h-16 w-16 place-items-center overflow-hidden rounded-xl bg-media">
                      {pass.icon_url
                        ? <img src={pass.icon_url} alt="" className="h-full w-full object-contain" />
                        : <Glyph icon={faBagShopping} className="text-muted" />}
                    </span>
                    <span className="mt-2 block truncate text-xs font-bold">{pass.name}</span>
                    <span className="block truncate text-tiny text-muted">{pass.world_name}</span>
                  </Link>
                ))}
              </div>
            </Slab>
          )}

        </div>
      )}
      </Folder>

      {/* ------------------------------------------------------------ about */}
      {/*
        * The nickname editor.
        *
        * One field, two buttons, and the rules said out loud: it is
        * private, and it may be anything. The length is the only rule and
        * the field holds to it, so nobody is told off by the server for a
        * cap they were not shown.
        */}
      <NicknameDialog
        open={naming}
        onClose={() => setNaming(false)}
        who={user.id}
        realName={user.display_name}
        mine={mine}
      />

      <Dialog
        open={about}
        onClose={() => { setAbout(false); setWritingBio(false) }}
        title={`About @${user.username}`}
        size="md"
      >
        <div className="space-y-4">
          <section>
            {writingBio ? (
              <div className="space-y-2">
                <Textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={300}
                  placeholder="Say something about yourself."
                  hint={`${bio.length}/300`}
                  className="min-h-[7rem]"
                />
                <div className="flex gap-2">
                  <Button variant="yes" size="sm" loading={savingBio} onClick={saveBio}>Save</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => { setBio(user.bio ?? ''); setWritingBio(false) }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                  {user.bio ? <Linkify>{user.bio}</Linkify> : 'Nothing written yet.'}
                </p>
                {isMe && (
                  <button
                    onClick={() => setWritingBio(true)}
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-link hover:underline"
                  >
                    <Glyph icon={faPen} className="text-tiny" />
                    Edit bio
                  </button>
                )}
              </>
            )}
          </section>

          <section>
            {/*
              * Staw: "rename 'previous usernames' to 'previously known as'".
              * It is every name this account has ever held and let go of,
              * in the order they were let go - including one taken back
              * and then left again, which appears once because a list of
              * names is a list of names and not a diary.
              */}
            <h3 className="mb-2 font-display text-base font-extrabold">Previously known as</h3>
            {names.data?.length ? (
              <div className="flex flex-wrap gap-2">
                {names.data.map((row) => (
                  <span
                    key={row.username}
                    className="rounded-full border-2 border-ink-line bg-ink-raised px-3 py-1 text-xs font-bold text-white/70"
                  >
                    @{row.username}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">Just this one!</p>
            )}
          </section>

          {/*
            * Hours, in words.
            *
            * It was a band of its own on the page - two big tiles and a
            * list of Worlds with their art. Staw moved it in here and
            * asked for text only, which is the right call for a card this
            * narrow: the number is the point, and a cover picture beside
            * it is furniture.
            */}
          {!!hours.data && (hours.data[1] > 0 || hours.data[2] > 0) && (
            <section>
              <h3 className="mb-2 font-display text-base font-extrabold">Hours</h3>
              <div className="space-y-1.5">
                <Fact icon={faClock}>
                  {playedFor(hours.data[1])} played
                </Fact>
                <br />
                <Fact icon={faAward}>
                  {formatCount(hours.data[2])} score
                </Fact>
              </div>

              {!!hours.data[0].length && (
                <ul className="mt-2.5 space-y-1 text-sm">
                  {hours.data[0].map((one) => (
                    <li key={one.world_id} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-white/75">{one.name}</span>
                      <span className="shrink-0 font-bold tabular-nums text-white/55">
                        {playedFor(one.seconds)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/*
            * The marks after their name, written out.
            *
            * The same answer `NameMarks` draws - `name_marks`, the
            * database and nothing else - said in words, because a tick and
            * a hard hat at twelve pixels are a quiz. Nothing is listed for
            * somebody who wears none; an empty heading saying so is worse
            * than no heading.
            */}
          {!!wears?.length && (
            <section>
              <h3 className="mb-2 font-display text-base font-extrabold">Kobblon badges</h3>
              <ul className="space-y-1.5">
                {MARK_WORDS.filter(([which]) => wears.includes(which)).map(([which, says]) => (
                  <li key={which} className="flex items-center gap-2 text-sm text-white/75">
                    <NameMark which={which} />
                    {says}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/*
            * Connections.
            *
            * Only what you are allowed to see: `discord_handle_of` decides
            * that in the database, against the visibility they chose, and
            * a handle that comes back null is not shown as a greyed-out
            * row saying somebody has a Discord - that would be the thing
            * the setting is for, leaked as a hint.
            */}
          {(handle.data || (isMe && user.discord_display)) && (
            <section>
              <h3 className="mb-2 font-display text-base font-extrabold">Connections</h3>
              <p className="inline-flex items-center gap-2 rounded-lg border-2 border-ink-line bg-ink-raised px-2.5 py-1.5 text-sm font-bold">
                <Glyph icon={faDiscord} className="text-[#5865F2]" />
                {handle.data ? `@${handle.data}` : user.discord_display}
              </p>
              {isMe && (
                <p className="mt-1.5 text-xs text-muted">
                  {user.discord_visibility === 'everyone'
                    ? 'Everyone can see this.'
                    : user.discord_visibility === 'friends'
                      ? 'Your friends can see this.'
                      : 'Only you can see this. Change that in Settings.'}
                </p>
              )}
            </section>
          )}

          <section>
            <h3 className="mb-2 font-display text-base font-extrabold">Numbers</h3>
            <div className="space-y-1.5">
              <Fact icon={faClock}>
                Here since {new Date(user.created_at).toLocaleDateString('en-GB', {
                  day: 'numeric', month: 'long', year: 'numeric',
                })}
              </Fact>
              <br />
              <Fact icon={faCubes}>
                {formatCount(spaces.data?.length ?? 0)}{' '}
                {spaces.data?.length === 1 ? 'World' : 'Worlds'}
              </Fact>
              <br />
              <Fact icon={faEye}>{formatCount(visits)} visits to them</Fact>
            </div>
          </section>
        </div>
      </Dialog>

      {/* Making your page yours, on your page. */}
      <Dialog
        open={picking}
        onClose={() => setPicking(false)}
        title="Your colour"
        description="It runs through your whole page."
        size="sm"
        footer={<Button onClick={() => setPicking(false)}>Done</Button>}
      >
        <ColourPicker value={accent} onChange={saveColour} />
      </Dialog>

      {me && !isMe && (
        <SendBrixDialog
          open={sending}
          onClose={() => setSending(false)}
          to={user.id}
          name={user.display_name}
        />
      )}

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="profile"
        targetId={user.id}
        targetName={user.display_name}
      />

      {isMe && (
        <ThoughtDialog
          open={thinking}
          onClose={() => setThinking(false)}
          thought={thought.data?.body}
          face={thought.data?.face}
          onSave={async (next) => {
            try {
              if (next.thought) await setThought(user.id, { body: next.thought, face: next.face })
              else await clearThought(user.id)
              /* And on the wall, if they asked. The post is a separate
                 thing from that moment on: changing the thought later
                 does not rewrite what people already replied to. */
              if (next.post && next.thought) {
                await postToWall({ wall: user.id, body: next.thought })
                toast('Up on your wall!', 'success')
              }
              thought.reload()
            } catch (err) {
              toast(err instanceof Error ? err.message : 'That did not save.', 'error')
            }
          }}
        />
      )}

      {people.dialog}
    </Page>
  )
}


/**
 * Giving somebody a name only you see.
 *
 * Deliberately plain about what it is: "Only you can see this" is the
 * whole feature, and a person deciding whether to write something unkind
 * about a friend should know before they type it rather than after.
 */
function NicknameDialog({ open, onClose, who, realName, mine }: {
  open: boolean
  onClose: () => void
  who: string
  realName: string
  mine?: string
}) {
  const say = useToast()
  const [word, setWord] = useState(mine ?? '')
  const [saving, setSaving] = useState(false)

  /* Opened again after a change elsewhere: start from what is stored. */
  useEffect(() => { if (open) setWord(mine ?? '') }, [open, mine])

  const put = async (next: string | null) => {
    setSaving(true)
    try {
      await putNickname(who, next)
      onClose()
    } catch (wrong) {
      say(wrong instanceof Error ? wrong.message : 'That did not save.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Your name for ${realName}`}
      description="Only you can see this. It replaces their name everywhere you two turn up together."
      size="sm"
      footer={(
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="yes"
            loading={saving}
            disabled={!word.trim()}
            onClick={() => void put(word.trim())}
          >
            Save
          </Button>
          {!!mine && (
            <Button variant="ghost" disabled={saving} onClick={() => void put(null)}>
              Use their real name
            </Button>
          )}
        </div>
      )}
    >
      <label className="block">
        <span className="sr-only">Nickname</span>
        <input
          value={word}
          onChange={(e) => setWord(e.target.value.slice(0, 32))}
          placeholder={realName}
          autoFocus
          className="h-11 w-full rounded-xl border-2 border-ink-line bg-ink-raised px-4 text-sm font-bold outline-none transition-colors placeholder:text-white/25 focus:border-brand"
        />
      </label>
      <p className="mt-2 text-xs text-muted">
        Anything you like - spaces, punctuation, emoji. {32 - word.length} left.
      </p>
    </Dialog>
  )
}
