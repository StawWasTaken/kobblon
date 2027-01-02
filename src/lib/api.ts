import { myId } from './me'
import { supabase } from './supabase'
import {
  canPreview, previewOf, previewOfUrl, PREVIEW_TYPE, PREVIEW_EXTENSION,
  CARD_MARK, cardIsCurrent,
} from './preview'
import { shrink, squareSticker, BUDGET, FOREVER } from './shrink'
import { drawPortrait, drawItemCard, type PortraitLook } from './portrait'
import { formatOf, socketFor, type WornFit } from '@/engine'
import { FLOOR_FACE } from './mannequin'
import { plainFace } from './plainFace'
/* Static, and safe to be: `headshots` imports this module back, but only
   inside a function, so nothing here runs at import time. */
import { markLookChanged } from './headshots'
import { timeAgo } from './format'
import { flickNumber } from './kinds'
import type { NamedPicture } from './stickers'
import { nameOf } from './avatars'
import type { PlatformEvent, EventPrize, EventTheme, EventButton } from './event'
import type {
  ActivityEvent, AssetKind, BoardRow, BoardSide, Community, EarnedBadge,
  ForumPerson, ForumRelated, ForumTagOption, ForumWritten, MarketAsset,
  OwnerBoard, PersonPlace, WorldBoard, WorldBoardRow,
  MemberCommunity, Message, Notification, OwnAsset, PixelTransaction, PlatformStats, Profile,
  ProfileOverview, Space, SpaceBadge, SpaceCategory, SpaceMessage, SpaceStats, Conversation,
  CommunityMember, CommunityOverview, CommunityPost, CommunityRank, CommunityRequest,
  CommunityRelation, CommunityBan, CommunityAuditEntry,
  AssetPageItem, AssetDay, CreatorAssetRow, Collaborator, UsernameRecord,
  AssetRequest, OwnedAsset, AssetReview, CreatorPage,
  CommunityEvent, EventPage, EventAttendee, BuildTarget, CommunityMoneyRow,
  AccountStanding, AccountLock, Violation, Appeal, Letter, Ticket, TicketMessage, TicketTopic,
  World, WorldDevice, WorldRegion, Quest, QuestCounted, QuestRequest, StaffCommunity,
  Behaviour, ModerationRow, StaffModerationRow, TicketDevice, TicketKind,
  WorldGenre, WorldMedium, WorldMaturity, WorldStanding, AvatarRule, AvatarPiece, AvatarItem, AvatarKind, AvatarSlot,
  TicketStatus, BehaviourBand, ViolationAction, ModeratedBy,
  ForumBoard, ForumTopic, ForumReply, ForumSort, ForumStatus, Thought,} from '@/types/db'
import { kindLabels, kindMaxBytes, kindMaxLabel } from '@/lib/kinds'

const SPACE_FIELDS =
  'id, owner_id, slug, name, description, category, cover_url, is_published, visit_count, ' +
  'like_count, favorite_count, dislike_count, update_count, published_at, created_at, updated_at, ' +
  'emblem_url, thumbnail_urls, genre, content_id, ' +
  'chat_enabled, chat_greeting, chat_slowmode_seconds, ' +
  'owner:profiles!spaces_owner_id_fkey (id, username, display_name, avatar_url, is_online, is_admin, is_guest)'

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message)
  return result.data as T
}

// ------------------------------------------------------------------ public

export async function getPlatformStats(): Promise<PlatformStats> {
  const rows = unwrap(await supabase.rpc('platform_stats'))
  return (Array.isArray(rows) ? rows[0] : rows) as PlatformStats
}

export async function getRecentActivity(limit = 12): Promise<ActivityEvent[]> {
  return unwrap(await supabase.rpc('recent_activity', { limit_count: limit })) ?? []
}

// ------------------------------------------------------------------ spaces

export type SpaceSort = 'trending' | 'new' | 'popular'

export async function listSpaces(options: {
  sort?: SpaceSort
  category?: SpaceCategory | 'all'
  search?: string
  limit?: number
} = {}): Promise<Space[]> {
  const { sort = 'trending', category = 'all', search, limit = 24 } = options
  let query = supabase.from('spaces').select(SPACE_FIELDS).eq('is_published', true).limit(limit)

  if (category !== 'all') query = query.eq('category', category)
  if (search?.trim()) query = query.ilike('name', `%${search.trim()}%`)

  query = sort === 'new'
    ? query.order('published_at', { ascending: false })
    : sort === 'popular'
      ? query.order('like_count', { ascending: false })
      : query.order('visit_count', { ascending: false })

  return (unwrap(await query) as unknown as Space[]) ?? []
}

export async function listSpacesByOwner(ownerId: string, includeDrafts: boolean): Promise<Space[]> {
  let query = supabase.from('spaces').select(SPACE_FIELDS).eq('owner_id', ownerId)
  if (!includeDrafts) query = query.eq('is_published', true)
  return (unwrap(await query.order('updated_at', { ascending: false })) as unknown as Space[]) ?? []
}

export async function getSpace(username: string, slug: string): Promise<Space | null> {
  const owner = await getProfileByUsername(username)
  if (!owner) return null
  const { data, error } = await supabase
    .from('spaces').select(SPACE_FIELDS).eq('owner_id', owner.id).eq('slug', slug).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Space | null) ?? null
}

export async function logSpaceUpdate(spaceId: string, note: string) {
  unwrap(await supabase.from('space_updates').insert({ space_id: spaceId, note: note || null }).select('id').single())
}

export async function leaveSpace() {
  await supabase.rpc('leave_space')
}

export async function hasLiked(spaceId: string, userId: string) {
  const { data } = await supabase
    .from('space_likes').select('space_id').eq('space_id', spaceId).eq('user_id', userId).maybeSingle()
  return Boolean(data)
}

/*
 * Guests are kept out of anything that leaves a mark, by the database rather
 * than by hiding buttons. That refusal arrives as a policy error, which is
 * nobody's idea of an explanation, so it is turned into a sentence here
 * rather than at every button that could hit it.
 */
const guestWords: Record<string, string> = {
  /* The tables are still called `space_*` and that is fine - a column name
     is nobody's problem. These are sentences a person reads, so they say
     World, which is what the thing has been called since it stopped being
     a Space. */
  space_likes: 'Guests cannot like Worlds. Make an account and you can.',
  space_dislikes: 'Guests cannot rate Worlds. Make an account and you can.',
  space_favorites: 'Guests cannot keep Worlds. Make an account and you can.',
  space_watchers: 'Guests cannot follow a World. Make an account and you can.',
}

function markError(table: string, message: string) {
  return new Error(
    message.includes('row-level security')
      ? guestWords[table] ?? 'Guests cannot do that. Make an account and you can.'
      : message,
  )
}

export async function setLiked(spaceId: string, userId: string, liked: boolean) {
  const result = liked
    ? await supabase.from('space_likes').insert({ space_id: spaceId, user_id: userId })
    : await supabase.from('space_likes').delete().eq('space_id', spaceId).eq('user_id', userId)
  if (result.error) throw markError('space_likes', result.error.message)
}

// ---------------------------------------------------------------- profiles

/** The name behind a number, for a link like /u/1042/stawrer. */
/**
 * Where an address that has moved goes now: a Space or Community slug that
 * changed with its name, or a username somebody used to have.
 */
export async function addressNow(
  kind: 'space' | 'community' | 'person',
  old: string,
): Promise<string | null> {
  return (unwrap(await supabase.rpc('address_now', { kind, old_slug: old })) as string | null) ?? null
}

// ------------------------------------------------------------------ Discord

/**
 * Starting a Discord link. The function answers with where to send somebody;
 * the exchange, and the writing of the tie, happen where the secret lives.
 */
export async function startDiscordLink(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ url: string }>('discord/start')

  if (error) {
    /*
     * Saying "not set up" for every failure hid a missing deployment behind a
     * missing secret. The function says which it is; anything else is said as
     * itself.
     */
    const status = (error as { context?: { status?: number } }).context?.status
    if (status === 404) throw new Error('The Discord function is not deployed yet.')
    if (status === 503) throw new Error('Discord is not set up on this Kobblon yet.')
    if (status === 401) throw new Error('Sign in again, then try connecting Discord.')
    throw new Error(error.message || 'Discord could not be reached just now.')
  }

  if (!data?.url) throw new Error('Discord did not say where to go.')
  return data.url
}

export async function unlinkDiscord() {
  unwrap(await supabase.rpc('unlink_discord'))
}

/** Who may see your Discord handle. Your display name is on your profile either way. */
export type DiscordVisibility = 'everyone' | 'friends' | 'nobody'

export async function setDiscordVisibility(whoSees: DiscordVisibility) {
  unwrap(await supabase.rpc('set_discord_visibility', { who_sees: whoSees }))
}

/** Somebody's handle, when they have said you may have it. */
export async function discordHandleOf(userId: string): Promise<string | null> {
  return (unwrap(await supabase.rpc('discord_handle_of', { target: userId })) as string | null) ?? null
}

/** The Kobblon account a Discord id belongs to, if it belongs to one. */
export async function profileByDiscord(
  discord: string,
): Promise<{ username: string; content_id: number | null } | null> {
  const rows = unwrap(await supabase.rpc('profile_by_discord', { discord }))
  return (Array.isArray(rows) ? rows[0] : rows) ?? null
}

export async function usernameById(contentId: number): Promise<string | null> {
  return (unwrap(await supabase.rpc('username_by_id', { target: contentId })) as string | null) ?? null
}

export async function spaceById(contentId: number): Promise<{ owner_username: string; slug: string } | null> {
  const rows = unwrap(await supabase.rpc('space_by_id', { target: contentId })) as
    { owner_username: string; slug: string }[]
  return rows?.[0] ?? null
}

export async function communitySlugById(contentId: number): Promise<string | null> {
  return (unwrap(await supabase.rpc('community_by_id', { target: contentId })) as string | null) ?? null
}

/**
 * Somebody's whole profile row, by id.
 *
 * Asked for by the applications session: an application that has a person's
 * id and wants their name and picture had nothing to call, and the way
 * round it is reading `profiles` directly, which is a second copy of a
 * query and the first thing that goes stale when a column moves.
 *
 * Row-level security decides what comes back, exactly as it does for the
 * site - this adds no reach.
 */
export async function getProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Profile | null) ?? null
}

export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles').select('*').ilike('username', username).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Profile | null) ?? null
}

/**
 * Everyone matches, yourself included: People is a directory, not a list of
 * strangers, so searching your own name has to find you. Friends passes
 * `excludeId` because you cannot befriend yourself.
 */
export async function searchProfiles(
  term: string, excludeId?: string, limit = 12,
): Promise<Profile[]> {
  if (!term.trim()) return []
  let query = supabase.from('profiles').select('*')
    .or(`username.ilike.%${term.trim()}%,display_name.ilike.%${term.trim()}%`)
    .order('username').limit(limit)
  if (excludeId) query = query.neq('id', excludeId)
  return (unwrap(await query) as Profile[]) ?? []
}

export type PeopleSort = 'active' | 'new' | 'name'

/**
 * Everybody, for the People page. Unlike searchProfiles this leaves nobody
 * out: your own account is in the list, and so are guests, because they are
 * here the same as anybody else and hiding them would be a lie about who is
 * on the platform.
 */
/**
 * People, a page at a time.
 *
 * `page` counts from zero. One row more than asked for is fetched and
 * then dropped, which is how `more` is known without a second query: a
 * `count: 'exact'` over `profiles` with an `ilike` on three columns is a
 * scan of the table to draw a number nobody reads. `Pages` is written for
 * exactly this - with no total it draws the page you are on between two
 * arrows and no last button, rather than a greyed-out end that would work
 * if we had bothered to count.
 */
export async function listPeople(
  { search = '', sort = 'active', limit = 48, page = 0 }:
  { search?: string; sort?: PeopleSort; limit?: number; page?: number } = {},
): Promise<{ people: Profile[]; more: boolean }> {
  const from = Math.max(0, page) * limit
  let query = supabase.from('profiles').select('*').range(from, from + limit)

  const term = search.trim()
  if (term) query = query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%,bio.ilike.%${term}%`)

  query = sort === 'new'
    ? query.order('created_at', { ascending: false })
    : sort === 'name'
      ? query.order('username')
      : query.order('is_online', { ascending: false }).order('last_seen_at', { ascending: false })

  const all = (unwrap(await query) as Profile[]) ?? []
  return { people: all.slice(0, limit), more: all.length > limit }
}

/**
 * A guest deciding to stay. The email and password are linked to the same
 * account by Supabase before this runs, so nothing they did is lost.
 */
export async function claimGuestAccount(details: {
  username: string
  displayName: string
  birthDate: string
  gender: string
  avatarUrl: string | null
}) {
  unwrap(await supabase.rpc('claim_guest_account', {
    new_username: details.username,
    new_display_name: details.displayName,
    new_birth_date: details.birthDate,
    new_gender: details.gender || null,
    new_avatar_url: details.avatarUrl,
  }))
}

/** What a name change costs. The database charges it; this is for the copy. */
/*
 * What a rename costs, for the dialog to draw before it has asked.
 *
 * The server charges `username_change_cost()` and this is a copy of it, so
 * the two have to be moved together. `usernameChangeState()` below is the
 * real answer and the dialog uses it the moment it lands; this is what the
 * button says in the meantime.
 */
export const USERNAME_CHANGE_COST = 500

export async function changeUsername(name: string): Promise<string> {
  return unwrap(await supabase.rpc('change_username', { new_name: name })) as string
}

/**
 * What a rename costs and when you may make one.
 *
 * Both in one call because the dialog needs both to draw one button, and
 * because a page that works out the wait itself works it out against the
 * viewer's clock - which is how somebody whose machine is an hour fast
 * gets told they may rename, and then refused by the server.
 *
 * `nextAt` is null when there is nothing to wait for. Read that as "now",
 * not as "unknown": an account that has never changed its name has no
 * stamp, and hiding the button on a null would hide it from everybody who
 * has never used the feature.
 */
export async function usernameChangeState(): Promise<{
  cost: number
  nextAt: string | null
  waiting: boolean
}> {
  const rows = unwrap(await supabase.rpc('username_change_state')) as {
    cost: number; next_at: string | null; waiting: boolean
  }[]
  const row = rows?.[0]
  return {
    cost: row?.cost ?? USERNAME_CHANGE_COST,
    nextAt: row?.next_at ?? null,
    waiting: !!row?.waiting,
  }
}

export async function usernameHistory(userId: string): Promise<UsernameRecord[]> {
  return (unwrap(await supabase.rpc('username_history_of', { target: userId })) as UsernameRecord[]) ?? []
}

/**
 * Is this community name free, and would Kobby allow it.
 *
 * `forCommunity` is the one being renamed, so editing a word in the middle
 * of a name and putting it back does not come back as taken.
 */
export async function checkCommunityName(
  candidate: string,
  forCommunity?: string,
): Promise<{ ok: boolean; reason: string | null }> {
  const rows = unwrap(await supabase.rpc('check_community_name', {
    candidate,
    for_community: forCommunity ?? null,
  })) as { ok: boolean; reason: string | null }[]
  return rows?.[0] ?? { ok: false, reason: 'That name could not be checked.' }
}

/** The owner or an admin of the community. Free, unlike a username. */
export async function renameCommunity(community: string, name: string): Promise<string> {
  return unwrap(await supabase.rpc('rename_community', {
    target: community,
    new_name: name,
  })) as string
}

/** The names a community used to go by, newest first. */
export async function communityNameHistory(
  community: string,
): Promise<{ name: string; changed_at: string }[]> {
  const rows = unwrap(await supabase.rpc('community_name_history_of', { target: community }))
  return (rows as { name: string; changed_at: string }[]) ?? []
}

export async function updateProfile(id: string, patch: Partial<Pick<Profile,
  'display_name' | 'bio' | 'avatar_url' | 'username' | 'accent_color' | 'gender'>>) {
  unwrap(await supabase.from('profiles').update(patch).eq('id', id).select('id').single())
}

/*
 * Thoughts.
 *
 * The row decides who may read it - `privacy`, answered by row-level
 * security - so these ask for rows and trust the answer. A thought you
 * cannot read simply is not there, which is the same thing the page should
 * draw either way.
 */
export async function getThought(userId: string): Promise<Thought | null> {
  const { data, error } = await supabase
    .from('thoughts').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Thought | null) ?? null
}

/** The thoughts of a list of people, for the lines beside their names. */
export async function getThoughts(ids: string[]): Promise<Record<string, Thought>> {
  if (!ids.length) return {}
  const { data, error } = await supabase.from('thoughts').select('*').in('user_id', ids)
  if (error) throw new Error(error.message)
  const by: Record<string, Thought> = {}
  for (const one of (data ?? []) as Thought[]) by[one.user_id] = one
  return by
}

/** Writing your own. `at` is the database's to set, so it is not sent. */
export async function setThought(
  userId: string,
  next: { body: string; face: string | null; privacy?: 'everyone' | 'friends' },
) {
  unwrap(await supabase.from('thoughts').upsert({
    user_id: userId,
    body: next.body,
    face: next.face,
    ...(next.privacy ? { privacy: next.privacy } : {}),
  }).select('user_id').single())
}

/** Who may read it, without touching what it says. */
/*
 * The privacy answers, which live on the account rather than on the thing
 * they are about: somebody can set one before they have written a thought
 * or stepped into a World, and a control that only works afterwards is a
 * control that lies.
 *
 * This wrote to `thoughts.privacy` for a day, which is a column that was
 * moved to `profiles` before it shipped - so turning the thought to
 * everyone failed with nothing to show for it. Staw found it.
 */
export type Audience = 'everyone' | 'friends'

export async function setPrivacy(userId: string, patch: {
  thought_privacy?: Audience
  where_privacy?: Audience
  join_privacy?: Audience
  discord_visibility?: Audience | 'nobody'
}) {
  unwrap(await supabase.from('profiles').update(patch).eq('id', userId).select('id').single())
}

export async function setThoughtPrivacy(userId: string, privacy: Audience) {
  await setPrivacy(userId, { thought_privacy: privacy })
}

export async function clearThought(userId: string) {
  const { error } = await supabase.from('thoughts').delete().eq('user_id', userId)
  if (error) throw new Error(error.message)
}

/**
 * Saying that somebody is here, and what they are doing. Called on a minute
 * by the page frame rather than once at sign in, which is what makes the
 * little dots mean anything.
 */
export async function touchPresence(online: boolean, doing?: 'around' | 'building') {
  await supabase.rpc('touch_presence', { online, doing: doing ?? null })
}

/** Anybody who stopped saying anything is no longer online. */
export async function sweepPresence() {
  await supabase.rpc('sweep_presence')
}

// ----------------------------------------------------------------- friends

/** Where you stand with one person, answered in one go. */
export type Standing = {
  are_friends: boolean
  request_sent: boolean
  request_received: boolean
  request_id: string | null
  friendship_id: string | null
  i_follow: boolean
  follows_me: boolean
  i_blocked: boolean
  they_blocked: boolean
  i_ignore: boolean
  /** Best friends, and which way round anybody has asked. */
  are_best: boolean
  best_asked_by_me: boolean
  best_asked_of_me: boolean
}

/** One person in one of the lists on the friends page. */
export type PersonRow = Profile & {
  since: string
  /** Guests wear the guest face, so the lists carry that too. */
  link_id: string | null
  /** A best friend, which is why they are at the top of the list. */
  best?: boolean
  i_ignore: boolean
}

/** The lists a friends page can draw. */
export type PeopleList =
  'friends' | 'requests' | 'sent' | 'followers' | 'following' | 'blocked' | 'ignored'

export async function standingWith(target: string): Promise<Standing> {
  const rows = unwrap(await supabase.rpc('standing_with', { target }))
  const row = (Array.isArray(rows) ? rows[0] : rows) as Standing | undefined
  return row ?? {
    are_friends: false, request_sent: false, request_received: false,
    request_id: null, friendship_id: null, i_follow: false, follows_me: false,
    i_blocked: false, they_blocked: false, i_ignore: false,
    are_best: false, best_asked_by_me: false, best_asked_of_me: false,
  }
}

/**
 * Best friends: asking, answering, and stepping back.
 *
 * Three doors because a request is three things somebody can do with it, and
 * the fourth - refusing - is `answerBestFriend(target, false)`, which is the
 * same row ending up in the same state as taking your own asking back.
 */
export async function askBestFriend(target: string) {
  unwrap(await supabase.rpc('ask_best_friend', { target }))
}

export async function answerBestFriend(target: string, yes: boolean) {
  unwrap(await supabase.rpc('answer_best_friend', { target, yes }))
}

/** Back to ordinary friends, or taking back the asking. Either person may. */
export async function unbestFriend(target: string) {
  unwrap(await supabase.rpc('unbest_friend', { target }))
}

/** Taking back a friend request you sent. */
export async function cancelFriendRequest(target: string) {
  unwrap(await supabase.rpc('cancel_friend_request', { target }))
}

/** Taking back a request to join a Community. */
export async function cancelJoinRequest(community: string) {
  unwrap(await supabase.rpc('cancel_join_request', { community }))
}

export async function peopleList(target: string, which: PeopleList): Promise<PersonRow[]> {
  return (unwrap(await supabase.rpc('people_list', { target, which })) as PersonRow[]) ?? []
}

export async function sendFriendRequest(requesterId: string, addresseeId: string) {
  unwrap(await supabase.from('friendships')
    .insert({ requester_id: requesterId, addressee_id: addresseeId }).select('id').single())
}

export async function respondToFriendRequest(id: string, accept: boolean) {
  if (!accept) {
    const { error } = await supabase.from('friendships').delete().eq('id', id)
    if (error) throw new Error(error.message)
    return
  }
  unwrap(await supabase.from('friendships')
    .update({ status: 'accepted', responded_at: new Date().toISOString() })
    .eq('id', id).select('id').single())
}

export async function removeFriendship(id: string) {
  const { error } = await supabase.from('friendships').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Stopping being friends with somebody whose friendship you have not got to hand. */
export async function unfriend(userId: string, otherId: string) {
  const { error } = await supabase.from('friendships').delete()
    .or(`and(requester_id.eq.${userId},addressee_id.eq.${otherId}),` +
        `and(requester_id.eq.${otherId},addressee_id.eq.${userId})`)
  if (error) throw new Error(error.message)
}

// ------------------------------------------------------- blocking, ignoring

/**
 * Blocking undoes the friendship, both follows and any request either way,
 * and nothing can be built back across it until it is lifted. Ignoring leaves
 * all of that standing and only stops them reaching you.
 */
export async function blockPerson(targetId: string) {
  unwrap(await supabase.rpc('block_person', { target: targetId }))
}

export async function unblockPerson(targetId: string) {
  unwrap(await supabase.rpc('unblock_person', { target: targetId }))
}

export async function ignorePerson(targetId: string) {
  unwrap(await supabase.rpc('ignore_person', { target: targetId }))
}

export async function unignorePerson(targetId: string) {
  unwrap(await supabase.rpc('unignore_person', { target: targetId }))
}

// -------------------------------------------------------------------- chat

export async function startConversation(otherId: string): Promise<string> {
  return unwrap(await supabase.rpc('start_conversation', { other: otherId })) as string
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const rows = unwrap(await supabase.from('messages')
    .select('id, conversation_id, sender_id, body, created_at, edited_at, is_removed')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false }).limit(100)) as Message[]
  return (rows ?? []).reverse()
}

/**
 * Edit a message, and hand back what the server actually stored.
 *
 * Not what was typed. The censor runs on the update as well as the insert,
 * so the row that comes back can be masked - and a window that painted the
 * typed text instead showed the person their own line uncensored until they
 * reloaded, which is the one case where the filter looks like it did
 * nothing.
 */
export async function editMessage(id: number, body: string): Promise<Message> {
  return unwrap(await supabase.from('messages').update({ body: body.trim() })
    .eq('id', id).select('*').single()) as Message
}

export async function deleteMessage(id: number) {
  unwrap(await supabase.from('messages').update({ is_removed: true })
    .eq('id', id).select('id').single())
}

/**
 * Everyone you can talk to, whether or not you have yet. Friends with an
 * existing conversation carry it; the rest open one on first message.
 */
export async function chatRoster(): Promise<Conversation[]> {
  const [conversations, friends] = await Promise.all([
    myConversations(),
    myId().then((me) => (me ? peopleList(me, 'friends') : [])),
  ])

  const spokenTo = new Set(
    conversations.flatMap((c) => (c.is_group ? [] : c.members.map((m) => m.id))),
  )

  // Friends you have never written to still belong in the list; somebody who
  // is no longer a friend does not, and the database leaves their chat out.
  const quiet = friends
    .filter((person) => !spokenTo.has(person.id))
    .map<Conversation>((person) => ({
      id: `friend:${person.id}`,
      title: null,
      is_group: false,
      last_message_at: person.since,
      last_message: null,
      unread_count: 0,
      ignored: person.i_ignore,
      members: [{
        id: person.id,
        username: person.username,
        display_name: person.display_name,
        avatar_url: person.avatar_url,
        is_online: person.is_online,
        /* Dated, or `presenceOf` believes a flag nobody ever lowers. */
        last_seen_at: person.last_seen_at,
        in_space_id: person.in_space_id,
      }],
    }))

  return [...conversations, ...quiet]
}

export async function sendMessage(conversationId: string, senderId: string, body: string) {
  unwrap(await supabase.from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body })
    .select('id, conversation_id, sender_id, body, created_at').single())
}

export async function markConversationRead(conversationId: string, userId: string) {
  await supabase.from('conversation_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId).eq('user_id', userId)
}

// ----------------------------------------------------------- notifications

export async function listNotifications(userId: string): Promise<Notification[]> {
  return (unwrap(await supabase.from('notifications')
    .select('*, actor:profiles!actor_id (username, display_name, avatar_url, is_guest), ' +
      'space:spaces!space_id (name, slug, emblem_url, cover_url), ' +
      'world:worlds!world_id (name, slug, content_id, emblem_url, cover_url)')
    .eq('user_id', userId).order('created_at', { ascending: false }).limit(40)) as unknown as Notification[]) ?? []
}

/**
 * One notification put away, rather than all of them.
 *
 * What "Dismiss" does on an invite: the row goes quiet and the rest of the
 * bell is left alone. The policy on `notifications` is update-your-own, so
 * the row id is enough and somebody else's cannot be touched.
 */
export async function dismissNotification(id: string) {
  const { error } = await supabase.from('notifications')
    .update({ is_read: true }).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function markNotificationsRead(userId: string) {
  await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false)
}

// ------------------------------------------------------------- moderation

/**
 * The kinds of thing a report can be about.
 *
 * `voice` has been a legal `target_type` in the database since 0219 and was
 * missing from this union, which meant the one place a voice report can
 * come from - a client with a microphone in it - could not name it. The
 * database was ready and the door was not.
 */
export type ReportTarget =
  | 'profile' | 'space' | 'message' | 'ad' | 'asset' | 'community' | 'style'
  | 'avatar_item' | 'outfit' | 'forum_topic' | 'forum_post'
  /** Something said out loud. Judged from the report, never a recording. */
  | 'voice'
  /*
   * A sticker somebody made. 0393 taught `reports`, `violations`,
   * `report_subject` and `take_down` about it in one file, because
   * stranger-made pictures landing in people's conversations with no
   * button under them was never going to ship.
   */
  | 'sticker'
  /** Somebody's pictures on the front of the feed. 0396 taught the four. */
  | 'flick'

export async function submitReport(input: {
  reporterId: string
  targetType: ReportTarget
  targetId: string
  reason: string
  details: string
  /**
   * Where it happened, when the thing being reported is not a row.
   *
   * A reported message has an id a moderator can open. A line said in a
   * World, or a word said out loud, has nowhere to point: without this the
   * report arrives as an accusation with no scene. The table holds a reason
   * and free text and that is all it is going to hold, so this rides on the
   * details as the first line rather than waiting for a column.
   */
  where?: string | null
}) {
  const said = [input.where?.trim(), input.details.trim()].filter(Boolean).join('\n\n')
  unwrap(await supabase.from('reports').insert({
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason,
    details: said || null,
  }).select('id').single())
}

// ------------------------------------------------------- Kobblon Create

export const assetBucket = 'uploads'

/*
 * The bucket the cards read from. It holds a small picture of a piece of
 * content and nothing else: the work itself stays in the private bucket
 * above. A preview exists only while the content is listed in Create, which
 * is exactly while its page shows the same picture to anybody.
 */
export const previewBucket = 'previews'

export function previewUrl(path?: string | null): string | null {
  if (!path) return null
  return supabase.storage.from(previewBucket).getPublicUrl(path).data.publicUrl
}

/**
 * Draws a preview for a piece of content and hangs it on the row, so a link
 * to it pasted anywhere shows the work rather than a Kobblon banner.
 *
 * Nothing depends on this working: a browser that cannot decode the file, or
 * a network that drops, leaves the content without a picture and everything
 * else carries on.
 */
export async function makeAssetPreview(input: {
  assetId: string
  userId: string
  kind: AssetKind
  file?: File
  url?: string | null
  /** For a mesh: the Decal it wears, so the card shows the dressed model. */
  skin?: string | null
  /** For a mesh: the angle to take it from, when somebody has chosen one. */
  angle?: { yaw: number; pitch: number } | null
}): Promise<string | null> {
  if (!canPreview(input.kind)) return null

  const drawn = input.file
    ? await previewOf(input.file, input.kind, input.skin, input.angle)
    : input.url
      ? await previewOfUrl(input.url, input.kind, input.skin, input.angle)
      : null
  if (!drawn) return null

  /*
   * Named and typed by what was actually drawn, rather than by what previews
   * used to be. They are WebP now, because JPEG cannot say "transparent" and
   * a cut-out Decal came out on a black rectangle; a file called .jpg served
   * as image/jpeg while holding WebP bytes is the next bug along.
   */
  const path = `${input.userId}/${crypto.randomUUID()}.${CARD_MARK}.${PREVIEW_EXTENSION}`
  const put = await supabase.storage
    .from(previewBucket)
    .upload(path, drawn, {
      contentType: drawn.type || PREVIEW_TYPE, upsert: false, cacheControl: FOREVER,
    })
  if (put.error) return null

  const saved = await supabase.from('assets')
    .update({ preview_path: path }).eq('id', input.assetId).select('id').single()
  if (saved.error) {
    await supabase.storage.from(previewBucket).remove([path])
    return null
  }

  return path
}

/** Takes a preview down, for content that has been unlisted or deleted. */
export async function removeAssetPreview(path?: string | null) {
  if (!path) return
  await supabase.storage.from(previewBucket).remove([path])
}

/** What a piece of content is currently pointing at, if anything. */
export async function assetPreviewPath(assetId: string): Promise<string | null> {
  const { data } = await supabase.from('assets')
    .select('preview_path').eq('id', assetId).maybeSingle()
  return (data as { preview_path?: string | null } | null)?.preview_path ?? null
}

/**
 * Uploads live in a private bucket, so there is no lasting link to a file.
 * A preview asks for a short-lived signed URL instead, and only gets one for
 * content that is listed or for your own files.
 *
 * This keeps the file from being addressable. It cannot stop a browser from
 * showing a picture it has been given, and nothing here pretends it can:
 * what protects the work is that using it in a Space goes through the
 * permission check, not that the pixels are unreachable.
 */
/*
 * Signed links already handed out, so a page does not buy the same one
 * twice.
 *
 * Every model, texture and preview asked for its own signature every time
 * it was drawn - a round trip each, repeated on every render, every page and
 * every reload. Worse than the waiting: a fresh signature is a **new URL**,
 * so the browser's own cache missed a picture it already had and downloaded
 * it again. Staw: "images take time to load, previews take time to load".
 *
 * Kept for the life of the tab and reused until a minute before it expires,
 * which is what makes a reload show the pictures it showed a second ago. In
 * flight is shared too: twenty tiles of one thing are one signature.
 *
 * It grants nothing: a signature is handed to this browser for files it was
 * allowed to ask about, and keeping it is the browser holding what it was
 * already given. It dies with the tab.
 */
const SIGNED = 'kob.signed'
const SIGNED_EARLY = 60_000

type SignedLink = { url: string; until: number }

const signing = new Map<string, Promise<string | null>>()

function signedAll(): Record<string, SignedLink> {
  try {
    return JSON.parse(sessionStorage.getItem(SIGNED) ?? '{}') as Record<string, SignedLink>
  } catch {
    return {}
  }
}

function signedKept(path: string): string | null {
  const one = signedAll()[path]
  if (!one || one.until - SIGNED_EARLY < Date.now()) return null
  return one.url
}

function keepSigned(path: string, url: string, seconds: number) {
  try {
    const all = signedAll()
    all[path] = { url, until: Date.now() + seconds * 1000 }
    // Anything already dead goes on the way past, so this cannot grow for
    // ever on a long session.
    for (const [name, one] of Object.entries(all)) {
      if (one.until < Date.now()) delete all[name]
    }
    sessionStorage.setItem(SIGNED, JSON.stringify(all))
  } catch {
    // A full or refused storage means asking again, which is what it did
    // before this existed.
  }
}

export function assetUrl(path: string, seconds = 900): Promise<string | null> {
  const kept = signedKept(path)
  if (kept) return Promise.resolve(kept)

  const already = signing.get(path)
  if (already) return already

  const work = (async () => {
    const { data } = await supabase.storage.from(assetBucket).createSignedUrl(path, seconds)
    const url = data?.signedUrl ?? null
    if (url) keepSigned(path, url, seconds)
    return url
  })().finally(() => { signing.delete(path) })

  signing.set(path, work)
  return work
}

/**
 * A Space stores a reference, not a file: "kob://IMG-1042". Resolving one
 * looks the item up and asks for a short-lived link to show it. The answers
 * are kept for the life of the page so a grid of tiles does not ask twice
 * for the same thing.
 */
const refCache = new Map<string, Promise<string | null>>()

export const isAssetRef = (value?: string | null): value is string =>
  typeof value === 'string' && value.startsWith('kob://')

export function assetRefTag(value: string) {
  return value.replace('kob://', '').toUpperCase()
}

export function resolveAssetRef(value: string): Promise<string | null> {
  const cached = refCache.get(value)
  if (cached) return cached

  const work = (async () => {
    const number = Number(assetRefTag(value).split('-')[1])
    if (!Number.isFinite(number)) return null
    const path = await resolveOwnedRef(number)
    if (!path) return null
    return assetUrl(path, 3600)
  })()

  refCache.set(value, work)
  return work
}

export async function rateAsset(assetId: string, up: boolean | null) {
  const me = await myId()
  if (!me) throw new Error('Sign in first.')

  if (up === null) {
    unwrap(await supabase.from('asset_ratings').delete()
      .eq('asset_id', assetId).eq('user_id', me).select('asset_id'))
    return
  }
  unwrap(await supabase.from('asset_ratings')
    .upsert({ asset_id: assetId, user_id: me, up }, { onConflict: 'asset_id,user_id' })
    .select('asset_id').single())
}

export async function listAssetReviews(assetId: string): Promise<AssetReview[]> {
  return (unwrap(await supabase.rpc('asset_reviews_of', { target: assetId })) as AssetReview[]) ?? []
}

export async function writeAssetReview(assetId: string, body: string) {
  const me = await myId()
  if (!me) throw new Error('Sign in first.')
  unwrap(await supabase.from('asset_reviews')
    .upsert({ asset_id: assetId, user_id: me, body: body.trim() }, { onConflict: 'asset_id,user_id' })
    .select('id').single())
}

export async function removeAssetReview(id: string) {
  unwrap(await supabase.from('asset_reviews').delete().eq('id', id).select('id'))
}

/** Other things the same person has made, for the row under an item. */
export async function listAssetsByCreator(creatorId: string, exceptId?: string): Promise<MarketAsset[]> {
  return (unwrap(await supabase.rpc('assets_by_creator', {
    target: creatorId, except_id: exceptId ?? null, limit_count: 12,
  })) as MarketAsset[]) ?? []
}

/**
 * A reference only resolves for somebody who has the thing. The id in an
 * address bar is just a number: without it being in your inventory, this
 * answers with nothing.
 */
export async function resolveOwnedRef(contentId: number): Promise<string | null> {
  const rows = unwrap(await supabase.rpc('resolve_asset_ref', {
    target_content_id: contentId,
  })) as { file_path: string }[]
  return rows?.[0]?.file_path ?? null
}

/** Putting content into a Space you own. Checked once, at that moment. */
export async function useAssetInSpace(spaceId: string, contentId: number): Promise<string> {
  return unwrap(await supabase.rpc('use_asset_in_space', {
    space: spaceId, target_content_id: contentId,
  })) as string
}

/** The file behind a reference a Space is already using, for its visitors. */
export async function spaceAssetPath(spaceId: string, contentId: number): Promise<string | null> {
  return (unwrap(await supabase.rpc('space_asset_path', {
    space: spaceId, target_content_id: contentId,
  })) as string | null) ?? null
}

export async function dropFromInventory(assetId: string) {
  unwrap(await supabase.rpc('drop_from_inventory', { target: assetId }))
}

export async function requestAssetUse(assetId: string, note: string) {
  const me = await myId()
  if (!me) throw new Error('Sign in first.')
  unwrap(await supabase.from('asset_grants')
    .insert({ asset_id: assetId, user_id: me, note: note.trim() || null })
    .select('asset_id').single())
}

export async function withdrawAssetRequest(assetId: string) {
  const me = await myId()
  unwrap(await supabase.from('asset_grants').delete()
    .eq('asset_id', assetId).eq('user_id', me ?? '').select('asset_id'))
}

export async function answerAssetRequest(assetId: string, asker: string, accept: boolean) {
  unwrap(await supabase.rpc('answer_asset_request', { target: assetId, asker, accept }))
}

export async function listAssetRequests(): Promise<AssetRequest[]> {
  return (unwrap(await supabase.rpc('asset_requests_for_me')) as AssetRequest[]) ?? []
}

/** Everything in your inventory: your own, verified, and what you have taken. */
export async function listInventory(kind?: AssetKind): Promise<OwnedAsset[]> {
  return (unwrap(await supabase.rpc('my_inventory', {
    kind_filter: kind ?? null,
  })) as OwnedAsset[]) ?? []
}

export type AssetSort = 'new' | 'used' | 'rated' | 'cheap'

export async function listAssets(options: {
  kind?: AssetKind | 'all'
  search?: string
  limit?: number
  sort?: AssetSort
  creator?: string
} = {}): Promise<MarketAsset[]> {
  const { kind = 'all', search, limit = 24, sort = 'new', creator } = options
  return unwrap(await supabase.rpc('list_assets', {
    kind_filter: kind === 'all' ? null : kind,
    search: search?.trim() || null,
    limit_count: limit,
    sort,
    creator: creator ?? null,
  })) ?? []
}

/**
 * The Decal behind an id somebody typed, if they may use it.
 *
 * Takes `IMG-1042` or `1042`, because somebody copying a tag off a page gets
 * the whole thing and somebody typing it from memory does not. What comes
 * back is the row's real id, or null - and null covers both "no such Decal"
 * and "not one you may use", deliberately: the difference between those two
 * is whether a private upload exists, which is not a question an id box
 * should answer.
 */
export async function decalBehind(tag: string): Promise<{ id: string; name: string } | null> {
  const number = Number(String(tag).trim().replace(/^[A-Za-z]+-/, ''))
  if (!Number.isFinite(number) || number <= 0) return null

  const { data } = await supabase.from('assets')
    .select('id, name, kind, status, is_public, creator_id')
    .eq('content_id', number)
    .maybeSingle()

  if (!data || data.kind !== 'image') return null
  return { id: data.id as string, name: data.name as string }
}

/** The most somebody may charge for each kind of thing. */
export const priceCeilings: Record<AssetKind, number> = {
  image: 100, audio: 250, video: 500, font: 300, build: 750, mesh: 750,
}

export async function buyAsset(assetId: string) {
  unwrap(await supabase.rpc('buy_asset', { target: assetId }))
}

export async function getCreatorPage(username: string): Promise<CreatorPage | null> {
  const rows = unwrap(await supabase.rpc('creator_page', { target: username })) as CreatorPage[]
  return rows?.[0] ?? null
}

export async function listOwnAssets(userId: string): Promise<OwnAsset[]> {
  return (unwrap(await supabase.from('assets')
    .select('id, kind, name, description, file_path, preview_path, status, review_note, byte_size, download_count, content_id, is_public, created_at')
    .eq('creator_id', userId)
    .order('created_at', { ascending: false })) as unknown as OwnAsset[]) ?? []
}

/** One upload with its creator, looked up by the number it carries. */
export async function getAsset(contentId: number): Promise<AssetPageItem | null> {
  const rows = unwrap(await supabase.rpc('get_asset', { target_content_id: contentId })) as AssetPageItem[]
  return rows?.[0] ?? null
}

/**
 * A view or a download. Counts, never who: the creator needs to know their
 * work is being used, not who looked at it.
 */
export async function recordAssetEvent(assetId: string, kind: 'view' | 'use') {
  await supabase.rpc('record_asset_event', { target: assetId, event_kind: kind })
}

export async function assetAnalytics(assetId: string): Promise<AssetDay[]> {
  return (unwrap(await supabase.rpc('asset_analytics', { target: assetId })) as AssetDay[]) ?? []
}

export async function creatorAnalytics(userId: string): Promise<CreatorAssetRow[]> {
  return (unwrap(await supabase.rpc('creator_analytics', { target: userId })) as CreatorAssetRow[]) ?? []
}

/**
 * A creator may rename, re-describe and unlist their own upload. Everything
 * else on the row is pinned by the database, so this cannot publish anything.
 */
/**
 * The details of an upload. Not the price: selling costs Brix, so that goes
 * through listForSale and unlistForSale, and the database ignores a price
 * written straight to the row.
 */
export async function updateAsset(id: string, patch: {
  name?: string
  description?: string | null
  is_public?: boolean
}) {
  // Taking something out of Create takes its card picture down with it. The
  // row forgets the picture by itself, so the path has to be read first.
  const dropping = patch.is_public === false ? await assetPreviewPath(id) : null

  unwrap(await supabase.from('assets').update(patch).eq('id', id).select('id').single())

  if (dropping) await removeAssetPreview(dropping)
}

/**
 * Makes sure a piece of content has a card picture, and that the one it has
 * can say what it needs to say.
 *
 * Two reasons to draw one. The obvious: there is none, for work uploaded
 * before previews existed and for anything put back into Create.
 *
 * The second one is mine to own. Cards used to be written as JPEG, and JPEG
 * has no alpha - so every transparent Decal had its transparency flattened
 * to black when its card was drawn, and every mesh was photographed on a
 * painted square. That was invisible for as long as nothing read these
 * pictures. The moment the readers started returning them, every one of
 * those old cards appeared, black box and all, and a Decal that had always
 * looked right by falling back to its own file suddenly did not.
 *
 * Changing the format fixed nothing already drawn. So the extension is the
 * test: a stored card that is not `.webp` was made by the code that could
 * not keep transparency, and is drawn again. That is a fact about the file,
 * not a guess about its age - there is no timestamp on a preview and none is
 * needed.
 *
 * Only its owner can do this, because only its owner is given the file. So
 * it happens the next time they open their own page, and the old picture is
 * taken down only once the new one is saved.
 */
export async function ensureAssetPreview(asset: {
  id: string
  kind: AssetKind
  creator_id?: string | null
  file_path: string
  /** For a mesh: the stored path of the Decal it wears, if any. */
  texture_path?: string | null
}, me: string): Promise<string | null> {
  if (!canPreview(asset.kind)) return null

  /*
   * Current means drawn by today's drawing, not merely drawn. The mark in
   * the name says which generation made it; see `CARD_MARK`.
   */
  const had = await assetPreviewPath(asset.id)
  if (had && cardIsCurrent(had)) return null

  const url = await assetUrl(asset.file_path, 300)
  if (!url) return null

  /*
   * Dressed, when it wears something. Drawing the card from the model alone
   * gave a grey shape beside a textured viewer on the same page - one item,
   * two pictures, and the card is the one that travels.
   */
  const skin = asset.kind === 'mesh' && asset.texture_path
    ? await assetUrl(asset.texture_path, 300).catch(() => null)
    : null

  const drawn = await makeAssetPreview({
    assetId: asset.id, userId: me, kind: asset.kind, url, skin,
  })
  // Only once the new one is saved: a failure here leaves the card it had
  // rather than leaving it with none at all.
  if (drawn && had && had !== drawn) await removeAssetPreview(had)
  return drawn
}

// ------------------------------------------------------- Space collaborators

export async function listCollaborators(spaceId: string): Promise<Collaborator[]> {
  return (unwrap(await supabase.rpc('space_collaborators_list', { target: spaceId })) as Collaborator[]) ?? []
}

export async function addCollaborator(spaceId: string, userId: string) {
  unwrap(await supabase.from('space_collaborators')
    .insert({ space_id: spaceId, user_id: userId }).select('space_id').single())
}

export async function removeCollaborator(spaceId: string, userId: string) {
  unwrap(await supabase.from('space_collaborators').delete()
    .eq('space_id', spaceId).eq('user_id', userId).select('space_id'))
}

/** Spaces somebody else owns that you have been asked to work on. */
export async function listSharedSpaces(): Promise<Space[]> {
  return (unwrap(await supabase.rpc('spaces_shared_with_me')) as Space[]) ?? []
}

/**
 * Uploads the file, then records it as pending. Nothing the browser can call
 * sets a status, so an upload stays invisible until the review pipeline
 * approves it.
 */
/**
 * What storage said, turned into something the person can act on.
 *
 * Supabase answers an oversized upload with "The object exceeded the maximum
 * allowed size", which names no number and no limit, so somebody with a
 * 66 MB accessory reads it as "Kobblon will not take this" when Kobblon
 * takes a hundred megabytes of mesh. The bucket is not the only ceiling:
 * the project has a global upload limit and storage enforces the smaller of
 * the two, so a bucket raised to a hundred still refuses at fifty until the
 * project limit moves with it. That is ours to fix, not theirs, and the
 * message should say so rather than leaving them deleting polygons.
 */
function storageRefusal(message: string, file: File, kind: AssetKind): string {
  if (!/maximum allowed size|exceeded the maximum|too large|payload/i.test(message)) return message

  const size = `${(file.size / 1048576).toFixed(1)} MB`
  if (file.size <= kindMaxBytes[kind]) {
    return `Storage refused that file at ${size}, and it should not have: `
      + `a ${kindLabels[kind].toLowerCase()} may be ${kindMaxLabel(kind)}. `
      + `That is a limit on our side rather than anything wrong with your file - tell us and we will raise it.`
  }
  return `That file is ${size}. The most a ${kindLabels[kind].toLowerCase()} may be is ${kindMaxLabel(kind)}.`
}

export async function uploadAsset(input: {
  userId: string
  file: File
  kind: AssetKind
  name: string
  description: string
  /** Set when the upload is being made for a Community rather than a person. */
  communityId?: string | null
  /**
   * Put it on the Creator Marketplace straight away.
   *
   * Off unless somebody says so. Uploading is not publishing: a texture made
   * for one World should not end up in a shop because nobody found a switch,
   * and a thing can be listed later from its own page whenever its maker
   * decides it is worth sharing.
   */
  listed?: boolean
  /**
   * The Decal a mesh wears.
   *
   * Either a picture uploaded in the same breath - which becomes a Decal of
   * its own, unlisted, owned by whoever uploaded the mesh - or the id of one
   * that already exists. A mesh with no texture is a grey shape, and making
   * somebody upload the shape, find the Decal page and come back is three
   * steps for one thought.
   */
  texture?: { file: File } | { id: string }
}): Promise<OwnAsset> {
  const extension = input.file.name.split('.').pop()?.toLowerCase() ?? 'bin'
  const path = `${input.userId}/${crypto.randomUUID()}.${extension}`

  /*
   * A Kobblon part file is .kbfl, which no browser has a type for, so it
   * arrives with an empty one and the bucket refuses it. It is JSON, and
   * saying so here is the difference between an upload and a shrug.
   */
  const contentType = typeOf(input.file)
    || (extension === 'kbfl' ? 'application/json' : 'application/octet-stream')

  const uploaded = await supabase.storage
    .from(assetBucket)
    .upload(path, input.file, { contentType, upsert: false, cacheControl: FOREVER })
  if (uploaded.error) throw new Error(storageRefusal(uploaded.error.message, input.file, input.kind))

  /*
   * The Decal first, if one is coming with it.
   *
   * Before the mesh rather than after, so a mesh never exists undressed: if
   * the picture is refused, nothing has been made, and somebody tries again
   * rather than finding a grey shape they have to go and fix. It is a Decal
   * in its own right - its own page, its own owner, its own screening - and
   * it is never listed on the Marketplace by being a texture. Whether the
   * mesh goes on the Marketplace is the mesh's business.
   */
  let wearing: string | null = null
  try {
    if (input.texture && 'file' in input.texture) {
      const decal = await uploadAsset({
        userId: input.userId,
        file: input.texture.file,
        kind: 'image',
        name: `${input.name.trim()} texture`.slice(0, 60),
        description: '',
        communityId: input.communityId ?? null,
        listed: false,
      })
      wearing = decal.id
    } else if (input.texture) {
      wearing = input.texture.id
    }
  } catch (err) {
    await supabase.storage.from(assetBucket).remove([path])
    throw err
  }

  try {
    const made = unwrap(await supabase.from('assets').insert({
      creator_id: input.userId,
      kind: input.kind,
      name: input.name.trim(),
      description: input.description.trim() || null,
      file_path: path,
      byte_size: input.file.size,
      community_id: input.communityId ?? null,
      is_public: input.listed === true,
      texture_id: wearing,
    }).select('id, kind, name, description, file_path, preview_path, status, review_note, byte_size, download_count, content_id, is_public, created_at')
      .single()) as unknown as OwnAsset

    // The card picture, drawn from the file that is still in hand, and
    // wearing whatever Decal was chosen a moment ago.
    await makeAssetPreview({
      assetId: made.id, userId: input.userId, kind: input.kind, file: input.file,
      skin: wearing ? await skinUrl(wearing) : null,
    }).catch(() => null)

    return made
  } catch (err) {
    // Never leave a file in storage with no row pointing at it.
    await supabase.storage.from(assetBucket).remove([path])
    throw err
  }
}

/**
 * Deleting an upload. The database decides whether it may go and says why
 * when it may not, so a picture an ad is holding refuses with the name of the
 * ad rather than failing silently. It hands back the stored file, which is
 * taken away afterwards.
 */
/**
 * A short-lived address for the Decal a mesh is about to wear, so the card
 * can be drawn with it. Null rather than throwing: a card is worth having
 * undressed, and never worth failing an upload over.
 */
async function skinUrl(decalId: string): Promise<string | null> {
  const { data } = await supabase.from('assets')
    .select('file_path').eq('id', decalId).maybeSingle()
  const path = (data as { file_path?: string } | null)?.file_path
  return path ? await assetUrl(path).catch(() => null) : null
}

/**
 * Draws a mesh's card again, from whatever it is wearing now.
 *
 * The picture is normally taken at upload from the file in hand. Once the
 * mesh can be redressed or its model replaced, that picture goes stale, and
 * a stale card is the kind of wrong that nobody reports because it looks
 * like a decision somebody made.
 *
 * Goes through `get_asset`, so the texture it draws with is the one the
 * server agrees this person may see.
 */
export async function redrawMesh(
  assetId: string,
  userId: string,
  angle?: { yaw: number; pitch: number } | null,
): Promise<string | null> {
  const { data } = await supabase.from('assets')
    .select('content_id').eq('id', assetId).maybeSingle()
  const contentId = (data as { content_id?: number } | null)?.content_id
  if (!contentId) return null

  const full = await getAsset(contentId)
  if (!full || full.kind !== 'mesh') return null

  const [url, skin] = await Promise.all([
    assetUrl(full.file_path),
    full.texture_path ? assetUrl(full.texture_path) : null,
  ])
  if (!url) return null

  const old = await assetPreviewPath(assetId)
  const path = await makeAssetPreview({
    assetId, userId, kind: 'mesh', url, skin, angle,
  })
  // Only once the new one is saved, so a failure leaves the old card rather
  // than no card.
  if (path && old && old !== path) await removeAssetPreview(old)
  return path
}

export async function deleteAsset(id: string) {
  const picture = await assetPreviewPath(id)
  const path = unwrap(await supabase.rpc('delete_asset', { target: id })) as string
  if (path) await supabase.storage.from(assetBucket).remove([path])
  await removeAssetPreview(picture)
}

// --------------------------------------------------------- profile picture

/*
 * Take away the older pictures of one kind, keeping the one just
 * written.
 *
 * Staw: "i'd want that the new ones replaces the old ones, like when
 * theres a new one, the old one gets deleted, and if theres none then
 * a new one gets created, so its always the newest one shown and never
 * the old ones".
 *
 * Every one of these uploaders puts Date.now() in the name and none of
 * them ever removed anything, so a person who changed their picture
 * fifty times had fifty pictures in their folder and was paying for all
 * of them.
 *
 * The timestamped name stays. It is not an accident: these are served
 * from a public bucket with cacheControl FOREVER, so writing over one
 * file would leave every browser and every chat that has shown it
 * holding the old face. A new name is what makes the new picture
 * appear. So the sweep goes after the upload rather than instead of it.
 *
 * It never throws. The upload is the part that matters; a folder with
 * one file too many in it is not worth failing a save for.
 */
/*
 * Why this one is exported and the portrait's is not.
 *
 * drawPortrait writes the picture AND points the profile at it, so it
 * knows the moment the new one is safe and sweeps there itself.
 * uploadAvatar only writes the file and hands back a URL; its callers
 * do the saving, and one of them swallows a failed save. Sweeping
 * inside the uploader would delete the old picture and then leave
 * avatar_url pointing at it when that save fell over, so the profile
 * would show a broken image rather than an old one.
 *
 * So the caller sweeps, once the save has actually gone through.
 */
export async function sweepOldAvatarPictures(userId: string, keepUrl: string) {
  const keep = keepUrl.split('/').pop() ?? ''
  if (!keep) return
  await sweepOlder(userId, `${userId}/${keep}`, /^\d+\.[a-z0-9]+$/i)
}

/*
 * Anything younger than this is left alone, whoever wrote it.
 *
 * Long enough to cover another window still between its upload and
 * its save, short enough that a few stale files cost nothing.
 */
const TOO_YOUNG_TO_SWEEP = 10 * 60 * 1000

/*
 * Keep what the PROFILE says, not what this caller just wrote.
 *
 * Round 128 from the applications: of the twelve profiles changed
 * last, four had an `avatar_url` with nothing behind it, the file
 * answering 400. They read this function and named the cause without
 * seeing it happen, and they were right.
 *
 * Two windows save a portrait at about the same time. Each uploads,
 * each points the row at its own file, each then sweeps everything
 * that is not the file IT wrote. The row ends up pointing at B and
 * A's sweep has deleted B. Both callers already sweep only after
 * their save has gone through, which is careful and does not help:
 * the other window's save lands between the two.
 *
 * This is the trap in CLAUDE.md wearing its usual coat. `keepPath` is
 * a value captured before the thing that decides it: which picture is
 * current is decided by whichever save lands last, and that can
 * happen after this caller has made up its mind.
 *
 * So the answer is asked for at the moment of use. The row is read
 * back here and whatever it names is kept, whoever wrote it. The
 * caller's own path is kept too, for the moment between its upload
 * and its save.
 *
 * And a grace on top, because reading the row is still a read: a file
 * younger than TOO_YOUNG_TO_SWEEP is another window mid-save and is
 * never swept. Both halves are wanted. The read fixes the common
 * case; the grace covers the window between this read and the other
 * save.
 */
async function sweepOlder(userId: string, keepPath: string, ofKind: RegExp) {
  try {
    const listed = await supabase.storage.from('avatars')
      .list(userId, { limit: 1000 })
    if (listed.error || !listed.data) return

    const spare = new Set([keepPath.slice(userId.length + 1)])

    const row = await supabase.from('profiles')
      .select('avatar_url').eq('id', userId).single()
    /*
     * A read that failed means the current picture is unknown, and
     * deleting on a guess is how this bug happened. Sweep nothing.
     */
    if (row.error) return
    const current = row.data?.avatar_url?.split('/').pop()
    if (current) spare.add(current)

    const now = Date.now()
    const old = listed.data
      .filter((one) => {
        if (spare.has(one.name) || !ofKind.test(one.name)) return false
        const born = one.created_at ?? one.updated_at
        if (born && now - new Date(born).getTime() < TOO_YOUNG_TO_SWEEP) return false
        return true
      })
      .map((one) => `${userId}/${one.name}`)

    if (old.length) await supabase.storage.from('avatars').remove(old)
  } catch {
    /* Nothing to do about it and nothing worth telling anybody. */
  }
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  // A face is never drawn larger than a profile header, and what arrives
  // from a phone is twenty times that. See `@/lib/shrink`.
  const small = await shrink(file, BUDGET.face)
  const extension = small.name.split('.').pop()?.toLowerCase() ?? 'png'
  const path = `${userId}/${Date.now()}.${extension}`

  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, small, {
      contentType: typeOf(small), upsert: true, cacheControl: FOREVER,
    })
  if (error) throw new Error(error.message)

  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}

// ------------------------------------------------------------- favourites

export async function isFavorite(spaceId: string, userId: string) {
  const { data } = await supabase
    .from('space_favorites').select('space_id')
    .eq('space_id', spaceId).eq('user_id', userId).maybeSingle()
  return Boolean(data)
}

export async function setFavorite(spaceId: string, userId: string, on: boolean) {
  const result = on
    ? await supabase.from('space_favorites').insert({ space_id: spaceId, user_id: userId })
    : await supabase.from('space_favorites').delete().eq('space_id', spaceId).eq('user_id', userId)
  if (result.error) throw new Error(result.error.message)
}

/** Spaces somebody might like, minus their own and minus their refusals. */
export async function listRecommended(limit = 12): Promise<Space[]> {
  return (unwrap(await supabase.rpc('recommended_spaces', { limit_count: limit })) as Space[]) ?? []
}

/** Where they have been, most recent first, one line per Space. */
export async function listRecentlyVisited(limit = 12): Promise<Space[]> {
  return (unwrap(await supabase.rpc('recently_visited', { limit_count: limit })) as Space[]) ?? []
}

/** Saying no to a recommendation, which is a promise that it stays gone. */
export async function hideSpace(spaceId: string) {
  unwrap(await supabase.rpc('hide_space', { target: spaceId }))
}

export async function listFavoriteSpaces(userId: string): Promise<Space[]> {
  const { data: rows } = await supabase
    .from('space_favorites').select('space_id').eq('user_id', userId)
  const ids = (rows ?? []).map((r) => r.space_id)
  if (!ids.length) return []
  return (unwrap(await supabase.from('spaces').select(SPACE_FIELDS)
    .in('id', ids).eq('is_published', true)) as unknown as Space[]) ?? []
}

// ----------------------------------------------------------------- follows

export async function isFollowing(followerId: string, followingId: string) {
  const { data } = await supabase
    .from('follows').select('follower_id')
    .eq('follower_id', followerId).eq('following_id', followingId).maybeSingle()
  return Boolean(data)
}

/** People you follow, and people who follow you. */
export async function listFollows(userId: string, side: 'followers' | 'following'): Promise<Profile[]> {
  const column = side === 'followers' ? 'following_id' : 'follower_id'
  const other = side === 'followers' ? 'follower_id' : 'following_id'
  const rows = unwrap(await supabase.from('follows').select(other).eq(column, userId)) as
    Record<string, string>[]
  const ids = (rows ?? []).map((row) => row[other])
  if (!ids.length) return []
  return (unwrap(await supabase.from('profiles').select('*').in('id', ids)) as Profile[]) ?? []
}

export async function setFollowing(followerId: string, followingId: string, on: boolean) {
  const result = on
    ? await supabase.from('follows').insert({ follower_id: followerId, following_id: followingId })
    : await supabase.from('follows').delete()
        .eq('follower_id', followerId).eq('following_id', followingId)
  if (result.error) throw new Error(result.error.message)
}

// ------------------------------------------------------------------ badges

export async function listSpaceBadges(spaceId: string): Promise<SpaceBadge[]> {
  return (unwrap(await supabase.from('space_badges').select('*')
    .eq('space_id', spaceId).order('created_at')) as unknown as SpaceBadge[]) ?? []
}

export async function createSpaceBadge(input: {
  spaceId: string
  name: string
  description: string
  iconUrl: string | null
}): Promise<SpaceBadge> {
  return unwrap(await supabase.from('space_badges').insert({
    space_id: input.spaceId,
    name: input.name.trim(),
    description: input.description.trim() || null,
    icon_url: input.iconUrl,
  }).select('*').single()) as unknown as SpaceBadge
}

export async function updateSpaceBadge(id: string, patch: Partial<Pick<SpaceBadge,
  'name' | 'description' | 'is_enabled' | 'icon_url'>>) {
  unwrap(await supabase.from('space_badges').update(patch).eq('id', id).select('id').single())
}

export async function deleteSpaceBadge(id: string) {
  const { error } = await supabase.from('space_badges').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Only the Space owner can award, enforced in the database. */
export async function awardBadge(badgeId: string, recipientId: string): Promise<boolean> {
  return unwrap(await supabase.rpc('award_badge', { badge: badgeId, recipient: recipientId })) as boolean
}

export async function listEarnedBadges(userId: string): Promise<EarnedBadge[]> {
  return unwrap(await supabase.rpc('earned_badges', { target: userId })) ?? []
}

// -------------------------------------------------------------- clips

/**
 * Thirty seconds of a World, kept.
 *
 * The recording is the Launcher's. This side holds the row, who may see it,
 * and the places it is asked for.
 */
export type Clip = {
  id: string
  content_id: number
  title: string | null
  path: string
  poster_path: string | null
  seconds: number
  privacy: 'everyone' | 'friends'
  view_count: number
  created_at: string
  owner_id: string
  owner_username: string
  owner_display_name: string | null
  owner_avatar_url: string | null
  world_id: string | null
  world_name: string | null
  world_slug: string | null
  world_content_id: number | null
}

/** Where the file actually is. The bucket is public; the row is the door. */
export function clipUrl(path: string): string {
  return supabase.storage.from('clips').getPublicUrl(path).data.publicUrl
}

export function clipPoster(clip: Clip): string | null {
  return clip.poster_path ? clipUrl(clip.poster_path) : null
}

export async function clipsOf(userId: string, howMany = 12): Promise<Clip[]> {
  return (unwrap(await supabase.rpc('clips_of', {
    target: userId, limit_count: howMany,
  })) as Clip[]) ?? []
}

export async function clipsInWorld(worldId: string, howMany = 12): Promise<Clip[]> {
  return (unwrap(await supabase.rpc('clips_in_world', {
    wanted: worldId, limit_count: howMany,
  })) as Clip[]) ?? []
}

/** The nearest thing to a feed: friends and the people you follow. */
export async function clipsFromFriends(howMany = 12): Promise<Clip[]> {
  return (unwrap(await supabase.rpc('clips_from_friends', { limit_count: howMany })) as Clip[]) ?? []
}

export async function clipByNumber(number: number): Promise<Clip | null> {
  const rows = unwrap(await supabase.rpc('clip_by_number', { wanted: number })) as Clip[] | null
  return rows?.[0] ?? null
}

export async function watchedClip(id: string): Promise<void> {
  await supabase.rpc('watched_clip', { which: id })
}

export async function removeClip(id: string): Promise<void> {
  unwrap(await supabase.rpc('remove_clip', { which: id }))
}

export async function setClipPrivacy(id: string, who: 'everyone' | 'friends'): Promise<void> {
  unwrap(await supabase.rpc('set_clip_privacy', { which: id, who_sees: who }))
}

// ----------------------------------------------------------- screenshots

/*
 * A picture somebody took in a World.
 *
 * Two lives: yours the moment it is taken, and on the World's page once you
 * publish it. The taking is the Launcher's half; this side holds the row,
 * who may see it, and the places it is asked for.
 */
export type Screenshot = {
  id: string
  content_id: number
  caption: string | null
  path: string
  is_public: boolean
  /** The World owner said not on my page. It stays yours and stays published. */
  off_world: boolean
  view_count: number
  published_at: string | null
  created_at: string
  owner_id: string
  owner_username: string
  owner_display_name: string | null
  owner_avatar_url: string | null
  world_id: string | null
  world_name: string | null
  world_slug: string | null
  world_content_id: number | null
}

/** Where the file actually is. The bucket is public; the row is the door. */
export function screenshotUrl(path: string): string {
  return supabase.storage.from('screens').getPublicUrl(path).data.publicUrl
}

/** Yours, the lot of them - published and not. The Library's list. */
export async function myScreenshots(howMany = 48): Promise<Screenshot[]> {
  return (unwrap(await supabase.rpc('my_screenshots', { limit_count: howMany })) as Screenshot[]) ?? []
}

/** Somebody else's, which means the published ones only. */
export async function screenshotsOf(userId: string, howMany = 12): Promise<Screenshot[]> {
  return (unwrap(await supabase.rpc('screenshots_of', {
    target: userId, limit_count: howMany,
  })) as Screenshot[]) ?? []
}

/** The pictures taken in one World - its media, made by the people in it. */
export async function screenshotsInWorld(worldId: string, howMany = 12): Promise<Screenshot[]> {
  return (unwrap(await supabase.rpc('screenshots_in_world', {
    wanted: worldId, limit_count: howMany,
  })) as Screenshot[]) ?? []
}

export async function screenshotByNumber(number: number): Promise<Screenshot | null> {
  const rows = unwrap(await supabase.rpc('screenshot_by_number', { wanted: number })) as Screenshot[] | null
  return rows?.[0] ?? null
}

/**
 * Record one that is already in the screens bucket.
 *
 * The file goes under your own folder first - the storage policy allows
 * that and nothing else - and this says so.
 */
export async function keepScreenshot(
  worldId: string | null,
  path: string,
  caption?: string | null,
  publish = false,
): Promise<Screenshot> {
  return unwrap(await supabase.rpc('keep_screenshot', {
    world: worldId, file: path, caption: caption ?? null, publish,
  })) as Screenshot
}

/**
 * Keep a picture the website itself made, in a folder of its own.
 *
 * Staw, of Brixback: "make it so theres a possibility to save your
 * brixback images into your kobblon gallery media stuff but into a
 * folder called brixbacks".
 *
 * The file goes under the account's own folder in the `screens`
 * bucket, which is the only place that bucket's policy allows, and
 * the row is made the same way the Launcher's are. It is kept
 * private: a year in review is somebody's own and publishing it is a
 * separate press, from the Library, like any other picture.
 */
export async function keepMyPicture(
  file: Blob, caption: string, folder: 'Brixbacks',
): Promise<Screenshot> {
  const me = await myId()
  if (!me) throw new Error('Sign in first.')

  const path = `${me}/${crypto.randomUUID()}.png`
  const sent = await supabase.storage.from('screens').upload(path, file, {
    contentType: 'image/png', upsert: false,
  })
  if (sent.error) throw sent.error

  const made = await keepScreenshot(null, path, caption, false)
  /* The folder second, and its failure is not the picture's: if this
     throws, the picture is already kept and simply has no folder on
     it, which is a tidy-up rather than a loss. */
  await putMediaInKeptFolder('shot', made.id, folder)
  return made
}

/** Onto its World's page, or back off it. */
export async function publishScreenshot(id: string, shared = true): Promise<void> {
  unwrap(await supabase.rpc('publish_screenshot', { which: id, shared }))
}

export async function captionScreenshot(id: string, words: string): Promise<void> {
  unwrap(await supabase.rpc('caption_screenshot', { which: id, words }))
}

export async function removeScreenshot(id: string): Promise<void> {
  unwrap(await supabase.rpc('remove_screenshot', { which: id }))
}

/**
 * The World owner's hook: off my World's page, please.
 *
 * It does not unpublish and it does not delete - the picture stays the
 * author's and keeps its place in their Library.
 */
export async function screenshotOffWorld(id: string, hidden = true): Promise<void> {
  unwrap(await supabase.rpc('screenshot_off_world', { which: id, hidden }))
}

export async function sawScreenshot(id: string): Promise<void> {
  await supabase.rpc('saw_screenshot', { which: id })
}

// ----------------------------------------------------------------- media

/*
 * Media: the clips and the screenshots, as one list.
 *
 * Staw: "for pictures make it so actually its called media and its clips &
 * screenshots from the launcher". Two tables underneath, because a clip and
 * a picture are not the same row - but one word, one list and one wall,
 * because to a person they are the same thing: what the Launcher kept out
 * of a World.
 *
 * `kind` says which it is and `bucket` says where the file lives, so one
 * address function serves both and nothing has to guess from an extension.
 *
 * On the account: there is nothing the website has to do to make media
 * follow a person. Both tables key on the account that made the row and
 * both buckets are written under that account's own folder, so a new
 * machine signing in finds everything where it was. A clip can only go
 * missing if the Launcher never uploaded it.
 */
/**
 * A crop, as fractions of the whole frame.
 *
 * `null` on a row means the whole thing. Nothing is re-encoded: these
 * are four numbers whatever draws the media applies, which is why a
 * clip can be cropped as easily as a picture and why a crop can be
 * taken off again.
 */
export type Crop = { x: number; y: number; w: number; h: number }

export type Media = {
  kind: 'clip' | 'shot'
  id: string
  content_id: number
  bucket: 'clips' | 'screens'
  /** A clip's title or a picture's caption. Neither is required. */
  title: string | null
  path: string
  /** A clip's still. Null for a picture, which is its own still. */
  poster_path: string | null
  seconds: number
  /** Yours, and not published: only `myMedia` can return one. */
  mine_only: boolean
  /** A published picture the World's owner took off their page. */
  off_world: boolean
  view_count: number
  /** When it goes in the list: published if it is, otherwise taken. */
  at: string
  owner_id: string
  owner_username: string
  owner_display_name: string | null
  owner_avatar_url: string | null
  world_id: string | null
  world_name: string | null
  world_slug: string | null
  world_content_id: number | null
  /** Only on `myMedia`: a clip's own privacy, or a picture's published state. */
  privacy?: 'everyone' | 'friends' | 'nobody'
  /** How it is framed, or null for all of it. */
  crop: Crop | null
  /** Only on `myMedia`: the folder it is filed in, if any. */
  folder_id?: string | null
  folder_name?: string | null
}

/**
 * A folder in somebody's Library.
 *
 * Staw: "make it so u can create & edit & delete folders (except the
 * ones automatically created like brixbacks)". `auto` is that
 * exception: a folder the platform keeps for a reason. It can be
 * filled and emptied like any other, and it cannot be renamed or
 * thrown away, because the thing that files into it would then have
 * nowhere to put the next one.
 */
export type MediaFolder = {
  id: string
  name: string
  auto: boolean
  created_at: string
  items: number
}

/** Your folders, each with how much is in it. */
export async function myMediaFolders(): Promise<MediaFolder[]> {
  return (unwrap(await supabase.rpc('my_media_folders')) as MediaFolder[]) ?? []
}

/** A new one of your own. Never an `auto` one. */
export async function makeMediaFolder(name: string): Promise<MediaFolder> {
  return unwrap(await supabase.rpc('make_media_folder', { folder_name: name })) as MediaFolder
}

/** Rename one of yours. The server refuses an `auto` one. */
export async function renameMediaFolder(id: string, name: string): Promise<MediaFolder> {
  return unwrap(await supabase.rpc('rename_media_folder', {
    which: id, folder_name: name,
  })) as MediaFolder
}

/** Throw one away. What was in it stays, with no folder on it. */
export async function removeMediaFolder(id: string): Promise<void> {
  unwrap(await supabase.rpc('remove_media_folder', { which: id }))
}

/** File one piece of media, or take it out of its folder with `null`. */
export async function putMediaInFolder(
  kind: 'clip' | 'shot', id: string, folder: string | null,
): Promise<void> {
  unwrap(await supabase.rpc('put_media_in_folder', { kind, which: id, folder }))
}

/**
 * Into a folder Kobblon keeps, by name.
 *
 * `putMediaInFolder` refuses an `auto` folder now, because Staw: "make
 * it so you cant put images & videos put into a kobblon-made folder".
 * This is the other door, and the server checks the name against its own
 * list rather than taking an id, so nothing an account owns can be
 * filled this way by naming it.
 */
export async function putMediaInKeptFolder(
  kind: 'clip' | 'shot', id: string, name: 'Brixbacks',
): Promise<void> {
  unwrap(await supabase.rpc('put_media_in_kept_folder', {
    kind, which: id, folder_name: name,
  }))
}

/**
 * The folder the platform keeps for something, made on first use.
 *
 * Only the names the server knows about. An account cannot mint an
 * `auto` folder of its own this way, which would be a way round the
 * rule that an `auto` folder cannot be renamed or removed.
 */
export async function keptMediaFolder(name: 'Brixbacks'): Promise<MediaFolder> {
  return unwrap(await supabase.rpc('kept_media_folder', { folder_name: name })) as MediaFolder
}

/** Where the file is. Both buckets are public; the row is the door. */
export function mediaUrl(one: Media): string {
  return supabase.storage.from(one.bucket).getPublicUrl(one.path).data.publicUrl
}

/** The still to draw on a tile: a clip's poster, or the picture itself. */
export function mediaPoster(one: Media): string | null {
  if (one.kind === 'shot') return mediaUrl(one)
  if (!one.poster_path) return null
  return supabase.storage.from(one.bucket).getPublicUrl(one.poster_path).data.publicUrl
}

/** Everything of yours, both kinds, published and not. The Library's list. */
/**
 * Frame one of yours, or hand the whole thing back with `null`.
 *
 * The server checks it is yours and that the box is a box: a crop goes
 * out to the applications too, and a bad one is a picture nobody can
 * see.
 */
export async function cropMedia(kind: 'clip' | 'shot', id: string, box: Crop | null) {
  unwrap(await supabase.rpc('crop_media', { kind, which: id, box }))
}

export async function myMedia(howMany = 96): Promise<Media[]> {
  return (unwrap(await supabase.rpc('my_media', { limit_count: howMany })) as Media[]) ?? []
}

/** Somebody else's, as much of it as you are allowed to know about. */
export async function mediaOf(userId: string, howMany = 24): Promise<Media[]> {
  return (unwrap(await supabase.rpc('media_of', {
    target: userId, limit_count: howMany,
  })) as Media[]) ?? []
}

/** What people have kept out of one World. Public only, so a tab can count it. */
export async function mediaInWorld(worldId: string, howMany = 24): Promise<Media[]> {
  return (unwrap(await supabase.rpc('media_in_world', {
    wanted: worldId, limit_count: howMany,
  })) as Media[]) ?? []
}

// ------------------------------------------------------- hours and score

/** One World and how long somebody has been in it. */
export type Playtime = {
  world_id: string
  content_id: number | null
  name: string
  slug: string | null
  cover_url: string | null
  creator_username: string | null
  seconds: number
  last_at: string
}

/** A badge a World has handed somebody. */
export type EarnedWorldBadge = {
  id: string
  /** The number in its address, so a tile can link to the badge itself. */
  content_id: number
  name: string
  description: string | null
  icon_url: string | null
  awarded_at: string
  /** Whether it is on display. Only your own page shows a hidden one. */
  shown: boolean
  world_name: string
  world_slug: string | null
  world_content_id: number | null
  world_creator: string | null
}

/** The Worlds somebody has spent the most time in. */
export async function playtimeOf(userId: string, howMany = 8): Promise<Playtime[]> {
  return (unwrap(await supabase.rpc('playtime_of', {
    target: userId, limit_count: howMany,
  })) as Playtime[]) ?? []
}

/** Their lifetime total, in seconds, Worlds that are gone included. */
export async function playtimeTotal(userId: string): Promise<number> {
  return Number(unwrap(await supabase.rpc('playtime_total', { target: userId })) ?? 0)
}

/** How long you have been in one World. */
export async function myPlaytimeIn(worldId: string): Promise<number> {
  return Number(unwrap(await supabase.rpc('my_playtime_in', { wanted: worldId })) ?? 0)
}

/** Ten a badge, of either kind. */
export async function playerScore(userId: string): Promise<number> {
  return Number(unwrap(await supabase.rpc('player_score', { target: userId })) ?? 0)
}

export async function listEarnedWorldBadges(userId: string): Promise<EarnedWorldBadge[]> {
  return (unwrap(await supabase.rpc('earned_world_badges', { target: userId })) as EarnedWorldBadge[]) ?? []
}

/** Which of a World's badges you hold. */
export async function myWorldBadges(worldId: string): Promise<string[]> {
  const rows = unwrap(await supabase.rpc('my_world_badges', { wanted: worldId })) as
    { badge_id: string }[] | null
  return (rows ?? []).map((row) => row.badge_id)
}

/** Hand one of your World's badges to somebody. True the first time only. */
export async function awardWorldBadge(badgeId: string, recipientId: string): Promise<boolean> {
  return unwrap(await supabase.rpc('award_world_badge', {
    badge: badgeId, recipient: recipientId,
  })) as boolean
}

// ------------------------------------------------------------- communities

export async function getProfileOverview(userId: string): Promise<ProfileOverview> {
  const rows = unwrap(await supabase.rpc('profile_overview', { target: userId }))
  return (Array.isArray(rows) ? rows[0] : rows) as ProfileOverview
}

export async function listMemberCommunities(userId: string): Promise<MemberCommunity[]> {
  return unwrap(await supabase.rpc('member_communities', { target: userId })) ?? []
}

export async function listCommunities(search?: string): Promise<Community[]> {
  let query = supabase.from('communities').select('*')
    .eq('is_public', true).order('member_count', { ascending: false }).limit(40)
  if (search?.trim()) query = query.ilike('name', `%${search.trim()}%`)
  return (unwrap(await query) as unknown as Community[]) ?? []
}

export async function getCommunity(slug: string): Promise<Community | null> {
  const { data, error } = await supabase
    .from('communities').select('*').eq('slug', slug).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Community | null) ?? null
}

// --------------------------------------------------------- community events

export async function listCommunityEvents(
  communityId: string, upcomingOnly = false,
): Promise<CommunityEvent[]> {
  return (unwrap(await supabase.rpc('community_events_list', {
    target: communityId, upcoming_only: upcomingOnly,
  })) as CommunityEvent[]) ?? []
}

export async function getEvent(contentId: number): Promise<EventPage | null> {
  const rows = unwrap(await supabase.rpc('event_by_id', { target: contentId })) as EventPage[]
  return rows?.[0] ?? null
}

export async function listEventAttendees(eventId: string): Promise<EventAttendee[]> {
  return (unwrap(await supabase.rpc('event_attendees', {
    target: eventId, limit_count: 24,
  })) as EventAttendee[]) ?? []
}

export async function setEventAttendance(eventId: string, going: boolean) {
  unwrap(await supabase.rpc('set_event_attendance', { target: eventId, going }))
}

export async function saveEvent(input: {
  id?: string
  community_id: string
  title: string
  subtitle: string | null
  description: string | null
  cover_url: string | null
  starts_at: string
  ends_at: string | null
}) {
  if (input.id) {
    const { id, ...patch } = input
    unwrap(await supabase.from('community_events').update(patch).eq('id', id).select('id').single())
    return
  }
  unwrap(await supabase.from('community_events').insert(input).select('id').single())
}

export async function cancelEvent(id: string, cancelled: boolean) {
  unwrap(await supabase.from('community_events')
    .update({ is_cancelled: cancelled }).eq('id', id).select('id').single())
}

export async function deleteEvent(id: string) {
  unwrap(await supabase.from('community_events').delete().eq('id', id).select('id'))
}

// ----------------------------------------------- making things for a Community

/** The Communities you are allowed to make things for. */
export async function listBuildTargets(): Promise<BuildTarget[]> {
  return (unwrap(await supabase.rpc('communities_i_build_for')) as BuildTarget[]) ?? []
}

/** A Community's uploads, drafts and all, for the people who run it. */
export async function listCommunityUploads(communityId: string): Promise<OwnAsset[]> {
  return (unwrap(await supabase.rpc('community_uploads', {
    target: communityId,
  })) as OwnAsset[]) ?? []
}

export async function communityAnalytics(communityId: string): Promise<CreatorAssetRow[]> {
  return (unwrap(await supabase.rpc('community_analytics', {
    target: communityId,
  })) as CreatorAssetRow[]) ?? []
}

export async function listCommunitySpacesManaged(communityId: string): Promise<Space[]> {
  return (unwrap(await supabase.rpc('community_spaces_managed', {
    target: communityId,
  })) as unknown as Space[]) ?? []
}

export async function listCommunityAssets(communityId: string): Promise<MarketAsset[]> {
  return (unwrap(await supabase.rpc('community_assets', {
    target: communityId, limit_count: 40,
  })) as MarketAsset[]) ?? []
}

/** Making a Space for a Community, from Create, as that Community. */
export async function buildSpaceForCommunity(spaceId: string, communityId: string) {
  unwrap(await supabase.rpc('link_space_to_community', { space: spaceId, community: communityId }))
}

export async function closeCommunity(communityId: string, closed: boolean) {
  unwrap(await supabase.rpc('close_community', { target: communityId, closed }))
}

export async function transferCommunity(communityId: string, toUser: string) {
  unwrap(await supabase.rpc('transfer_community', { target: communityId, to_user: toUser }))
}

/** Redeeming a code. The database decides what it is worth, and says why not. */
export async function redeemCode(code: string): Promise<{ reward: number; message: string }> {
  const rows = unwrap(await supabase.rpc('redeem_code', { entered: code }))
  const row = (Array.isArray(rows) ? rows[0] : rows) as { reward: number; message: string }
  return row ?? { reward: 0, message: 'Code accepted.' }
}

/** Your own movements, as far back as you ask and of the kinds you ask for. */
export async function myTransactions(
  { days = 30, kinds = null }: { days?: number; kinds?: string[] | null } = {},
): Promise<PixelTransaction[]> {
  return (unwrap(await supabase.rpc('my_transactions', { days, kinds })) as PixelTransaction[]) ?? []
}

export async function listPixelTransactions(userId: string): Promise<PixelTransaction[]> {
  return (unwrap(await supabase.from('pixel_transactions')
    .select('id, amount, kind, note, created_at')
    .eq('user_id', userId).order('created_at', { ascending: false })
    .limit(30)) as unknown as PixelTransaction[]) ?? []
}

// -------------------------------------------------------------- space chat

export async function listSpaceMessages(spaceId: string): Promise<SpaceMessage[]> {
  const rows = unwrap(await supabase.from('space_messages')
    .select('id, space_id, sender_id, body, created_at, ' +
      'sender:profiles!space_messages_sender_id_fkey (username, display_name, avatar_url, is_admin, is_guest)')
    .eq('space_id', spaceId)
    .order('created_at', { ascending: false }).limit(50)) as unknown as SpaceMessage[]
  return (rows ?? []).reverse()
}

export async function sendSpaceMessage(spaceId: string, senderId: string, body: string) {
  unwrap(await supabase.from('space_messages')
    .insert({ space_id: spaceId, sender_id: senderId, body })
    .select('id').single())
}

export async function updateSpaceChatSettings(spaceId: string, patch: {
  chat_enabled?: boolean
  chat_greeting?: string | null
  chat_slowmode_seconds?: number
}) {
  unwrap(await supabase.from('spaces').update(patch).eq('id', spaceId).select('id').single())
}

// ------------------------------------------------------------- moderation

/** Checks a username before signup bothers submitting it. */
export async function checkUsername(candidate: string): Promise<{ ok: boolean; reason: string | null }> {
  const rows = unwrap(await supabase.rpc('check_username', { candidate }))
  return (Array.isArray(rows) ? rows[0] : rows) as { ok: boolean; reason: string | null }
}

/**
 * Signs in with a username. The lookup from username to email runs in the
 * `login` edge function behind the service role key, so nothing here can be
 * used to harvest addresses.
 */
/**
 * The way in without the edge function: the database checks the password and
 * hands back the address only when it is right, so this cannot be used to
 * find out which names exist or to collect addresses. Guessing is bounded by
 * a counter per name, since this has no rate limit of its own.
 */
async function signInThroughTheDatabase(username: string, password: string) {
  const email = unwrap(await supabase.rpc('login_email_for', {
    account_name: username,
    secret: password,
  })) as string | null

  if (!email) throw new Error('Wrong username or password.')

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error('Wrong username or password.')
  return data.session
}

/**
 * Signs in with a username. Supabase signs people in with an email, so the
 * name has to be turned into one first, and that lookup must not be something
 * a browser can do freely or it becomes a way to harvest addresses.
 *
 * The `login` edge function does it behind the service role key. Where that
 * function is not deployed, the same job is done by login_email_for in the
 * database, which only answers a correct password.
 */
export async function signInWithUsername(username: string, password: string) {
  const { data, error } = await supabase.functions.invoke('login', {
    body: { username, password },
  })

  if (error) {
    const response = (error as { context?: Response }).context
    const status = typeof response?.status === 'number' ? response.status : null

    // Only the function's own refusal means the details were wrong.
    if (status === 400) {
      const detail = await response?.json?.().catch(() => null)
      throw new Error(detail?.error ?? 'Wrong username or password.')
    }

    // Anything else means the function did not answer, so the database does
    // the job instead rather than blaming somebody's password for it.
    return await signInThroughTheDatabase(username, password)
  }

  const { access_token, refresh_token } = data as { access_token: string; refresh_token: string }
  const applied = await supabase.auth.setSession({ access_token, refresh_token })
  if (applied.error) throw new Error(applied.error.message)
  return applied.data.session
}

// -------------------------------------------------------------- group chat

export async function myConversations(): Promise<Conversation[]> {
  return (unwrap(await supabase.rpc('my_conversations')) as Conversation[]) ?? []
}

export async function createGroupConversation(title: string, memberIds: string[]): Promise<string> {
  return unwrap(await supabase.rpc('create_group_conversation', {
    title: title.trim(),
    members: memberIds,
  })) as string
}

/**
 * Give a group chat a name, or clear it back to who is in it.
 *
 * The server screens the name and refuses a chat that is not a group or
 * one you are not in; it hands back what it actually holds afterwards, so
 * what the dock shows is the stored name rather than what was typed.
 */
export async function renameConversation(
  conversationId: string, name: string,
): Promise<string | null> {
  return (unwrap(await supabase.rpc('rename_conversation', {
    conversation: conversationId, new_name: name,
  })) as string | null) ?? null
}

/**
 * Walk out of a group chat.
 *
 * True when somebody is still in it, false when that was the last person
 * and the chat is gone. What was said stays either way: the messages are
 * part of the conversation the others are still having.
 */
export async function leaveConversation(conversationId: string): Promise<boolean> {
  return unwrap(await supabase.rpc('leave_conversation', {
    conversation: conversationId,
  })) as boolean
}

/** What a conversation is called when it has no name of its own. */
export function conversationName(conversation: Conversation) {
  /* A party is called Party, whatever is in `title`, because it is not a
     group somebody named - it is the party you are in. */
  if (conversation.party_id) return 'Party'
  if (conversation.title) return conversation.title
  /*
   * `nameOf`, so a chat with somebody whose account has gone is titled
   * "Account Deleted" rather than a name that belongs to nobody. 0292 is
   * what makes the row able to say so.
   */
  const names = conversation.members.map((m) => nameOf(m))
  if (!names.length) return 'Empty chat'
  if (names.length <= 2) return names.join(' and ')
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`
}

// ------------------------------------------------------- community details

export async function getCommunityOverview(communityId: string): Promise<CommunityOverview> {
  const rows = unwrap(await supabase.rpc('community_overview', { community: communityId }))
  return (Array.isArray(rows) ? rows[0] : rows) as CommunityOverview
}

export async function listCommunityRoster(communityId: string): Promise<CommunityMember[]> {
  return unwrap(await supabase.rpc('community_roster', { community: communityId })) ?? []
}

export async function listCommunityRequests(communityId: string): Promise<CommunityRequest[]> {
  return unwrap(await supabase.rpc('community_requests', { community: communityId })) ?? []
}

export async function listCommunityRanks(communityId: string): Promise<CommunityRank[]> {
  return (unwrap(await supabase.from('community_ranks').select('*')
    .eq('community_id', communityId)
    .order('rank', { ascending: false })) as unknown as CommunityRank[]) ?? []
}

export async function saveCommunityRank(rank: Partial<CommunityRank> & { community_id: string }) {
  const { id, ...fields } = rank
  const result = id
    ? await supabase.from('community_ranks').update(fields).eq('id', id).select('id').single()
    : await supabase.from('community_ranks').insert(fields).select('id').single()
  unwrap(result)
}

export async function deleteCommunityRank(id: string) {
  const { error } = await supabase.from('community_ranks').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function createCommunityFull(input: {
  name: string
  slug: string
  description: string
  iconUrl: string | null
  bannerUrl: string | null
  joinPolicy: 'open' | 'approval'
}): Promise<string> {
  return unwrap(await supabase.rpc('create_community', {
    name: input.name.trim(),
    slug: input.slug,
    description: input.description,
    icon_url: input.iconUrl,
    banner_url: input.bannerUrl,
    join_policy: input.joinPolicy,
  })) as string
}

export async function joinCommunity(communityId: string): Promise<'joined' | 'requested'> {
  return unwrap(await supabase.rpc('join_community', { community: communityId })) as
    'joined' | 'requested'
}

export async function leaveCommunity(communityId: string, userId: string) {
  const { error } = await supabase.from('community_members').delete()
    .eq('community_id', communityId).eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export async function answerJoinRequest(communityId: string, applicantId: string, accept: boolean) {
  unwrap(await supabase.rpc('answer_join_request', {
    community: communityId, applicant: applicantId, accept,
  }))
}

export async function setMemberRank(communityId: string, targetId: string, rankId: string) {
  unwrap(await supabase.rpc('set_member_rank', {
    community: communityId, target: targetId, new_rank: rankId,
  }))
}

export async function removeMember(communityId: string, targetId: string, ban = false, reason = '') {
  unwrap(await supabase.rpc('remove_member', {
    community: communityId, target: targetId, ban, reason,
  }))
}

/**
 * The columns of a community that are just columns.
 *
 * **`name` is deliberately not one of them.** A community's name has been a
 * thing the community owns since 0278, which means `guard_community_name`
 * pins the column back to whatever `community_name_history` says it is -
 * so a write through here returned without error and renamed nothing, and
 * the configure page said "Saved." while doing exactly that for three
 * rounds. `renameCommunity` is the only way, and taking `name` out of this
 * type is what stops the next caller rediscovering that the slow way.
 */
export async function updateCommunity(id: string, patch: Partial<Pick<Community,
  'description' | 'icon_url' | 'banner_url' | 'join_policy'>>) {
  unwrap(await supabase.from('communities').update(patch).eq('id', id).select('id').single())
}

// --------------------------------------------------------- community walls

/**
 * The wall and the announcements are separate lists, both newest first. An
 * announcement never shows on the wall and a wall post never pretends to be
 * an announcement.
 */
export async function listCommunityPosts(
  communityId: string, announcements = false,
): Promise<CommunityPost[]> {
  return (unwrap(await supabase.rpc('community_posts_list', {
    target: communityId, announcements, limit_count: 50,
  })) as unknown as CommunityPost[]) ?? []
}

export async function saveAnnouncement(input: {
  id?: number
  communityId: string
  authorId: string
  title: string | null
  body: string
  mediaUrl: string | null
  mediaKind: 'image' | 'video' | null
}) {
  const row = {
    title: input.title,
    body: input.body,
    media_url: input.mediaUrl,
    media_kind: input.mediaKind,
  }
  if (input.id) {
    unwrap(await supabase.from('community_posts').update(row).eq('id', input.id)
      .select('id').single())
    return
  }
  unwrap(await supabase.from('community_posts').insert({
    ...row,
    community_id: input.communityId,
    author_id: input.authorId,
    is_announcement: true,
  }).select('id').single())
}

export async function setPostPinned(id: number, pinned: boolean) {
  unwrap(await supabase.rpc('set_post_pinned', { target: id, pinned }))
}

/**
 * What somebody thinks of a post: yes, no, or nothing. One opinion each, so
 * saying the opposite of what you said before swaps it rather than counting
 * twice.
 */
export async function votePost(id: number, up: boolean | null) {
  unwrap(await supabase.rpc('vote_post', { post: id, up }))
}

export async function likePost(id: number, liked: boolean) {
  const me = await myId()
  if (!me) throw new Error('Sign in first.')
  if (liked) {
    unwrap(await supabase.from('post_likes').insert({ post_id: id, user_id: me })
      .select('post_id').single())
    return
  }
  unwrap(await supabase.from('post_likes').delete()
    .eq('post_id', id).eq('user_id', me).select('post_id'))
}

export async function listCommunityMoney(communityId: string): Promise<CommunityMoneyRow[]> {
  return (unwrap(await supabase.rpc('community_money', {
    community: communityId, limit_count: 60,
  })) as CommunityMoneyRow[]) ?? []
}

export async function grantCommunityKubes(
  communityId: string, userId: string, amount: number, note: string,
) {
  unwrap(await supabase.rpc('grant_community_kubes', {
    community: communityId, target: userId, amount, note: note.trim() || null,
  }))
}

export async function editPost(id: number, body: string) {
  unwrap(await supabase.from('community_posts').update({ body }).eq('id', id).select('id').single())
}

export async function postToCommunity(input: {
  communityId: string
  authorId: string
  body: string
  isAnnouncement: boolean
}) {
  unwrap(await supabase.from('community_posts').insert({
    community_id: input.communityId,
    author_id: input.authorId,
    body: input.body.trim(),
    is_announcement: input.isAnnouncement,
  }).select('id').single())
}

/**
 * Taking a post down.
 *
 * Through a function rather than an update, and the reason is worth keeping
 * because it is not an obvious one. `update community_posts set is_removed
 * = true` is refused - "new row violates row-level security policy" - and
 * the policy it means is the *read* one, not the write one. Postgres runs a
 * table's SELECT policies against the new row of an UPDATE as well, and
 * `community_posts_read` is `using (not is_removed ...)`, so the row this
 * statement writes is a row the author may no longer read, and the write is
 * refused for that reason and no other. Writing the post and editing it
 * both worked; only taking it down did not, which is why it reached Staw as
 * "we cant delete any" rather than as anything a test caught.
 *
 * Widening the read policy to let an author see their own removed posts
 * would also have fixed it, and would have meant removed posts coming back
 * on the wall. So: a `security definer` function, which checks the same
 * three rights the policy would have - the author, somebody who may
 * moderate the wall, or somebody who may manage the Community when it is an
 * announcement - and writes past the policy once it is satisfied.
 */
export async function removeCommunityPost(id: number) {
  unwrap(await supabase.rpc('remove_community_post', { target: id }))
}

/**
 * The Community somebody puts at the front of their profile.
 *
 * `null` takes it back off. The database checks they are actually in it;
 * this only asks.
 */
export async function setPrimaryCommunity(communityId: string | null) {
  unwrap(await supabase.rpc('set_primary_community', { target: communityId }))
}

/**
 * Sending Brix to somebody, with Kobblon's cut taken out of what arrives.
 *
 * The sender pays `amount`; `cut` of it is the house's and `arrived` is what
 * the other person actually gets. The split is the database's to decide and
 * is read back from it rather than worked out here - a number this page
 * calculates is a number that can disagree with the one that moved.
 */
export async function sendBrix(
  to: string, amount: number, note?: string | null,
): Promise<{ sent: number; cut: number; arrived: number; balance: number }> {
  const rows = unwrap(await supabase.rpc('send_brix', {
    to_user: to, amount, note: note?.trim() || null,
  })) as { sent: number; cut: number; arrived: number; balance: number }[]
  if (!rows?.[0]) throw new Error('That did not send.')
  return rows[0]
}

/** What share of a gift Kobblon keeps, as a whole number of per cent. */
export async function sendingShare(): Promise<number> {
  return (unwrap(await supabase.rpc('sending_share')) as number) ?? 5
}

// ------------------------------------------------------- community Spaces

export async function listCommunitySpaces(communityId: string): Promise<Space[]> {
  const { data: rows } = await supabase.from('community_spaces')
    .select('space_id').eq('community_id', communityId)
  const ids = (rows ?? []).map((r) => r.space_id)
  if (!ids.length) return []
  return (unwrap(await supabase.from('spaces').select(SPACE_FIELDS)
    .in('id', ids).eq('is_published', true)) as unknown as Space[]) ?? []
}

export async function linkSpaceToCommunity(communityId: string, spaceId: string, link: boolean) {
  const result = link
    ? await supabase.from('community_spaces').insert({ community_id: communityId, space_id: spaceId })
    : await supabase.from('community_spaces').delete()
        .eq('community_id', communityId).eq('space_id', spaceId)
  if (result.error) throw new Error(result.error.message)
}

/**
 * Pictures the platform itself shows: avatars, Community emblems and banners,
 * Space emblems, covers and thumbnails. These are ordinary uploads from your
 * machine, not Create content, and they carry no id: an id is for what goes
 * inside a Space.
 */
export async function uploadCommunityImage(userId: string, file: File, kind: 'emblem' | 'cover') {
  const small = await shrink(file, kind === 'emblem' ? BUDGET.emblem : BUDGET.page)
  const extension = small.name.split('.').pop()?.toLowerCase() ?? 'png'
  const path = `${userId}/community-${kind}-${Date.now()}.${extension}`
  const { error } = await supabase.storage
    .from('avatars').upload(path, small, {
      contentType: typeOf(small, 'image/png'), upsert: true, cacheControl: FOREVER,
    })
  if (error) throw new Error(error.message)
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}

export const uploadSpaceImage = uploadCommunityImage


/*
 * Style is gone.
 *
 * It was the flat avatar - a picture with other pictures pasted over it at
 * coordinates - and its shop. The Catalog and the three-dimensional avatar
 * replaced both, so everything that read or wrote it has gone with it rather
 * than being left as a second way to do the same thing that nothing calls.
 *
 * The tables are still there and still hold every row. Dropping them is one
 * migration whenever Staw is sure nobody wants the old data back; the faces
 * in them have already been carried across by 0115.
 */

// ------------------------------------------------------------ space detail

export async function getSpaceStats(spaceId: string): Promise<SpaceStats> {
  const rows = unwrap(await supabase.rpc('space_stats', { target: spaceId }))
  return (Array.isArray(rows) ? rows[0] : rows) as SpaceStats
}

/** Like, dislike, favourite and notify all toggle the same way. */
export async function toggleSpaceFlag(
  table: 'space_likes' | 'space_dislikes' | 'space_favorites' | 'space_watchers',
  spaceId: string,
  userId: string,
  on: boolean,
) {
  const result = on
    ? await supabase.from(table).insert({ space_id: spaceId, user_id: userId })
    : await supabase.from(table).delete().eq('space_id', spaceId).eq('user_id', userId)
  if (result.error) throw markError(table, result.error.message)
}

export async function updateSpace(id: string, patch: Partial<Pick<Space,
  'name' | 'description' | 'category' | 'genre' | 'emblem_url' | 'cover_url' |
  'thumbnail_urls' | 'is_published' | 'chat_enabled' | 'chat_greeting' | 'chat_slowmode_seconds'>>) {
  unwrap(await supabase.from('spaces').update(patch).eq('id', id).select('id').single())
}

export async function getSpaceById(id: string): Promise<Space | null> {
  const { data, error } = await supabase
    .from('spaces').select(SPACE_FIELDS).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Space | null) ?? null
}

// -------------------------------------------------------- ads and gifts

export type AdSize = 'banner' | 'box' | 'tall'

export type ShownAd = { id: string; name: string; file_path: string; target_path: string }

/** The kinds of thing an ad is allowed to point at. */
export type AdTarget = 'space' | 'community' | 'event' | 'asset' | 'link'

export type Advertisable = {
  kind: AdTarget
  id: string
  label: string
  note: string
  path: string
}

/** A campaign: the name, the money and the clock that a set of ads share. */
export type Campaign = {
  id: string
  name: string
  budget: number
  spent: number
  is_running: boolean
  ends_at: string | null
  renewed_count: number
  /** What has already been handed back, which is no longer the campaign's. */
  refunded: number
  created_at: string
  ad_count: number
  views: number
  clicks: number
}

/** One ad inside a campaign: a decal, a shape, and somewhere to send people. */
export type CampaignAd = {
  id: string
  size: AdSize
  asset_id: string
  file_path: string
  target_kind: AdTarget
  target_id: string | null
  target_path: string
  views: number
  clicks: number
  is_active: boolean
  created_at: string
}

/** The most Brix a campaign can carry, which is also its longest run. */
export const AD_MAX_KUBES = 2000
export const AD_MAX_DAYS = 30

/** How long that much keeps a campaign up, the same sum the database does. */
export const adDays = (kubes: number) =>
  Math.max(1, Math.min(AD_MAX_DAYS, Math.round((AD_MAX_DAYS * kubes) / AD_MAX_KUBES)))

/**
 * An ad to put in a slot of this size. Asking is what counts a view, so this
 * is called once per slot when a page is drawn and never in a loop.
 */
export async function pickAd(
  size: AdSize, spaceId?: string | null, avoid: string[] = [],
): Promise<ShownAd | null> {
  const rows = unwrap(await supabase.rpc('pick_ad', {
    slot: size,
    space: spaceId ?? null,
    avoid,
  })) as ShownAd[]
  return rows?.[0] ?? null
}

export async function recordAdClick(adId: string) {
  await supabase.rpc('record_ad_click', { target: adId })
}

/**
 * Everything the person signed in may advertise. An ad names the thing it is
 * for rather than an address, and the address is worked out from that thing,
 * so it cannot be pointed at somebody else's work.
 */
export async function listAdvertisable(): Promise<Advertisable[]> {
  return (unwrap(await supabase.rpc('advertisable')) as Advertisable[]) ?? []
}

// ------------------------------------------------------------- campaigns

export async function listCampaigns(): Promise<Campaign[]> {
  return (unwrap(await supabase.rpc('my_campaigns')) as Campaign[]) ?? []
}

export async function listCampaignAds(campaignId: string): Promise<CampaignAd[]> {
  return (unwrap(await supabase.rpc('campaign_ads', { campaign: campaignId })) as CampaignAd[]) ?? []
}

/** Starting a campaign. The budget is paid now and decides how long it runs. */
export async function createCampaign(name: string, kubes: number): Promise<string> {
  return unwrap(await supabase.rpc('create_campaign', {
    campaign_name: name,
    kubes,
  })) as string
}

export async function renameCampaign(campaignId: string, name: string) {
  unwrap(await supabase.rpc('rename_campaign', { target: campaignId, campaign_name: name }))
}

/** Stopping a campaign hands back whatever it did not spend. */
export async function endCampaign(campaignId: string): Promise<number> {
  return unwrap(await supabase.rpc('end_campaign', { target: campaignId })) as number
}

/** Putting a finished campaign back up. Returns when it now comes down. */
export async function renewCampaign(campaignId: string, kubes: number): Promise<string> {
  return unwrap(await supabase.rpc('renew_campaign', { target: campaignId, kubes })) as string
}

/** What a run of that many days costs, the same sum the database does. */
export const adKubesFor = (days: number) =>
  Math.max(10, Math.min(AD_MAX_KUBES, Math.ceil((AD_MAX_KUBES * Math.max(1, Math.min(30, days))) / 30)))

/**
 * Changing how long a campaign runs, counted from now. Longer costs the
 * difference; shorter costs nothing and returns nothing, because a clock you
 * can wind back for Brix is a refund with extra steps.
 */
export async function setCampaignDays(campaignId: string, days: number): Promise<string> {
  return unwrap(await supabase.rpc('set_campaign_days', { target: campaignId, days })) as string
}

/** Taking a finished campaign off the list, ads and all. */
export async function removeCampaign(campaignId: string): Promise<number> {
  return unwrap(await supabase.rpc('remove_campaign', { target: campaignId })) as number
}

// ------------------------------------------------------------------ ads

export type AdDetails = {
  size: AdSize
  assetId: string
  kind: AdTarget
  targetId?: string | null
  /** Only Kobblon's own account may point an ad off the site. */
  outward?: string | null
}

/** Putting an ad into a campaign. It costs nothing: the campaign is paid for. */
export async function addAd(campaignId: string, details: AdDetails): Promise<string> {
  return unwrap(await supabase.rpc('add_ad', {
    campaign: campaignId,
    ad_size: details.size,
    picture: details.assetId,
    kind: details.kind,
    target: details.targetId ?? null,
    outward: details.outward ?? null,
  })) as string
}

/** Changing an ad. What it has been shown and pressed stays with it. */
export async function editAd(adId: string, details: AdDetails) {
  unwrap(await supabase.rpc('edit_ad', {
    target_ad: adId,
    ad_size: details.size,
    picture: details.assetId,
    kind: details.kind,
    target: details.targetId ?? null,
    outward: details.outward ?? null,
  }))
}

/** Taking one ad out of a campaign. The money is the campaign's, so none moves. */
export async function removeAd(adId: string) {
  unwrap(await supabase.rpc('remove_ad', { target: adId }))
}

/** Resting one ad without touching the rest of the campaign. */
export async function pauseAd(adId: string, resting: boolean) {
  unwrap(await supabase.rpc('pause_ad', { target: adId, resting }))
}

// ------------------------------------------------------------- the shop

/**
 * What it costs to put something up at that price: a tenth of it, never less
 * than five and never more than 250. The same sum the database does, so the
 * price can be shown before anybody commits to it.
 */
export const listingFee = (price: number) =>
  Math.max(5, Math.min(250, Math.round((Number(price) || 0) * 0.1)))

/** The share of a sale Kobblon keeps; the rest reaches the creator. */
export const PLATFORM_SHARE = 35

/** The event happening in a community right now, if there is one. */
export type LiveEvent = {
  id: string
  content_id: number | null
  title: string
  subtitle: string | null
  starts_at: string
  ends_at: string | null
  attending_count: number
}

export async function currentEvent(communityId: string): Promise<LiveEvent | null> {
  const rows = unwrap(await supabase.rpc('current_event', { community: communityId })) as LiveEvent[]
  return rows?.[0] ?? null
}

/**
 * Telling the people who said they were going that an event has begun.
 * Nothing here runs on a timer, so the first person through the door does the
 * telling, and it only ever happens once per event.
 */
export async function announceStartedEvents(communityId?: string) {
  await supabase.rpc('announce_started_events', { community: communityId ?? null })
}

/** More like the thing you are looking at, and more from whoever made it. */
export async function listSimilarAssets(assetId: string, limit = 12): Promise<MarketAsset[]> {
  return (unwrap(await supabase.rpc('similar_assets', {
    target: assetId,
    limit_count: limit,
  })) as MarketAsset[]) ?? []
}

/** Putting something up for sale. Returns the fee that was paid. */
export async function listForSale(assetId: string, price: number): Promise<number> {
  return unwrap(await supabase.rpc('list_for_sale', { target: assetId, asking: price })) as number
}

/** Taking it back off sale. Returns what is handed back. */
export async function unlistForSale(assetId: string): Promise<number> {
  return unwrap(await supabase.rpc('unlist_for_sale', { target: assetId })) as number
}

/** Giving Brix to whoever made a Space. Returns what is left. */
export async function donateToSpace(spaceId: string, amount: number): Promise<number> {
  return unwrap(await supabase.rpc('donate_to_space', { space: spaceId, amount })) as number
}

// ------------------------------------------------------------- affiliates

export async function listRelations(
  communityId: string,
  relation: 'ally' | 'enemy',
  onlyPending = false,
): Promise<CommunityRelation[]> {
  return unwrap(await supabase.rpc('community_relations_list', {
    community: communityId, want: relation, only_pending: onlyPending,
  })) ?? []
}

export async function requestAlly(communityId: string, otherId: string) {
  unwrap(await supabase.rpc('request_ally', { community: communityId, other: otherId }))
}

export async function answerAllyRequest(communityId: string, otherId: string, accept: boolean) {
  unwrap(await supabase.rpc('answer_ally_request', {
    community: communityId, other: otherId, accept,
  }))
}

export async function declareEnemy(communityId: string, otherId: string) {
  unwrap(await supabase.rpc('declare_enemy', { community: communityId, other: otherId }))
}

export async function removeRelation(communityId: string, otherId: string) {
  unwrap(await supabase.rpc('remove_relation', { community: communityId, other: otherId }))
}

// ------------------------------------------------- moderation and the log

export async function listCommunityBanned(communityId: string): Promise<CommunityBan[]> {
  return unwrap(await supabase.rpc('community_banned', { community: communityId })) ?? []
}

export async function liftBan(communityId: string, targetId: string) {
  unwrap(await supabase.rpc('lift_ban', { community: communityId, target: targetId }))
}

export async function listCommunityAudit(communityId: string): Promise<CommunityAuditEntry[]> {
  return unwrap(await supabase.rpc('community_audit_log', { community: communityId })) ?? []
}

// ------------------------------------------- standing, appeals and support

export async function getStanding(): Promise<AccountStanding | null> {
  const rows = unwrap(await supabase.rpc('my_standing')) as AccountStanding[] | null
  return rows?.[0] ?? null
}

/**
 * What a locked-out account is told, and the way back in.
 *
 * Asked only when the row already says somebody is shut out - the profile
 * carries `is_suspended`, so a platform where nobody is suspended makes none
 * of these calls.
 */
export async function accountStanding(): Promise<AccountLock | null> {
  const rows = unwrap(await supabase.rpc('my_account_standing')) as AccountLock[] | null
  return rows?.[0] ?? null
}

/**
 * Coming back after a suspension has run out.
 *
 * Time does not lift it by itself: somebody has to say they are back, which
 * is the moment the rules can be put in front of them again. Refuses a
 * suspension still running and refuses a termination outright, and says so.
 */
export async function reactivateAccount(): Promise<boolean> {
  return (unwrap(await supabase.rpc('reactivate_my_account')) as boolean) ?? false
}

/**
 * Saying you have read it.
 *
 * One door for a warning and for a suspension whose time is spent, because
 * to the person pressing it they are the same sentence. Comes back saying
 * which of the two happened, so the page can say the right thing instead
 * of reloading and guessing.
 */
export async function acknowledgeStanding(): Promise<
  'warning_cleared' | 'back' | 'noted' | 'nothing'
> {
  const what = unwrap(await supabase.rpc('acknowledge_my_standing'))
  return (what as 'warning_cleared' | 'back' | 'noted' | 'nothing') ?? 'nothing'
}

/** Calling off a deletion while there is still something to call off. */
export async function reopenAccount(target: string, why?: string) {
  unwrap(await supabase.rpc('reopen_account', { target, why: why ?? null }))
}

/** The real one. Superadmin, and only on an account already on its way out. */
export async function eraseAccount(target: string) {
  unwrap(await supabase.rpc('erase_account', { target }))
}

export async function listViolations(): Promise<Violation[]> {
  const { data, error } = await supabase
    .from('violations')
    .select('id, rule, action, reason, target_type, target_id, blocks, expires_at, is_void, void_reason, created_at')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Violation[]
}

/**
 * The behaviour bar, asked of the server every time rather than remembered.
 *
 * It climbs by being read on a later day - each decision's weight fades
 * across its own window - so a copy held anywhere would be a value captured
 * before the thing that decides it moved. There is nothing to cache here.
 */
export async function getBehaviour(): Promise<Behaviour | null> {
  const rows = unwrap(await supabase.rpc('my_behaviour')) as Behaviour[] | null
  return rows?.[0] ?? null
}

/**
 * Everything that has happened to this account: the decisions and the chat
 * suspensions, newest first, each one saying which rank decided it. Kobby is
 * the automated one, and comes back as a rank rather than an id because
 * handing a browser the id of the moderator who suspended somebody is how a
 * moderator gets harassed.
 */
export async function moderationHistory(): Promise<ModerationRow[]> {
  return (unwrap(await supabase.rpc('my_moderation_history')) as ModerationRow[]) ?? []
}

export async function listAppeals(): Promise<Appeal[]> {
  const { data, error } = await supabase
    .from('appeals')
    .select('id, violation_id, body, status, decision_note, decided_at, created_at')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Appeal[]
}

/* ------------------------------------------------- the staff appeal queue */

export type AppealRow = {
  id: number
  status: 'open' | 'upheld' | 'declined' | 'worsened'
  body: string
  created_at: string
  decision_note: string | null
  decided_at: string | null
  decided_rank: StaffRank | 'staff' | null
  user_id: string
  username: string | null
  display_name: string | null
  avatar_url: string | null
  score: number
  band: BehaviourBand
  /** Which kind of decision is being argued with: a violation, or a timeout. */
  subject: 'violation' | 'timeout'
  /** First go or second. Nobody gets a third. */
  attempt: number
  violation_id: number | null
  timeout_id: string | null
  action: ViolationAction
  rule: string
  rule_ord: number | null
  rule_title: string | null
  gravity: number | null
  reason: string
  evidence: string | null
  target_type: string | null
  target_id: string | null
  blocks: string[]
  is_void: boolean
  expires_at: string | null
  decided_on: string
  /** Which rank decided the thing being appealed. Never who. */
  by_rank: ModeratedBy
  waiting_hours: number
}

/**
 * The appeals waiting to be answered.
 *
 * `decide_appeal` has existed since 0072 with nothing calling it, so every
 * appeal written from the standing page has been sitting unread while its
 * writer was told a person would look at it. This is the door.
 */
export async function appealQueue(which: 'open' | 'answered' | 'all' = 'open') {
  return (unwrap(await supabase.rpc('appeal_queue', { which })) as AppealRow[]) ?? []
}

export type AppealOutcome = 'upheld' | 'declined' | 'worsened'

export async function appealCounts(): Promise<{
  waiting: number; oldest_hours: number
  upheld_30d: number; declined_30d: number; worsened_30d: number
}> {
  const rows = unwrap(await supabase.rpc('appeal_counts')) as {
    waiting: number; oldest_hours: number
    upheld_30d: number; declined_30d: number; worsened_30d: number
  }[]
  return rows?.[0] ?? {
    waiting: 0, oldest_hours: 0, upheld_30d: 0, declined_30d: 0, worsened_30d: 0,
  }
}

/**
 * Answering one, three ways.
 *
 * Upholding voids the decision, or lifts the timeout, and lifts a
 * suspension nothing else holds. Worsening moves it one rung up and leaves
 * the original standing, because an appeal that found worse does not erase
 * what was already found.
 */
export async function decideAppeal(appeal: number, outcome: AppealOutcome, note: string) {
  unwrap(await supabase.rpc('decide_appeal', { appeal, outcome, note }))
}

/**
 * Appointing a moderator or an admin, which is a superadmin's.
 *
 * Superadmin is not one of the three words this takes, deliberately: that
 * rank is granted in the database by somebody who already holds it,
 * because a panel that can promote only has to be stolen once.
 */
export async function setStaffRank(
  target: string,
  rank: 'none' | 'moderator' | 'admin',
): Promise<string> {
  return unwrap(await supabase.rpc('set_staff_rank', { target, rank })) as string
}

/**
 * Marks somebody a tester, or stops.
 *
 * A tester carries no power: it is read for their rank in the Kobblon
 * community and for nothing else. Superadmin only, checked on the
 * server, because a control being hidden is not a permission.
 */
export async function setTester(target: string, yes: boolean): Promise<void> {
  unwrap(await supabase.rpc('set_tester', { who: target, yes }))
}

export async function fileAppeal(violationId: number, body: string): Promise<number> {
  return unwrap(await supabase.rpc('file_appeal', { violation: violationId, body })) as number
}

/** The same, about a chat or voice suspension rather than a violation. */
export async function fileAppealForTimeout(timeout: string, body: string): Promise<number> {
  return unwrap(await supabase.rpc('file_appeal_for_timeout', { timeout, body })) as number
}

/**
 * The one tap on the suspension card: "I did not say that."
 *
 * The words are written by the database, not here, so the Launcher and the
 * website cannot put two different claims in somebody's mouth.
 */
export async function iDidNotSayThat(timeout: string): Promise<number> {
  return unwrap(await supabase.rpc('i_did_not_say_that', { timeout })) as number
}

/** Goes used, when the window shuts, and whether another may be written. */
export async function myTimeoutAppealState(timeout: string): Promise<{
  used: number
  closes_at: string | null
  may: boolean
}> {
  const rows = unwrap(await supabase.rpc('my_timeout_appeal_state', { timeout })) as {
    used: number; closes_at: string | null; may: boolean
  }[] | null
  return rows?.[0] ?? { used: 0, closes_at: null, may: false }
}

/**
 * Whether this account may type and whether it may speak, asked of the
 * server rather than worked out from a row the client happens to hold.
 *
 * The Launcher asks this on joining and after every suspension card: a
 * client that greys the text box and leaves the microphone live is a voice
 * suspension that does not exist.
 */
export async function mayISpeak(): Promise<{
  chat: boolean
  voice: boolean
  until: string | null
  why: string | null
}> {
  const rows = unwrap(await supabase.rpc('may_i_speak')) as {
    chat: boolean; voice: boolean; until: string | null; why: string | null
  }[] | null
  return rows?.[0] ?? { chat: true, voice: true, until: null, why: null }
}

/**
 * A line the Launcher heard in voice chat, handed over to be read.
 *
 * One call per transcribed utterance. `whereAt` is whatever the
 * application calls the place it was said, kept so a moderator can tell
 * where it happened; nothing is looked up from it. Censored on the way in
 * by the same patterns chat goes through.
 */
export async function heardInVoice(said: string, whereAt?: string): Promise<number | null> {
  return (unwrap(await supabase.rpc('heard_in_voice', {
    said, where_at: whereAt ?? null,
  })) as number | null) ?? null
}

/** Whether something is switched off for this account, asked of the server. */
export async function blockedFrom(what: string): Promise<boolean> {
  return (unwrap(await supabase.rpc('is_blocked_from', { what })) as boolean) ?? false
}

// ------------------------------------------------------------ the inbox

/**
 * Your post, and nobody else's.
 *
 * Staw, 25 October: "the inbox messages arent for one single user, everyone
 * sees everyone else's inbox messages". He is staff, and that is the whole
 * of it - `mail_read` said `user_id = auth.uid() or is_moderator()` from
 * the day it was written, beside the policies for violations, appeals and
 * tickets where that exception is correct because the console has a queue
 * on each of them. There is no staff screen for somebody's post, so the
 * exception bought nothing and handed every moderator the whole table.
 *
 * Both halves are fixed. 0299 closes the policy, which is the wall; this
 * `eq` is the page saying what it wants, which is the courtesy. The order
 * matters for reading it later: the `eq` alone would have been the August
 * ticket fix, and the point of this one is that there was no reason to
 * leave the door open behind it.
 */
export async function listMail(): Promise<Letter[]> {
  const me = await myId()
  if (!me) return []

  const { data, error } = await supabase
    .from('mail')
    .select('id, kind, subject, body, link, is_read, created_at')
    .eq('user_id', me)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return (data ?? []) as Letter[]
}

export async function unreadMail(): Promise<number> {
  return (unwrap(await supabase.rpc('unread_mail')) as number) ?? 0
}

export async function readLetter(id: number) {
  unwrap(await supabase.rpc('read_mail', { letter: id }))
}

export async function readAllMail() {
  unwrap(await supabase.rpc('read_all_mail'))
}

// ---------------------------------------------------------------- support

/**
 * The tickets on the Support page: this person's own, and nobody else's.
 *
 * The `eq` is the whole of the fix for what Staw found - "WHY CAN I SEE
 * TICKETS MADE BY OTHER PEOPLE" - and it is worth saying what it is not.
 * `tickets_read` lets a moderator read every ticket, on purpose, because
 * that is what the console's Support queue is built on. So a moderator
 * asking this table for everything gets everything, correctly, and the
 * help page was asking for everything. It asks for theirs now.
 *
 * This narrowing is a page saying what it wants, not a wall. The wall is
 * the policy, and it still holds for anybody who is not staff.
 */
export async function listTickets(): Promise<Ticket[]> {
  const me = await myId()
  if (!me) return []

  const { data, error } = await supabase
    .from('support_tickets')
    .select('id, kind, topic, subject, status, contact_email, first_name, device, wants_human, org, org_role, updated_at, created_at')
    .eq('user_id', me)
    .order('updated_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Ticket[]
}

/* -------------------------------------------------- the staff ticket queue */

export type TicketRow = {
  id: number
  kind: TicketKind
  topic: TicketTopic
  subject: string
  status: TicketStatus
  first_name: string | null
  contact_email: string | null
  device: TicketDevice | null
  wants_human: boolean
  org: string | null
  org_role: string | null
  username: string | null
  /** Null for a ticket written by somebody who was not signed in. */
  user_id: string | null
  /** The first message, so a queue can be triaged without opening each one. */
  opener: string | null
  replies: number
  /** Whether the last word was theirs, which is the real order of work. */
  waiting_on_us: boolean
  created_at: string
  updated_at: string
}

/** Urgent first, then whoever has been waiting longest. Staff only. */
export async function ticketQueue(
  which: 'open' | 'urgent' | 'closed' | 'business' | 'all' = 'open',
) {
  return (unwrap(await supabase.rpc('ticket_queue', { which })) as TicketRow[]) ?? []
}

export async function ticketCounts(): Promise<{
  open_now: number; urgent: number; waiting: number; closed_today: number
}> {
  const rows = unwrap(await supabase.rpc('ticket_counts')) as {
    open_now: number; urgent: number; waiting: number; closed_today: number
  }[]
  return rows?.[0] ?? { open_now: 0, urgent: 0, waiting: 0, closed_today: 0 }
}

/** Moving a ticket along without writing on it. Staff only. */
export async function setTicketStatus(ticket: number, status: TicketStatus) {
  unwrap(await supabase.rpc('set_ticket_status', { ticket, status }))
}

export async function getTicket(id: number): Promise<Ticket | null> {
  const { data, error } = await supabase
    .from('support_tickets')
    .select('id, kind, topic, subject, status, contact_email, first_name, device, wants_human, org, org_role, updated_at, created_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Ticket | null) ?? null
}

export async function listTicketMessages(id: number): Promise<TicketMessage[]> {
  const { data, error } = await supabase
    .from('support_messages')
    .select('id, sender_id, from_staff, body, created_at')
    .eq('ticket_id', id)
    .order('created_at')
  if (error) throw new Error(error.message)
  return (data ?? []) as TicketMessage[]
}

/**
 * Writing a ticket.
 *
 * Callable with no session since 0293: somebody locked out of their account
 * cannot sign in to say so, and a company writing about a partnership has no
 * account at all. The server asks for an email in both of those cases,
 * because without one the ticket has no way back - the reply lands on this
 * page only for somebody who can get to this page as themselves.
 */
export async function openTicket(card: {
  topic: TicketTopic
  subject: string
  body: string
  contact_email?: string | null
  first_name?: string | null
  device?: TicketDevice | null
  wants_human?: boolean
  kind?: TicketKind
  /** Business tickets only; the server drops them from a player's. */
  org?: string | null
  org_role?: string | null
}): Promise<number> {
  return unwrap(await supabase.rpc('open_ticket', {
    topic: card.topic,
    subject: card.subject,
    body: card.body,
    contact_email: card.contact_email ?? null,
    first_name: card.first_name ?? null,
    device: card.device ?? null,
    wants_human: card.wants_human ?? false,
    kind: card.kind ?? 'player',
    org: card.org ?? null,
    org_role: card.org_role ?? null,
  })) as number
}

/**
 * Writing on a ticket.
 *
 * `as_staff` is which hat: left off, whichever the writer holds, which is
 * what the console wants. `false` is the person's own name, which is what
 * the Support page wants - and what a moderator reading their own help page
 * got wrong before, answering themselves as Kobblon. The database refuses
 * either hat to somebody who has no right to it; this only says which was
 * meant.
 */
export async function replyTicket(id: number, body: string, asStaff?: boolean) {
  unwrap(await supabase.rpc('reply_ticket', {
    ticket: id,
    body,
    as_staff: asStaff ?? null,
  }))
}

export async function closeTicket(id: number) {
  unwrap(await supabase.rpc('close_ticket', { ticket: id }))
}

export async function getViolation(id: number): Promise<Violation | null> {
  const { data, error } = await supabase
    .from('violations')
    .select('id, rule, action, reason, target_type, target_id, blocks, expires_at, is_void, void_reason, created_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Violation | null) ?? null
}

/**
 * How a decision of yours stands on appeals: goes used, when the window
 * shuts, and whether another one may be written now. Straight from the
 * server, because the four walls are the server's to decide.
 */
export async function myAppealState(violation: number): Promise<{
  used: number
  closes_at: string | null
  may: boolean
}> {
  const rows = unwrap(await supabase.rpc('my_appeal_state', { violation })) as {
    used: number; closes_at: string | null; may: boolean
  }[] | null
  return rows?.[0] ?? { used: 0, closes_at: null, may: false }
}

export async function getAppeal(violationId: number): Promise<Appeal | null> {
  const { data, error } = await supabase
    .from('appeals')
    .select('id, violation_id, body, status, decision_note, decided_at, created_at')
    .eq('violation_id', violationId)
    // The latest go, since 0223 allows a second one. `maybeSingle` threw the
    // moment anybody used theirs.
    .order('attempt', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as Appeal | null) ?? null
}

// ------------------------------------------------------------------ worlds

const WORLD_FIELDS = 'id, owner_id, is_published, archived_at, updated_at, content_id, slug, name, description, creator_name, creator_username, cover_url, emblem_url, devices, runtime_version, visit_count, like_count, dislike_count, favourite_count, genre, maturity, published_at'

export type WorldSort = 'trending' | 'new' | 'popular'

/**
 * Worlds to look through.
 *
 * The same shape the Space directory had, because the job is the same one:
 * what is being played, what is new, what people liked.
 */
export async function listWorlds(options: {
  sort?: WorldSort
  genre?: string | 'all'
  search?: string
  limit?: number
  /** Keep only Worlds that say they run on this machine (0341). */
  device?: WorldDevice | 'any'
  /** Keep only Worlds with a live server in this region (0342). */
  region?: WorldRegion | 'anywhere'
} | number = {}): Promise<World[]> {
  // The old call took a count. Anything still doing that keeps working.
  const settings = typeof options === 'number' ? { limit: options } : options
  const {
    sort = 'new', genre = 'all', search, limit = 24,
    device = 'any', region = 'anywhere',
  } = settings

  /*
   * Where, first, because it decides which Worlds can be in the answer at
   * all. It is a second read rather than a join: PostgREST would need an
   * inner embed on world_servers to filter by one, and that drags every
   * matching server row back with the Worlds. This asks the servers table
   * for the ids and nothing else.
   *
   * No live server in that region means no Worlds, and that is the honest
   * answer rather than everything unfiltered.
   */
  let onlyThese: string[] | null = null
  if (region !== 'anywhere') {
    const { data: there, error: whereError } = await supabase
      .from('world_servers')
      .select('world_id')
      .eq('region', region)
      .is('closed_at', null)
    if (whereError) throw new Error(whereError.message)
    onlyThese = [...new Set((there ?? []).map((one) => one.world_id as string))]
    if (!onlyThese.length) return []
  }

  let query = supabase
    .from('worlds')
    .select(WORLD_FIELDS)
    .eq('is_published', true)
    .eq('is_removed', false)
    .limit(limit)

  if (genre !== 'all') query = query.eq('genre', genre)
  if (device !== 'any') query = query.contains('devices', [device])
  if (onlyThese) query = query.in('id', onlyThese)
  if (search?.trim()) query = query.ilike('name', `%${search.trim()}%`)

  query = sort === 'new'
    ? query.order('published_at', { ascending: false })
    : sort === 'popular'
      ? query.order('like_count', { ascending: false })
      : query.order('visit_count', { ascending: false })

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as World[]
}

/** One region with servers open in it right now. */
export type LiveRegion = { region: WorldRegion; servers: number; worlds: number }

/**
 * The regions that actually have a server open in them.
 *
 * The location filter is built from this rather than from a list of places,
 * so it never offers somewhere that would come back empty. Until the
 * Launcher starts saying where it opened a server, this is empty and the
 * control says so, which is the truth rather than two hundred countries
 * that all find nothing.
 */
export async function liveWorldRegions(): Promise<LiveRegion[]> {
  return (unwrap(await supabase.rpc('live_world_regions')) ?? []) as LiveRegion[]
}

/**
 * Worlds to put in front of somebody who is looking at this one.
 *
 * Its own genre first, because the strongest thing known about a reader on
 * a World's page is the World they are reading about, and then the busiest
 * of everything else to fill the row. This World is never in it, and
 * neither is anything unpublished.
 *
 * The ranking is done here rather than by a function in the database, and
 * that is worth knowing: it is two ordered reads, not a recommender that
 * learns. When there is a `recommended_worlds` to call - the Catalog has
 * `recommended_avatar_items` and this is the same job - this becomes one
 * call and the page does not change.
 */
export async function recommendedWorlds(
  besides: string,
  genre?: string | null,
  limit = 12,
): Promise<World[]> {
  const read = async (sameGenre: boolean) => {
    let query = supabase.from('worlds').select(WORLD_FIELDS)
      .eq('is_published', true).eq('is_removed', false)
      .neq('id', besides)
      .order('visit_count', { ascending: false })
      .limit(limit)
    if (sameGenre) query = query.eq('genre', genre as string)
    const { data, error } = await query
    if (error) throw new Error(error.message)
    return (data ?? []) as World[]
  }

  const near = genre ? await read(true) : []
  if (near.length >= limit) return near.slice(0, limit)

  /* Filled from the busiest, with whatever the first read already has
     taken out - the same World twice in one row is worse than a short row. */
  const rest = (await read(false)).filter(
    (one) => !near.some((already) => already.id === one.id),
  )
  return [...near, ...rest].slice(0, limit)
}

/**
 * The Worlds this person has been in, most recent first.
 *
 * `world_visits` keeps one row per person per World per day, so the same
 * World played all week is several rows and the list has to fold them: the
 * first time a World appears is the last day it was played, and every later
 * row for it is the same World on an older day.
 *
 * No `eq` on the person. The row-level policy on `world_visits` allows each
 * account its own rows and nothing else, which is the only place that can
 * be enforced - a filter written here would be a filter anybody could take
 * back out.
 */
export async function listRecentlyPlayedWorlds(limit = 12): Promise<World[]> {
  const { data, error } = await supabase
    .from('world_visits')
    .select(`on_day, world:worlds (${WORLD_FIELDS})`)
    .order('on_day', { ascending: false })
    .limit(limit * 4)
  if (error) throw new Error(error.message)

  const seen = new Set<string>()
  const out: World[] = []
  for (const row of (data ?? []) as unknown as { world: World | null }[]) {
    const world = row.world
    if (!world || world.is_published === false || seen.has(world.id)) continue
    seen.add(world.id)
    out.push(world)
    if (out.length >= limit) break
  }
  return out
}

/** The Worlds somebody kept. */
export async function listFavouriteWorlds(userId: string): Promise<World[]> {
  const { data, error } = await supabase
    .from('world_favourites')
    .select(`world:worlds (${WORLD_FIELDS})`)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as { world: World | null }[])
    .map((row) => row.world)
    .filter(Boolean) as World[]
}

/** What somebody has out, for their profile. */
export async function listWorldsByOwner(ownerId: string, includeDrafts = false): Promise<World[]> {
  let query = supabase.from('worlds').select(WORLD_FIELDS)
    .eq('owner_id', ownerId).eq('is_removed', false)
  if (!includeDrafts) query = query.eq('is_published', true)
  const { data, error } = await query.order('updated_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as World[]
}

/**
 * By the number in its address, which is how the website links to one.
 *
 * The owner comes with it, because "By somebody" on a World's page should
 * lead to that somebody rather than being a piece of text.
 */
export async function getWorld(contentId: number): Promise<World | null> {
  const { data, error } = await supabase
    .from('worlds')
    /*
     * Named by the column, which is the only form that is both unambiguous
     * and safe from a rename.
     *
     * There are three ways from a World to a person, not one: owner_id, and
     * the two junctions world_opinions and world_favourites, which each
     * point at worlds and at profiles and so read as many-to-many. Asking
     * for `profiles` on its own is ambiguous, and asking for a constraint by
     * name breaks the day somebody renames a table.
     */
    .select(`${WORLD_FIELDS}, owner:profiles!owner_id (id, username, display_name, avatar_url, is_admin, is_guest)`)
    .eq('content_id', contentId)
    .eq('is_removed', false)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return (data as World | null) ?? null
}

// ------------------------------------------- signing in to an application

/**
 * A code for a Kobblon application, minted for whoever is signed in here.
 *
 * Worth one exchange and two minutes. It travels through a protocol link, so
 * it is never a session and never a token: those end up in shell history.
 */
export async function mintAppCode(client: 'launcher' | 'creator'): Promise<string> {
  return unwrap(await supabase.rpc('mint_app_code', { which: client })) as string
}

// --------------------------------------------------------- making a World

/**
 * A new World, empty and unpublished.
 *
 * Creator calls this, uploads the manifest to `<id>/manifest.json` in the
 * `worlds` bucket, then publishes. The manifest is a file rather than a
 * column: it is fetched at the start of every session and it only grows.
 */
export async function createWorld(name: string): Promise<World> {
  return unwrap(await supabase.rpc('create_world', { called: name })) as World
}

/** Puts a World out, or takes it back in. */
export async function publishWorld(id: string, out = true): Promise<World> {
  return unwrap(await supabase.rpc('publish_world', { which: id, out_now: out })) as World
}

/** Which pile of somebody's Worlds to look at. */
export type WorldShelf = 'active' | 'published' | 'drafts' | 'archived' | 'all'

/**
 * Everything somebody has built.
 *
 * Archived Worlds are left out unless asked for: putting something away
 * should mean not seeing it.
 */
export async function myWorlds(shelf: WorldShelf = 'active'): Promise<World[]> {
  return (unwrap(await supabase.rpc('my_worlds', { shelf })) as World[]) ?? []
}

/** Putting a World away, or taking it back out. Not the same as unpublishing. */
export async function archiveWorld(id: string, away = true): Promise<World> {
  return unwrap(await supabase.rpc('archive_world', { which: id, away })) as World
}

/**
 * Getting rid of a World for good.
 *
 * The files go with it. What people thought of it is kept, because a
 * moderator looking into a report needs the thing the report is about.
 */
export async function deleteWorld(id: string) {
  unwrap(await supabase.rpc('delete_world', { which: id }))
}

/**
 * Everything about a World that is not its scene.
 *
 * One function, called by the Create pages here and by Creator on the
 * desktop, because two signatures would mean two sets of rules about who may
 * change what. Leaving a field out leaves it alone.
 */
export async function configureWorld(id: string, changes: {
  name?: string
  description?: string
  genre?: string | null
  maturity?: WorldMaturity
  /**
   * The wide picture, 16/9: a path inside this World's own folder, or ''
   * to take it off. This is the one at the top of its page.
   */
  cover?: string
  /**
   * The square one, same rule. Two pictures because a World is drawn both
   * ways and one cut to a square was being stretched across the other
   * (0367).
   */
  emblem?: string
  /** What it runs on. Left out, it is left alone; never empty (0343). */
  devices?: WorldDevice[]
}): Promise<World> {
  return unwrap(await supabase.rpc('configure_world', {
    which: id,
    called: changes.name ?? null,
    about: changes.description ?? null,
    genre: changes.genre ?? null,
    maturity: changes.maturity ?? null,
    cover: changes.cover ?? null,
    runs_on: changes.devices ?? null,
    emblem: changes.emblem ?? null,
  })) as World
}

/** The genres, in the order they are shown. One list, shared by both clients. */
export async function worldGenres(): Promise<WorldGenre[]> {
  return (unwrap(await supabase.rpc('world_genre_list')) as WorldGenre[]) ?? []
}

/** What a World shows of itself, in the order it chose. */
/** A badge a World hands out. `content_id` is the number used in scripts. */
export type WorldBadge = {
  id: string
  content_id: number
  world_id: string
  name: string
  description: string | null
  icon_url: string | null
  is_enabled: boolean
  awarded_count: number
}

/** Something a World sells. Free is allowed - a pass can be a key. */
export type WorldPass = {
  id: string
  content_id: number
  world_id: string
  name: string
  description: string | null
  icon_url: string | null
  price: number
  is_for_sale: boolean
  /*
   * What somebody in Klub Kobblon pays, in whole Brix, worked out by the
   * database. It is here whoever is reading, member or not, because the
   * card shows a visitor what the Klub would save them.
   */
  klub_price: number
  /*
   * What the person reading pays, right now. The Buy button shows this
   * one and hands it straight back as `expect`, so no page ever works a
   * price out for itself.
   */
  my_price: number
}

export async function badgesOf(worldId: string): Promise<WorldBadge[]> {
  return (unwrap(await supabase.rpc('badges_of', { wanted: worldId })) as WorldBadge[]) ?? []
}

export async function passesOf(worldId: string): Promise<WorldPass[]> {
  return (unwrap(await supabase.rpc('passes_of', { wanted: worldId })) as WorldPass[]) ?? []
}

/**
 * Makes one and hands back its number.
 *
 * The number is the point: it is what somebody pastes into a script in the
 * Workspace to award the badge or check for the pass. The database refuses
 * anybody who does not own the World, so this does not check first - asking
 * twice only means two ways to be wrong.
 */
export async function makeWorldBadge(
  worldId: string, name: string, description: string | null, picture: string,
): Promise<number> {
  return unwrap(await supabase.rpc('make_world_badge', {
    wanted: worldId, called: name, about: description ?? null, picture,
  })) as number
}

export async function makeWorldPass(
  worldId: string, name: string, description: string | null, price: number, picture: string,
): Promise<number> {
  return unwrap(await supabase.rpc('make_world_pass', {
    wanted: worldId, called: name, about: description ?? null, costs: price, picture,
  })) as number
}

// --------------------------------------------------------------- the wall

/** One post on somebody's wall, as both readers hand it back. */
export type WallPost = {
  id: number
  wall_id: string
  author_id: string
  body: string
  pinned: boolean
  created_at: string
  /** Set once it has been changed, so a card can say so. */
  edited_at: string | null
  replies: number
  author_username: string
  author_display_name: string | null
  author_avatar_url: string | null
  /** Only from the feed: whose wall it was written on. */
  wall_username?: string
  wall_display_name?: string | null
  media_kind: 'clip' | 'shot' | null
  media_id: string | null
  media_path: string | null
  media_poster: string | null
  /** Always said out loud. Staw: a picture says which World it is from. */
  media_world: string | null
  media_world_slug: string | null
  media_world_tag: number | null
}

export type WallReply = {
  id: number
  author_id: string
  body: string
  created_at: string
  author_username: string
  author_display_name: string | null
  author_avatar_url: string | null
}

export async function wallOf(userId: string, howMany = 30): Promise<WallPost[]> {
  return (unwrap(await supabase.rpc('wall_of', {
    target: userId, limit_count: howMany,
  })) as WallPost[]) ?? []
}

export async function wallFeed(howMany = 30): Promise<WallPost[]> {
  return (unwrap(await supabase.rpc('wall_feed', { limit_count: howMany })) as WallPost[]) ?? []
}

export async function wallReplies(postId: number, howMany = 50): Promise<WallReply[]> {
  return (unwrap(await supabase.rpc('wall_replies', {
    post: postId, limit_count: howMany,
  })) as WallReply[]) ?? []
}

/**
 * Writing on a wall.
 *
 * The mention rule is the server's: a post naming somebody who does not
 * want to be named by you is refused outright, rather than posted with
 * the pill hidden. Hiding the pill still sends the words.
 */
export async function postToWall(input: {
  wall: string
  body: string
  replyTo?: number | null
  media?: { kind: 'clip' | 'shot'; id: string } | null
}): Promise<number> {
  return unwrap(await supabase.rpc('post_to_wall', {
    wall: input.wall,
    says: input.body,
    replying: input.replyTo ?? null,
    media_is: input.media?.kind ?? null,
    media: input.media?.id ?? null,
  })) as number
}

/** The author, the wall's owner or a moderator. Nobody else. */
export async function removeWallPost(postId: number): Promise<void> {
  unwrap(await supabase.rpc('remove_wall_post', { post: postId }))
}

/**
 * Changing what you wrote. The author only - a wall's owner may take a
 * post down, which is their wall, but rewriting somebody else's words
 * under their name is a different thing and the server refuses it.
 */
export async function editWallPost(postId: number, body: string): Promise<void> {
  unwrap(await supabase.rpc('edit_wall_post', { post: postId, says: body }))
}

/** The wall's owner only, one at a time, never a reply. */
export async function pinWallPost(postId: number, onTop: boolean): Promise<void> {
  unwrap(await supabase.rpc('pin_wall_post', { post: postId, on_top: onTop }))
}

/** Who may put your name in a post. */
export async function setMentionPolicy(
  policy: 'everyone' | 'friends' | 'nobody',
): Promise<void> {
  unwrap(await supabase.rpc('set_mention_policy', { policy }))
}

/**
 * Who may write on your wall. `nobody` turns it off: the wall stops being
 * drawn for anybody but you, and the posts are kept rather than thrown
 * away, so turning it back on brings them back.
 */
export async function setWallPolicy(
  policy: 'everyone' | 'friends' | 'nobody',
): Promise<void> {
  unwrap(await supabase.rpc('set_wall_policy', { policy }))
}

/**
 * Which of these names are real accounts.
 *
 * One call for a whole page of posts: a wall of thirty can hold a hundred
 * names, and asking once per name is how a feed starts to crawl.
 */
export type NamedPerson = {
  username: string
  id: string
  display_name: string | null
  avatar_url: string | null
  content_id: number | null
}

export async function peopleNamed(names: string[]): Promise<NamedPerson[]> {
  if (!names.length) return []
  return (unwrap(await supabase.rpc('people_named', { names })) as NamedPerson[]) ?? []
}

/** Whether you may write on somebody's wall, asked before the box is drawn. */
export async function mayWriteWall(me: string, owner: string): Promise<boolean> {
  return (unwrap(await supabase.rpc('may_write_wall', { speaker: me, owner })) as boolean) ?? false
}

/** Where a wall post's picture or clip lives. */
export function wallMediaUrl(one: WallPost): string | null {
  if (!one.media_kind || !one.media_path) return null
  const bucket = one.media_kind === 'clip' ? 'clips' : 'screens'
  const path = one.media_kind === 'clip' ? (one.media_poster ?? one.media_path) : one.media_path
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/**
 * Taking something out of your own inventory.
 *
 * A real delete, not a hide: a Catalog item is a thing you have rather
 * than a thing you wear on a profile, so there is nothing left behind. No
 * refund, and the card says so before it asks. Your own creation is
 * refused - taking that down is a different act with different
 * consequences for whoever bought it.
 *
 * A marketplace asset has had `dropFromInventory` since 0030 and keeps it.
 */
export async function dropOwnedItem(itemId: string): Promise<void> {
  unwrap(await supabase.rpc('drop_owned_item', { item: itemId }))
}

/**
 * Changing one after it is made. `null` leaves a field alone, and the
 * emblem cannot be cleared: a badge with none is the thing the database
 * refuses to make.
 */
export async function editWorldBadge(badgeId: string, changes: {
  name?: string | null
  description?: string | null
  enabled?: boolean | null
  picture?: string | null
}): Promise<void> {
  unwrap(await supabase.rpc('edit_world_badge', {
    badge: badgeId,
    called: changes.name ?? null,
    about: changes.description ?? null,
    enabled: changes.enabled ?? null,
    picture: changes.picture ?? null,
  }))
}

export async function editWorldPass(passId: string, changes: {
  name?: string | null
  description?: string | null
  price?: number | null
  selling?: boolean | null
  picture?: string | null
}): Promise<void> {
  unwrap(await supabase.rpc('edit_world_pass', {
    pass: passId,
    called: changes.name ?? null,
    about: changes.description ?? null,
    costs: changes.price ?? null,
    selling: changes.selling ?? null,
    picture: changes.picture ?? null,
  }))
}

/** Throwing one away. Refused once anybody has earned or bought it. */
export async function dropWorldBadge(badgeId: string): Promise<void> {
  unwrap(await supabase.rpc('drop_world_badge', { badge: badgeId }))
}

export async function dropWorldPass(passId: string): Promise<void> {
  unwrap(await supabase.rpc('drop_world_pass', { pass: passId }))
}

/**
 * The emblem for a badge or a gamepass.
 *
 * Required since 0383: a badge nobody drew is a grey square on a profile
 * for ever, and the column has been there since 0166 waiting for somebody
 * to insist. The picture goes where every other platform picture goes.
 */
export async function uploadEmblem(userId: string, file: File): Promise<string> {
  const small = await shrink(file, BUDGET.emblem)
  const extension = small.name.split('.').pop()?.toLowerCase() ?? 'png'
  const path = `${userId}/emblem-${Date.now()}.${extension}`
  const { error } = await supabase.storage
    .from('avatars').upload(path, small, {
      contentType: typeOf(small, 'image/png'), upsert: true, cacheControl: FOREVER,
    })
  if (error) throw new Error(error.message)
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}

/** A badge's own page, by the number in its address. */
export type BadgePage = {
  id: string
  content_id: number
  name: string
  description: string | null
  icon_url: string | null
  is_enabled: boolean
  awarded_count: number
  created_at: string
  world_id: string
  world_tag: number
  world_slug: string | null
  world_name: string
  world_emblem: string | null
  owner_id: string
  owner_username: string
  owner_display_name: string | null
  /** Whether the person asking has it. */
  holds: boolean
  /** Whether they are showing it. Meaningless unless `holds`. */
  shown: boolean
}

/** A gamepass's own page. `sold` is how many hold it. */
export type PassPage = {
  id: string
  content_id: number
  name: string
  description: string | null
  icon_url: string | null
  price: number
  is_for_sale: boolean
  created_at: string
  world_id: string
  world_tag: number
  world_slug: string | null
  world_name: string
  world_emblem: string | null
  owner_id: string
  owner_username: string
  owner_display_name: string | null
  sold: number
  holds: boolean
  shown: boolean
  /*
   * What somebody in Klub Kobblon pays, in whole Brix, worked out by the
   * database. It is here whoever is reading, member or not, because the
   * card shows a visitor what the Klub would save them.
   */
  klub_price: number
  /*
   * What the person reading pays, right now. The Buy button shows this
   * one and hands it straight back as `expect`, so no page ever works a
   * price out for itself.
   */
  my_price: number
}

export async function badgePage(tag: number): Promise<BadgePage | null> {
  const rows = unwrap(await supabase.rpc('badge_page', { tag })) as BadgePage[] | null
  return rows?.[0] ?? null
}

export async function passPage(tag: number): Promise<PassPage | null> {
  const rows = unwrap(await supabase.rpc('pass_page', { tag })) as PassPage[] | null
  return rows?.[0] ?? null
}

/**
 * Buys a gamepass.
 *
 * Every refusal is the database's: signed in, not a guest, on sale, not
 * already held, not your own World's, and affordable. The page shows the
 * price and nothing else; a page is a suggestion.
 *
 * `expect` is what the person was shown, in Brix. Pass it and the
 * purchase refuses unless that is still what they would pay, which is
 * the only way to close the gap: reading the price again just before
 * buying narrows it to well under a second and never to nothing, because
 * only the transaction that charges can hold a price still.
 */
export async function buyPass(passId: string, expect?: number): Promise<void> {
  unwrap(await supabase.rpc('buy_pass', { pass: passId, expect: expect ?? null }))
}

/** What somebody holds. Hidden ones only on your own page. */
export type HeldPass = {
  id: string
  content_id: number
  name: string
  icon_url: string | null
  price: number
  world_id: string
  world_name: string
  got_at: string
  shown: boolean
}

export async function passesHeld(userId: string): Promise<HeldPass[]> {
  return (unwrap(await supabase.rpc('passes_held', { target: userId })) as HeldPass[]) ?? []
}

/**
 * Whether a thing you have is on your profile.
 *
 * Not a delete. Staw: "remove gamepasses & badges from ur profile if u own
 * it from the item page" - the pass still opens whatever it opens and the
 * badge still counts, it is just not on display.
 */
export async function showWorldBadge(badgeId: string, onProfile: boolean): Promise<void> {
  unwrap(await supabase.rpc('show_world_badge', { badge: badgeId, on_profile: onProfile }))
}

export async function showSpaceBadge(badgeId: string, onProfile: boolean): Promise<void> {
  unwrap(await supabase.rpc('show_space_badge', { badge: badgeId, on_profile: onProfile }))
}

export async function showPass(passId: string, onProfile: boolean): Promise<void> {
  unwrap(await supabase.rpc('show_pass', { pass: passId, on_profile: onProfile }))
}

/** Somebody in a server right now, as the server list hands them over. */
export type PlayerThere = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  avatar_changed_at: string | null
}

/** A running server, with the faces of the people in it. */
export type RunningServer = {
  id: string
  capacity: number
  how_many: number
  people: PlayerThere[]
}

/**
 * The servers of a World, with who is in each.
 *
 * Presence here is a claim that expires: somebody counts as playing while
 * they have said so recently. Nobody can be relied on to say goodbye - an
 * application is closed, a connection drops - so a list built on joins and
 * leaves alone would only ever grow. Read this again rather than keeping it;
 * it is true for about a minute and a half.
 */
export async function serversOf(worldId: string, faces = 6): Promise<RunningServer[]> {
  return (unwrap(await supabase.rpc('servers_of', { wanted: worldId, faces })) as RunningServer[]) ?? []
}

/**
 * Where somebody is, right now - the other direction from `serversOf`.
 *
 * Everything in the roster reads "who is in this World". A profile and a
 * hover card ask "where is this person", and answering that by listing
 * every server of every World and looking for a face is a screen that
 * reads the whole roster to draw one line. `where_they_are` (0317) takes
 * the people a screen is already drawing and gives back the one row each.
 *
 * It takes an array because every caller has a list: a friends list, a
 * hover card lit from one, a profile which is a list of one. One round trip
 * for the screen, not one per face.
 *
 * Private servers, unpublished Worlds and removed ones are not in the
 * answer - the function drops them. Somebody in a private server reads here
 * as not playing, which is a deliberate omission and the right one: a card
 * that tells a stranger you are in a room they cannot see is worse than
 * silence.
 *
 * True for about a minute and a half. Read it again rather than keeping it.
 */
export type Whereabouts = {
  user_id: string
  world_id: string
  world_name: string
  world_content_id: number | null
  /** The World's cover, so a card can show what it is rather than name it. */
  world_cover: string | null
  server_id: string
  how_many: number
  capacity: number
  since: string
}

export async function whereTheyAre(who: string[]): Promise<Whereabouts[]> {
  if (!who.length) return []
  return (unwrap(await supabase.rpc('where_they_are', { who })) as Whereabouts[]) ?? []
}

/** How many people are in a World right now, across every server. */
/**
 * Which of a World's servers your friends are in, and which friends.
 *
 * `servers_of` draws the first few faces in a room, so a friend who turned
 * up seventh is in there and invisible. This asks the question directly
 * (0328), and the Servers tab puts those rooms in their own section above
 * the rest - which is what Staw asked for.
 *
 * Signed out there is nobody to look for: the function is not granted to
 * `anon`, so a caller with no session should not ask.
 */
export async function friendsInServers(worldId: string): Promise<Record<string, PlayerThere[]>> {
  const rows = (unwrap(await supabase.rpc('friends_in_servers', { wanted: worldId }))
    ?? []) as { server_id: string; who: PlayerThere[] }[]
  const answer: Record<string, PlayerThere[]> = {}
  for (const row of rows) answer[row.server_id] = row.who ?? []
  return answer
}

export async function playingNow(worldId: string): Promise<number> {
  return (unwrap(await supabase.rpc('playing_now', { wanted: worldId })) as number) ?? 0
}
/**
 * How many people are inside a World right now, across all of them.
 *
 * Not people_online, which the Discover badge used to read: that is
 * signed in and seen lately, so somebody reading the Catalog counts.
 * The badge wears the playing mark, so it shows the number that mark
 * means. 0438.
 */
export async function playersNow(): Promise<number> {
  return (unwrap(await supabase.rpc('players_now')) as number) ?? 0
}


/**
 * How many are in each of several Worlds, in one question.
 *
 * The same count as `playingNow`, for a list: a shelf of cards asking one
 * at a time is one round trip per card. Worlds with nobody in them are not
 * in the answer at all, so this fills them in as zero - a caller should be
 * able to read the result without knowing that.
 */
export async function playingIn(worldIds: string[]): Promise<Record<string, number>> {
  if (!worldIds.length) return {}
  const answer: Record<string, number> = {}
  for (const id of worldIds) answer[id] = 0

  try {
    const rows = (unwrap(await supabase.rpc('playing_in', { wanted: worldIds }))
      ?? []) as { world_id: string; how_many: number }[]
    for (const row of rows) answer[row.world_id] = row.how_many
    return answer
  } catch {
    /*
     * `playing_in` is migration 0326 and the database may not have it yet.
     * Rather than every card on the site reading blank until somebody
     * applies a file, fall back to the count that has always been there,
     * one per World.
     *
     * This is the N+1 the batch exists to avoid, and it is deliberately
     * kept: a dozen small reads on a shelf is worse than one and much
     * better than a number Staw can see is wrong. It stops happening by
     * itself the moment 0326 is applied.
     */
    const counts = await Promise.all(
      worldIds.map(async (id) => {
        try {
          return [id, await playingNow(id)] as const
        } catch {
          return [id, 0] as const
        }
      }),
    )
    for (const [id, how_many] of counts) answer[id] = how_many
    return answer
  }
}

/** A World the people who played this one also played. */
export type AlsoJoined = {
  id: string
  content_id: number
  slug: string | null
  name: string
  emblem_url: string | null
  cover_url: string | null
  creator_name: string | null
  like_count: number
  dislike_count: number
  playing: number
}

/**
 * Worlds joined by the people who joined this one.
 *
 * Built from what people actually did, so it is empty until they have done
 * it. A World nobody has played alongside anything else recommends nothing,
 * and that is the honest answer rather than a filler row.
 */
export async function alsoJoined(worldId: string, howMany = 6): Promise<AlsoJoined[]> {
  return (unwrap(await supabase.rpc('also_joined', { wanted: worldId, how_many: howMany })) as AlsoJoined[]) ?? []
}

export async function worldMedia(worldId: string): Promise<WorldMedium[]> {
  const { data, error } = await supabase
    .from('world_media')
    .select('id, world_id, position, kind, path, poster_path, created_at')
    .eq('world_id', worldId)
    .order('position')
  if (error) throw new Error(error.message)
  return (data ?? []) as WorldMedium[]
}

/**
 * Arriving in a World server.
 *
 * The one door, and the only thing on the platform that decides whether an
 * account may be in a room. A `room=` in a `kobblon://play/<id>` link and a
 * `?server=` in a web one are hints about where somebody wants to go; this
 * is the answer about whether they may.
 *
 * It throws. A suspended or banned account gets `Lost connection.` and
 * nothing else - the same four words a vanished server gets, because the
 * place to be told about your account is the card and the website, where
 * there is room to say it and an appeal to press. A client is not expected
 * to read the message: it shows what it always shows and asks
 * `myAccountStanding()` when somebody presses Leave.
 */
export async function joinWorldServer(server: string): Promise<void> {
  unwrap(await supabase.rpc('join_world_server', { server }))
}

/**
 * The heartbeat, said every so often while playing. **False means leave.**
 *
 * It returned nothing until 0334, which meant a sanction landing on
 * somebody mid-game reached them only when they next tried to join
 * something - so a player banned while playing carried on playing. The
 * heartbeat was already running and already proving they were there, so it
 * is the honest place for the answer rather than a second call nobody would
 * remember to make.
 *
 * A client that ignores the `false` keeps its row warm and gains nothing by
 * it: every other door is guarded on its own, and a row in `world_players`
 * has never been permission to do anything.
 */
export async function stillInWorld(server: string): Promise<boolean> {
  return (unwrap(await supabase.rpc('still_in_world', { server })) as boolean) ?? false
}

/** What the person reading the page has already said about this World. */
export async function myWorldStanding(worldId: string): Promise<WorldStanding> {
  const rows = unwrap(await supabase.rpc('my_world_standing', { which: worldId })) as WorldStanding[]
  return rows?.[0] ?? { opinion: null, favourited: false, visited: false }
}

/** Liking a World, not liking it, or taking either back with `null`. */
export async function setWorldOpinion(worldId: string, think: boolean | null) {
  unwrap(await supabase.rpc('set_world_opinion', { which: worldId, think }))
}

/** Whether this person has asked to be told when a World changes. */
export async function doIWatchWorld(worldId: string): Promise<boolean> {
  return Boolean(unwrap(await supabase.rpc('do_i_watch_world', { which: worldId })))
}

/** Asking to be told, or asking to stop being told. */
export async function watchWorld(worldId: string, userId: string, on: boolean) {
  const result = on
    ? await supabase.from('world_watchers').insert({ world_id: worldId, user_id: userId })
    : await supabase.from('world_watchers').delete()
        .eq('world_id', worldId).eq('user_id', userId)
  if (result.error) throw new Error(result.error.message)
}

/**
 * The owner saying their World changed, which tells everybody watching.
 *
 * Deliberately a thing somebody does rather than something every save sets
 * off: a platform that says eleven times a day that a wall moved is one
 * whose notifications get switched off.
 */
export async function announceWorldUpdate(worldId: string, note: string) {
  return unwrap(await supabase.rpc('announce_world_update', {
    which: worldId, note: note.trim() || null,
  })) as number
}

/** Keeping a World, or letting it go. */
export async function favouriteWorld(worldId: string, userId: string, on: boolean) {
  const result = on
    ? await supabase.from('world_favourites').insert({ world_id: worldId, user_id: userId })
    : await supabase.from('world_favourites').delete()
        .eq('world_id', worldId).eq('user_id', userId)
  if (result.error) throw new Error(result.error.message)
}

/** Where a World's own files answer from. Public: they are what it shows. */
/**
 * What a file actually is, when the browser will not say.
 *
 * A `File` carries the type the operating system gave it, and sometimes that
 * is an empty string: a file dragged from an archive, one whose extension the
 * machine does not recognise, a few older Windows setups. Supabase then sends
 * `application/octet-stream`, which no bucket of ours allows, and the error
 * that comes back names the type the bucket refused - so somebody uploading a
 * perfectly ordinary PNG is told that PNG is not supported.
 *
 * That message cost a round of confusion already. The extension is a worse
 * source of truth than the file's own bytes, but it is a far better one than
 * a blank, and the bucket still refuses anything it does not allow.
 */
const TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
  json: 'application/json', kbfl: 'application/json',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', obj: 'model/obj',
  txt: 'text/plain',
}

/**
 * What to tell storage a file is.
 *
 * Our own mapping wins over the browser's, which is the opposite of what
 * this did. `file.type` is whatever the operating system's media-type table
 * says, and for the formats Kobblon invented or cares about that table is
 * either empty or wrong: `.kbfl` is nothing anywhere, and some systems map
 * `.obj` to `application/x-tgif`, which the bucket refuses. Trusting it
 * meant the same upload working on one laptop and failing on another.
 *
 * Every entry in `TYPES` is a deliberate statement about an extension we
 * accept, and the bucket's allowlist is written to match it. The browser is
 * the fallback, for everything we have not got an opinion about.
 */
export function typeOf(file: File, fallback = 'application/octet-stream') {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return TYPES[extension] ?? (file.type || fallback)
}

export function worldFileUrl(path: string) {
  const base = import.meta.env.VITE_SUPABASE_URL ?? ''
  return `${base}/storage/v1/object/public/worlds/${path}`
}

/**
 * A file into a World's own folder.
 *
 * The bucket's policies already say only the owner of that World may write
 * there, so this is not where that is decided; it is only where the path is
 * built, in one place, so that every client agrees on the shape of it.
 */
export async function uploadWorldFile(worldId: string, file: File, as: string) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'bin'
  const path = `${worldId}/${as}-${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage
    .from('worlds')
    .upload(path, file, { contentType: typeOf(file), upsert: false, cacheControl: FOREVER })
  if (error) throw new Error(error.message)
  return path
}

/** Something a World shows of itself, added to the end of what it shows. */
export async function addWorldMedium(
  worldId: string, kind: 'image' | 'video', path: string, position: number,
  /**
   * A still drawn from the video, for every page that shows the World
   * rather than plays it (0370). Without one a card has to cope with a
   * film, which is where the black frames and the broken pictures came
   * from.
   */
  posterPath?: string | null,
) {
  const { error } = await supabase
    .from('world_media')
    .insert({ world_id: worldId, kind, path, position, poster_path: posterPath ?? null })
  if (error) throw new Error(error.message)
}

/**
 * The order a World shows its pictures in.
 *
 * Plain updates rather than a function: `world_media` has an update policy
 * that already asks whether the World is yours (0080), so the rule is
 * enforced in the one place it was written rather than copied into a
 * second one that can drift from it.
 */
export async function setWorldMediaOrder(ids: string[]) {
  for (const [at, id] of ids.entries()) {
    const { error } = await supabase.from('world_media').update({ position: at }).eq('id', id)
    if (error) throw new Error(error.message)
  }
}

/** And taken off again, file and row together. */
export async function removeWorldMedium(medium: WorldMedium) {
  const { error } = await supabase.from('world_media').delete().eq('id', medium.id)
  if (error) throw new Error(error.message)
  // A row with no file is a broken picture; a file with no row is litter.
  const files = [medium.path, ...(medium.poster_path ? [medium.poster_path] : [])]
  await supabase.storage.from('worlds').remove(files).catch(() => null)
}

// ------------------------------------------------------------------ staff

/*
 * The Kobblon account's panel.
 *
 * Every one of these is a thin call onto a function that refuses anybody who
 * is not an admin and writes down what was done. Nothing here is a check:
 * `is_admin` in the browser decides whether to draw a button, and the
 * database decides whether anything happens. If these two ever disagree the
 * database wins, which is the only arrangement worth having.
 */

export type StaffPerson = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  content_id: number
  pixels: number
  is_verified: boolean
  is_moderator: boolean
  is_suspended: boolean
  is_admin: boolean
  /** Wears the k without holding any keys. Power implies it either way. */
  has_staff_badge: boolean
  is_guest: boolean
  created_at: string
  /** Closed for good: a termination still standing on their record. */
  is_banned: boolean
  /** When a suspension runs out. Null on a ban, which never does. */
  suspended_until: string | null
  /** What is already on the record, so this decision knows the last one. */
  past_sanctions: number
  is_superadmin: boolean
  /** Tests Kobblon before everybody else. No power: it buys a rank in
   *  the Kobblon community and nothing else. */
  is_tester: boolean
  /** False when the account was made without one, or is a guest. */
  has_email: boolean
  /** Staff made this guest real and the site is waiting for a password. */
  must_set_password: boolean
  /** On its way out, and the day the data actually goes. */
  closed_at: string | null
  erase_after: string | null
}

/** What the People panel can be asked for, beyond a name. */
export type PeopleFilter =
  | 'staff' | 'admin' | 'moderator' | 'verified'
  | 'guest' | 'real' | 'suspended' | 'banned' | 'closing'
  | 'no_email' | 'klub' | 'tester'

export type PeopleOrder = 'rank' | 'new' | 'old' | 'rich' | 'poor' | 'name'

export type PeopleQuery = {
  search?: string
  kind?: PeopleFilter | null
  minPixels?: number | null
  maxPixels?: number | null
  joinedSince?: string | null
  joinedBefore?: string | null
  order?: PeopleOrder
  limit?: number
}

/**
 * A sanction handed out without a report behind it.
 *
 * The same thing `takeReport` writes - a violation on the record, the mail,
 * the appeal - for staff acting on somebody they already know about. There
 * is no `termination` here and there is not going to be: closing an account
 * is `banAccount`, which the moderation worker is refused by name.
 */
export type SanctionAction = 'warning' | 'chat_suspension' | 'suspension'

export async function sanctionAccount(input: {
  target: string
  action: SanctionAction
  why: string
  rule?: string
  days?: number | null
}): Promise<{ action: string; violation: number; until: string | null }> {
  return unwrap(await supabase.rpc('sanction_account', {
    target: input.target,
    action: input.action,
    why: input.why,
    which_rule: input.rule ?? 'other',
    days: input.days ?? null,
  })) as { action: string; violation: number; until: string | null }
}

/** Closing an account. A person's decision: the worker is refused this. */
export async function banAccount(target: string, why: string, rule = 'other') {
  unwrap(await supabase.rpc('ban_account', { target, said: why, which_rule: rule }))
}

/** Undoing one. Voids the terminations rather than deleting the record. */
export async function liftAccountBan(target: string, why: string): Promise<number> {
  return unwrap(await supabase.rpc('lift_account_ban', { target, said: why })) as number
}

export type FlaggedTerm = {
  id: number
  pattern: string
  decision: 'ok' | 'review' | 'block'
  reason: string | null
  scope: string
  created_at: string
}

export type AdminLogEntry = {
  id: number
  admin_id: string | null
  action: string
  subject_id: string | null
  subject_label: string | null
  detail: Record<string, unknown>
  created_at: string
}

/**
 * The People panel's question, whole.
 *
 * Every filter is optional and the database treats nothing as "do not
 * care", so asking for a name and nothing else is what it always was. The
 * filtering is there rather than here for the usual reason: rows a browser
 * never asked for are rows it cannot be trusted to hide.
 */
export async function findPeopleAsStaff(query: string | PeopleQuery = {}): Promise<StaffPerson[]> {
  const asked: PeopleQuery = typeof query === 'string' ? { search: query } : query
  return unwrap(await supabase.rpc('admin_find_people', {
    search: asked.search ?? null,
    only_kind: asked.kind ?? null,
    min_pixels: asked.minPixels ?? null,
    max_pixels: asked.maxPixels ?? null,
    joined_since: asked.joinedSince ?? null,
    joined_before: asked.joinedBefore ?? null,
    order_by: asked.order ?? 'rank',
    how_many: asked.limit ?? 50,
  })) as StaffPerson[]
}

/**
 * A guest made into a real account, by a superadmin.
 *
 * Nothing they made is touched and nothing is signed out: the same row,
 * the same id, the same session in whatever tab they left open. What
 * changes is that the account is no longer throwaway and the site has a
 * password to ask them for when they come back.
 */
/**
 * Signing up without an email.
 *
 * Supabase wants an address for every account it holds, so one made
 * without one gets a stand-in at a domain that receives nothing - and that
 * has to happen behind the service role, in the `register` function, or
 * every account made this way sends a confirmation email into the void.
 * What comes back is a session, the same as signing in.
 */
export async function registerWithoutEmail(details: {
  username: string
  password: string
  displayName: string
  birthDate: string
  gender: string
}): Promise<{ access_token: string; refresh_token: string }> {
  const { data, error } = await supabase.functions.invoke('register', {
    body: {
      action: 'signup',
      username: details.username,
      password: details.password,
      display_name: details.displayName,
      birth_date: details.birthDate,
      gender: details.gender,
    },
  })

  if (error) {
    const response = (error as { context?: Response }).context
    const detail = await response?.json?.().catch(() => null)
    throw new Error(detail?.error ?? 'That did not go through. Try again.')
  }

  return data as { access_token: string; refresh_token: string }
}

/**
 * The password somebody is asked for after staff made their guest account
 * real. Only the account the site is actually waiting on; the function
 * checks that itself, against the caller's own token.
 */
export async function setMyFirstPassword(password: string) {
  const { error } = await supabase.functions.invoke('register', {
    body: { action: 'set-password', password },
  })
  if (error) {
    const response = (error as { context?: Response }).context
    const detail = await response?.json?.().catch(() => null)
    throw new Error(detail?.error ?? 'That did not go through. Try again.')
  }
}

/**
 * The email and password a guest picks when they decide to stay.
 *
 * Behind the service role rather than `supabase.auth.updateUser`, because a
 * guest who has opened an app already carries a stand-in address: setting a
 * real one over it is an email *change*, and a change is confirmed from the
 * old address, which is a mailbox nobody can read. Linking worked only
 * while a guest had no address at all.
 *
 * Returns false when the function is not deployed, so the caller can fall
 * back to the old path - which is still correct for a guest who never
 * opened an app, and is the only thing keeping this working until
 * `register` is deployed.
 */
export async function linkGuestEmail(email: string, password: string): Promise<boolean> {
  const { error } = await supabase.functions.invoke('register', {
    body: { action: 'link-email', email, password },
  })
  if (!error) return true

  const response = (error as { context?: Response }).context
  if (response?.status === 404) return false

  const detail = await response?.json?.().catch(() => null)
  if (detail?.error) throw new Error(detail.error)
  return false
}

export async function makeAccountReal(target: string) {
  unwrap(await supabase.rpc('admin_make_real', { target }))
}

/**
 * Taking a suspension off, which is a moderator's.
 *
 * Its own call rather than `setStanding({ suspended: false })`, because
 * that one goes through `admin_set_standing` - a superadmin's since 0298 -
 * and the button is drawn for moderators. `lift_suspension` is the other
 * half of `suspend_account` and carries the same ceiling: staff are a
 * superadmin's to lift.
 */
export async function liftSuspension(target: string, why?: string) {
  unwrap(await supabase.rpc('lift_suspension', { target, why: why ?? null }))
}

/** Any flag left undefined is left alone, rather than sent back as it was.
 *  A superadmin's since 0298; `liftSuspension` is a moderator's. */
export async function setStanding(target: string, change: {
  verified?: boolean
  moderator?: boolean
  suspended?: boolean
  /** The Kobblon k on its own. A mark, not a permission. */
  staffBadge?: boolean
  why?: string
}) {
  unwrap(await supabase.rpc('admin_set_standing', {
    target,
    verified: change.verified ?? null,
    moderator: change.moderator ?? null,
    suspended: change.suspended ?? null,
    why: change.why ?? null,
    staff_badge: change.staffBadge ?? null,
  }))
}

/** Negative takes. Returns the balance afterwards, which may not be what
 *  was asked for: taking more than somebody has takes what they have. */
export async function moveBrixAsStaff(target: string, amount: number, why?: string) {
  return unwrap(await supabase.rpc('admin_move_brix', {
    target, amount, why: why ?? null,
  })) as number
}

/** Somebody else's bar, for a staff panel. Moderator and up. */
export async function behaviourOf(target: string): Promise<{
  score: number
  band: Behaviour['band']
  cleared_at: string | null
  timeout_minutes: number
} | null> {
  const rows = unwrap(await supabase.rpc('behaviour_of', { target })) as
    { score: number; band: Behaviour['band']; cleared_at: string | null; timeout_minutes: number }[] | null
  return rows?.[0] ?? null
}

export async function moderationHistoryOf(target: string): Promise<StaffModerationRow[]> {
  return (unwrap(await supabase.rpc('moderation_history_of', { target })) as
    StaffModerationRow[]) ?? []
}

/**
 * Put somebody back to a hundred. A superadmin's, and the server is where
 * that is decided: `clear_behaviour` calls `require_superadmin` whatever a
 * panel chose to draw. Returns the score afterwards, which is a hundred.
 */
export async function clearBehaviour(target: string, note?: string) {
  return unwrap(await supabase.rpc('clear_behaviour', {
    target, note: note?.trim() || null,
  })) as number
}

export async function notifyAsStaff(target: string, message: string) {
  unwrap(await supabase.rpc('admin_notify', { target, message }))
}

/** Returns how many it reached. Guests and suspended accounts are skipped. */
export async function notifyEveryone(message: string) {
  return unwrap(await supabase.rpc('admin_notify_everyone', { message })) as number
}

export async function deleteAccountAsStaff(target: string, why: string) {
  unwrap(await supabase.rpc('admin_delete_account', { target, why }))
}

export async function listFlaggedTerms(): Promise<FlaggedTerm[]> {
  return unwrap(await supabase.rpc('admin_terms')) as FlaggedTerm[]
}

export async function saveFlaggedTerm(term: {
  id?: number | null
  pattern: string
  decision: FlaggedTerm['decision']
  reason?: string | null
  scope?: string
}) {
  return unwrap(await supabase.rpc('admin_save_term', {
    term_id: term.id ?? null,
    pattern: term.pattern,
    decision: term.decision,
    reason: term.reason ?? null,
    scope: term.scope ?? 'all',
  })) as number
}

export async function deleteFlaggedTerm(termId: number) {
  unwrap(await supabase.rpc('admin_delete_term', { term_id: termId }))
}

/** Whether a pattern catches a piece of text, before it is saved. */
export async function tryFlaggedTerm(pattern: string, sample: string) {
  return unwrap(await supabase.rpc('admin_try_term', { pattern, sample })) as boolean
}

export async function listAdminLog(limit = 60): Promise<AdminLogEntry[]> {
  return unwrap(
    await supabase
      .from('admin_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit),
  ) as AdminLogEntry[]
}

export type RecordEntry = {
  id: number
  action: string
  by_id: string | null
  by_username: string | null
  subject_id: string | null
  subject_label: string | null
  detail: Record<string, unknown>
  created_at: string
}

/**
 * The record, filtered where it is kept.
 *
 * Filtering in the browser would only hide rows out of the sixty it was
 * handed, which answers no question anybody actually has. `staff_record`
 * refuses anybody who is not an admin and joins the name of whoever did
 * it, which the table itself cannot give.
 */
export async function staffRecord(filter: {
  what?: string | null
  term?: string | null
  sinceHours?: number | null
  limit?: number
} = {}): Promise<RecordEntry[]> {
  return unwrap(await supabase.rpc('staff_record', {
    what: filter.what || null,
    term: filter.term || null,
    since_hours: filter.sinceHours ?? null,
    how_many: filter.limit ?? 60,
  })) as RecordEntry[]
}

/** Which kinds of thing are in the record, commonest first. */
export async function staffRecordKinds(): Promise<{ action: string; how_many: number }[]> {
  return unwrap(await supabase.rpc('staff_record_kinds')) as
    { action: string; how_many: number }[]
}

// --------------------------------------------- changing a mesh afterwards

/** What changing a mesh's picture or its model costs, in Brix. */
export const MESH_EDIT_PRICE = 10

/**
 * Dressing a mesh in a Decal, or taking one off.
 *
 * Returns what it cost, which is nothing when the Decal is being removed or
 * when it was already wearing that one. The server decides both the price
 * and whether the Decal may be worn at all; this only asks.
 */
export async function redressMesh(assetId: string, decalId: string | null) {
  return unwrap(await supabase.rpc('redress_mesh', {
    target: assetId, decal: decalId,
  })) as number
}

/**
 * Replacing the model itself.
 *
 * The file goes to storage first and the path is handed over, which is the
 * shape every other upload has. The server checks the path is in the
 * caller's own folder before believing it, and puts the asset back to
 * pending - a new model has not been screened, and leaving it approved would
 * make this the way around screening.
 */
/**
 * The Catalog things built on one mesh, and how each is placed.
 *
 * Replacing a mesh does not touch an item's `fit`, and it cannot:
 * `update_avatar_item` does `fit = coalesce(new_fit, fit)`, so a
 * placement outlives the model it was measured against. That is correct
 * on its own - nobody wants a re-upload to throw away a placement
 * somebody tuned - and it is a trap when the new model is a different
 * size from the old one.
 *
 * Staw hit it with the K6 hats: every one still carried the `s` that had
 * enlarged the old model to cover the head, so hats that already fitted
 * came out half again too big. Nothing failed. The item kept working and
 * simply looked wrong.
 *
 * So the editor asks this and says what is about to be left behind.
 * Reading the rows rather than warning in the abstract matters: "three
 * accessories use this model, two of them scaled up" is something a
 * creator can act on, and "remember to check the placement" is not.
 */
export async function itemsUsingMesh(assetId: string): Promise<AvatarItem[]> {
  const { data, error } = await supabase
    .from('avatar_items')
    .select('id, content_id, name, slot, kind, fit')
    .eq('mesh_id', assetId)
    .eq('is_removed', false)
  if (error) return []
  return (data as AvatarItem[]) ?? []
}

export async function replaceMeshFile(assetId: string, userId: string, file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'glb'
  const path = `${userId}/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from(assetBucket)
    .upload(path, file, { contentType: typeOf(file), upsert: false, cacheControl: FOREVER })
  if (error) throw new Error(error.message)

  try {
    return unwrap(await supabase.rpc('replace_mesh_file', {
      target: assetId, new_path: path, new_size: file.size,
    })) as number
  } catch (err) {
    // Never leave a file in storage that nothing points at.
    await supabase.storage.from(assetBucket).remove([path])
    throw err
  }
}

// ---------------------------------------------------------------- avatars

/**
 * The bucket pictures that are worn live in.
 *
 * Public, because a shirt is seen by everybody who sees the person wearing
 * it. Wearing is publishing, and the item's own page shows the same picture
 * at full size to anybody.
 */
export const catalogBucket = 'catalog'

/**
 * The address of a worn picture.
 *
 * Two buckets hold these: `catalog` for everything made since the Catalog
 * existed, and `faces` for the ones that were in Style and were carried
 * across without moving their files. The row says which, so nothing has to
 * guess from a path - and guessing by age is the rule that works until
 * somebody uploads a face.
 */
export function catalogUrl(
  path?: string | null, bucket: string = catalogBucket,
): string | null {
  if (!path) return null
  return supabase.storage.from(bucket || catalogBucket).getPublicUrl(path).data.publicUrl
}

/**
 * The picture to show for something you wear.
 *
 * The drawn card when there is one - the body wearing it for clothes, the
 * model for an accessory - and the thing's own picture otherwise, which is
 * right for a face and is what everything made before cards existed has.
 *
 * One function because three pages and a landing rail ask this, and the day
 * one of them forgets the fallback is the day somebody's shirt is a blank
 * square on one page and fine on the next.
 */
export function cardFor(item: {
  kind?: string | null
  preview_path?: string | null
  /** The card the Creator Hub already drew for this item's model. */
  mesh_preview_path?: string | null
  image_path?: string | null
  image_bucket?: string | null
}): string | null {
  /*
   * A shirt or trousers never falls back to its own picture, because its
   * own picture is the template sheet - the thing somebody paid for. Staw:
   * "i want the previews for both trousers & shirts to be on dummies even
   * in 2d instead of the template cuz then people can steal it and reupload
   * it". Showing it at card size next to a Buy button is handing it over.
   *
   * Null here means "there is no card yet", and `WornPicture` answers that
   * by drawing the mannequin in the browser rather than showing nothing.
   */
  if ((item.kind === 'shirt' || item.kind === 'trousers') && !item.preview_path) {
    return null
  }
  /*
   * A body part has no picture of its own at all - it is a shape the engine
   * builds - so without a saved card there is nothing to fall back to. Null
   * rather than the empty address the fallbacks below would hand back, so
   * `WornPicture` draws it instead of showing a torn mark.
   */
  if (item.kind === 'bodypart' && !item.preview_path) return null
  // Drawn for this item, then the model's own card, then the thing itself.
  //
  // The middle one is the answer to accessories showing nothing: a mesh in
  // the Marketplace already has a picture, drawn at upload from the file the
  // browser was holding, and an accessory *is* that mesh. Reaching for it
  // costs no drawing, no signing and no WebGL context, any of which failing
  // is what left a shirt icon on the shelf.
  if (item.preview_path) return catalogUrl(item.preview_path)
  if (item.mesh_preview_path) return previewUrl(item.mesh_preview_path)
  return catalogUrl(item.image_path, item.image_bucket ?? undefined)
}

/**
 * Draws the card for something somebody made, if it has none or has a stale
 * one, and keeps it.
 *
 * The same rule as `ensureAssetPreview` and for the same reason: a card is
 * drawn once and is then a file in a bucket for ever, so a fix to the
 * drawing reaches nothing already made unless something redraws it. Current
 * means drawn by today's drawing - `CARD_MARK` in the name says which
 * generation made it - not merely drawn.
 *
 * Best effort. A card that will not draw leaves the item showing its own
 * picture, which for a shirt is its template and is not nothing.
 */
export async function ensureAvatarCard(item: AvatarItem, me: string): Promise<string | null> {
  // A face is its own card; drawing a body to show one would hide it.
  if (item.kind === 'face') return null
  if (item.preview_path && cardIsCurrent(item.preview_path)) return null

  const [meshUrl, textureUrl] = await Promise.all([
    item.mesh_path ? assetUrl(item.mesh_path, 300).catch(() => null) : null,
    item.texture_path ? assetUrl(item.texture_path, 300).catch(() => null) : null,
  ])

  const had = item.preview_path ?? null
  const drawn = await drawAvatarCard(item.id, me, {
    kind: item.kind,
    slot: item.slot,
    imageUrl: item.image_path
      ? catalogUrl(item.image_path, item.image_bucket ?? undefined)
      : null,
    meshUrl,
    meshFormat: item.mesh_path ? formatOf(item.mesh_path) : null,
    textureUrl,
    shape: item.shape ?? null,
    fit: item.fit ?? null,
  })

  // Only once the new one is saved, so a failure leaves the card it had
  // rather than leaving it with none.
  if (drawn && had && had !== drawn) {
    await supabase.storage.from(catalogBucket).remove([had])
  }
  return drawn
}

/**
 * The face the mannequin wears, fetched once and remembered.
 *
 * FACE-1119, the free one everybody starts with - so the rig on a card, on
 * an item page and in the create dialog is the same person. A drawn stand-in
 * when it cannot be fetched, which is not a nicety: a bare page, the
 * Workspace and a card drawn before anybody signs in all need a face, and
 * one that fails to load leaves the blank head this exists to avoid.
 */
let askedForFace: Promise<string> | null = null

export function mannequinFace(): Promise<string> {
  if (!askedForFace) {
    askedForFace = avatarItemPage(FLOOR_FACE)
      .then((found) => {
        const picture = found?.image_path
          ? catalogUrl(found.image_path, found.image_bucket ?? undefined)
          : null
        return picture ?? plainFace()
      })
      .catch(() => plainFace())
  }
  return askedForFace
}

/** Forgets it, which only a test or a hot reload wants. */
export function forgetMannequinFace() {
  askedForFace = null
}

/**
 * Where an accessory sits, as its maker placed it.
 *
 * Applied on top of the automatic fit, so `null` is "wherever the measuring
 * put it" and is a real answer rather than a missing one.
 */
export async function setAvatarFit(id: string, fit: WornFit | null) {
  unwrap(await supabase.rpc('set_avatar_fit', { target: id, fit }))
}

/**
 * Draws the card again whatever is there now.
 *
 * `ensureAvatarCard` is the one that decides; this is the one somebody
 * presses when the picture is missing and they want to know why. It throws
 * rather than returning null quietly, because the whole point of pressing it
 * is to find out.
 */
export async function redrawAvatarCard(item: AvatarItem, me: string): Promise<string | null> {
  return ensureAvatarCard({ ...item, preview_path: null }, me)
}

/**
 * Screens an avatar item, which only a moderator or an admin may do.
 *
 * The page offers it on what it can see; the server decides. An item cannot
 * be screened by the person who made it, and that refusal is the database's,
 * not this function's.
 */
export async function reviewAvatarItem(
  id: string, decision: 'approved' | 'rejected', note?: string,
) {
  unwrap(await supabase.rpc('review_avatar_item', {
    target: id, decision, note: note ?? null,
  }))
}

/**
 * One Catalog item, by its number, for its own page.
 *
 * Comes back null for something that was never screened or does not exist -
 * which the page shows as "no such thing" rather than as an error, because
 * to somebody following an old link those are the same event.
 */
export async function avatarItemPage(wanted: number): Promise<AvatarItem | null> {
  const rows = unwrap(await supabase.rpc('avatar_item_page', { wanted })) as AvatarItem[]
  return rows?.[0] ?? null
}

/**
 * Takes something out of the Catalog and pays its buyers back.
 *
 * Returns how many Brix went out. Only a moderator or an admin; the server
 * decides that, and it refuses the maker even for their own thing - taking
 * something back off people is a moderator's act whoever made it.
 */
export async function removeAvatarItem(id: string, note?: string): Promise<number> {
  return unwrap(await supabase.rpc('remove_avatar_item', {
    target: id, note: note ?? null,
  })) as number
}

/**
 * Stars something, or takes the star off. Hands back the new count, which is
 * the server's rather than the page's guess at what its own press did.
 */
export async function favouriteAvatarItem(id: string, on: boolean): Promise<number> {
  return unwrap(await supabase.rpc('favourite_avatar_item', {
    target: id, on_off: on,
  })) as number
}

/** Everything somebody has starred, newest first. */
export async function myFavouriteAvatarItems(): Promise<AvatarItem[]> {
  return (unwrap(await supabase.rpc('my_favourite_avatar_items')) as AvatarItem[]) ?? []
}

/**
 * What somebody uploaded to the Marketplace and nobody has judged yet.
 *
 * Carries the maker with it, because screening is looking at the thing *and*
 * at who made it - a queue of titles and uuids asks somebody to decide
 * blind. Empty for anybody who may not screen, decided by the database.
 */
export type ScreeningAsset = {
  id: string
  kind: AssetKind
  name: string
  description: string | null
  file_path: string
  preview_path: string | null
  thumbnail_path: string | null
  byte_size: number
  created_at: string
  creator_id: string
  creator_username: string
  creator_display_name: string
  creator_is_suspended: boolean
}

/**
 * The same line with the bad words taken out.
 *
 * One call, one answer, and the same terms that judge a username. This is
 * the whole of what a chat window has to do to be moderated: hand it to
 * `ChatService` as its `screen`, and what leaves the machine is what came
 * back from here rather than what was typed.
 *
 * It refuses when it cannot tell. The filter being unreachable is not
 * permission - that would make a dropped connection the way round it - and
 * `ChatService` says as much to whoever typed it.
 *
 * `setSupabaseClient` means this works from the Launcher and the Workspace
 * too, against whatever session they hold.
 */
/** A chat suspension somebody is under, or has just come out of. */
export type ChatStanding = {
  id: string
  until: string
  minutes: number
  reason: string
  source: 'machine' | 'staff'
  seen: boolean
  over: boolean
  /** The line that was acted on, already censored, or null for an older row. */
  evidence: string | null
  rule: string | null
  rule_ord: number | null
  rule_title: string | null
  gravity: number | null
  /**
   * Which ways of talking are suspended. Read it rather than assuming
   * chat: a row saying `['chat','voice']` and a client that only greys out
   * the text box is a voice suspension that does not exist.
   */
  channels: string[]
}

/**
 * Whether this person may talk, asked of the server.
 *
 * Null is the ordinary answer. The row is the authority - a suspension
 * lives on the server with a time on it, so leaving and coming back,
 * signing in elsewhere, or clearing a browser changes nothing, which is
 * the whole point of it.
 */
export async function myChatStanding(): Promise<ChatStanding | null> {
  const { data, error } = await supabase.rpc('my_chat_standing')
  if (error) return null
  const row = (Array.isArray(data) ? data[0] : data) as ChatStanding | undefined
  return row ?? null
}

/** Say the card has been read, so it is not shown again. */
export async function chatCardSeen(which: string, ended = false) {
  await supabase.rpc('chat_card_seen', { which, ended })
}

export async function screenSay(
  text: string,
): Promise<{ allowed: boolean; clean: string; reason?: string }> {
  const { data, error } = await supabase.rpc('screen_say', { words: text })
  if (error) throw new Error(error.message)
  const said = (Array.isArray(data) ? data[0] : data) as
    { allowed: boolean; clean: string | null; reason: string | null } | null
  /*
   * No answer is not permission, and it is not a licence to send the raw
   * line either: the caller sends `clean`, so `clean` has to be something
   * safe when there is nothing to go on.
   */
  if (!said) return { allowed: false, clean: '', reason: 'That could not be checked.' }
  return {
    allowed: said.allowed,
    clean: said.clean ?? '',
    reason: said.reason ?? undefined,
  }
}

export async function screeningQueue(howMany = 50): Promise<ScreeningAsset[]> {
  return (unwrap(await supabase.rpc('screening_queue', { how_many: howMany })) as ScreeningAsset[]) ?? []
}

/**
 * Approves or rejects one, which only a moderator or an admin may do.
 *
 * A note on a rejection is the whole of what the maker is told, so the page
 * asks for one. The server does not require it - a thing can be obvious -
 * but a rejection with nothing said is somebody's work disappearing.
 */
export async function reviewAsset(
  id: string, decision: 'approved' | 'rejected', note?: string,
) {
  unwrap(await supabase.rpc('review_asset', {
    target: id, decision, note: note ?? null,
  }))
}

/** What is waiting to be screened. Empty for anybody who may not screen. */
export async function avatarReviewQueue(howMany = 50): Promise<AvatarItem[]> {
  return (unwrap(await supabase.rpc('avatar_review_queue', { how_many: howMany })) as AvatarItem[]) ?? []
}

/**
 * The sale that is on, if one is.
 *
 * Null when nothing is on, which is the ordinary case. The page uses it to
 * *show* a price; `sale_price` in the database is what somebody is actually
 * charged, and those two agreeing is the whole job - see `priceNow` below.
 */
export type CatalogSale = { percent_off: number; ends_at: string; note: string | null }

export async function saleNow(): Promise<CatalogSale | null> {
  const rows = unwrap(await supabase.rpc('sale_now')) as CatalogSale[]
  return rows?.[0] ?? null
}

/**
 * What something costs today, for showing.
 *
 * **This is a copy of `sale_price` in the database and has to stay one.** A
 * limited is never discounted - somebody paid what a limited cost because it
 * was closing, and a discount a week later is that promise broken - a free
 * thing stays free, and the rest rounds up, so a sale never makes something
 * cost nothing.
 *
 * The server charges its own version. If these two ever disagree the server
 * wins and the page is simply lying, which is why the rule is four lines and
 * not four conditions scattered through a page.
 */
export function priceNow(
  item: { price: number; sells_until?: string | null },
  sale: CatalogSale | null,
): number {
  if (!sale || item.price <= 0) return item.price
  if (item.sells_until) return item.price
  return Math.max(1, Math.ceil((item.price * (100 - sale.percent_off)) / 100))
}

/** Puts the whole Catalog on sale. Kobblon only; the database decides. */
export async function startCatalogSale(
  percent: number, until: string, why?: string,
): Promise<string> {
  return unwrap(await supabase.rpc('start_catalog_sale', {
    percent, until, why: why ?? null,
  })) as string
}

/** Ends whatever sale is on, now. */
export async function endCatalogSale() {
  unwrap(await supabase.rpc('end_catalog_sale'))
}

/**
 * Puts a new picture on a face. Kobblon only, faces only.
 *
 * Everything else keeps the edit card's promise - what it is and the picture
 * on it stay as they are - because somebody who bought it bought that. A
 * face is the house's own furniture and is allowed to be redrawn.
 */
export async function replaceAvatarPicture(id: string, picture: string) {
  unwrap(await supabase.rpc('replace_avatar_picture', { target: id, picture }))
}

// --------------------------------------------------------- the machine

/**
 * What the moderation machine is allowed to do.
 *
 * Off is the shipped state, and the limits Staw set live in the database:
 * it may approve, reject, warn and suspend, and there is no door at all for
 * deleting an account.
 */
export type AiSettings = {
  is_on: boolean
  mode: 'always' | 'slow' | 'busy'
  after_minutes: number
  when_over: number
  may_warn: boolean
  may_suspend: boolean
  model: string
  vision_model: string
  /**
   * How many noticed let-offs in a day before the next one is a warning.
   * A let-off is counted only when the patterns masked the line or Kobby
   * named a real rule, so ordinary chatter never reaches it.
   */
  let_off_limit: number
  updated_at: string
}

export type AiReview = {
  id: number
  subject: string
  subject_id: string
  decision: string
  reason: string | null
  model: string | null
  created_at: string
}

export async function aiSettings(): Promise<AiSettings | null> {
  const { data } = await supabase.from('ai_settings').select('*').maybeSingle()
  return (data as AiSettings | null) ?? null
}

/**
 * Which models the Groq key can actually use, today.
 *
 * Asked of Groq through the worker rather than written down here, because
 * a name written down is a name that is right until Groq retires it - and
 * the only symptom of that is the machine quietly deciding nothing.
 */
/**
 * Why a call to an edge function did not arrive.
 *
 * supabase-js says "Failed to send a request to the Edge Function" for
 * every network-level failure, and that one sentence covers a function
 * that is not deployed, a gateway refusing the preflight, a function that
 * threw before it could put CORS headers on anything, and a browser
 * extension eating the request. They need four different fixes and the
 * message tells you nothing.
 *
 * So when it happens, ask the function the simplest question there is -
 * `?ping`, which answers before the method check and before the sign-in
 * check - and say which of the four it was. The ping is a plain GET with
 * no headers, so it needs no preflight: if the ping lands and the real
 * call does not, the fault is the preflight and nothing else.
 */
async function whyNoFunction(name: string, said: string): Promise<string> {
  const base = import.meta.env.VITE_SUPABASE_URL ?? ''
  if (!base) return `${said} The site has no Supabase address configured.`

  let ping: Response
  try {
    ping = await fetch(`${base}/functions/v1/${name}?ping`)
  } catch {
    return `${said} The function could not be reached at all - either it is not deployed, or something in this browser is blocking requests to Supabase (an extension, or an ad blocker).`
  }

  if (ping.status === 404) return `${said} There is no function called "${name}" deployed on this project.`
  if (ping.status === 401 || ping.status === 403) {
    return `${said} The gateway is refusing the request before the function runs, which is the "Verify JWT" setting on ${name}: a browser cannot send a token on a preflight. Turn it off for this function; it checks who is asking by itself.`
  }
  if (!ping.ok) return `${said} The function answered ${ping.status} to a plain ping, so it is failing before it runs.`

  const alive = await ping.json().catch(() => null) as
    { hasGroqKey?: boolean; hasServiceKey?: boolean } | null
  if (alive && alive.hasGroqKey === false) {
    return `${said} The function is alive but has no GROQ_API_KEY set.`
  }
  return `${said} The function is alive and answers a plain ping, so what is being refused is the preflight on the real call - check "Verify JWT" on ${name}.`
}

/**
 * Why the machine has done nothing.
 *
 * Four questions in the order they stop being answerable, each with the
 * sentence that step actually produced. "It does not work" has had three
 * different causes on this project - a function that was never deployed,
 * a gateway refusing before the function ran, and a key that did not
 * match - and from the console all three looked the same.
 *
 * Nothing here is privileged: the ping says whether the function exists
 * and whether its secrets are set, as booleans. No key is read, and none
 * could be: they are on the server.
 */
export type MachineStep = {
  step: string
  ok: boolean | null
  said: string
}

export async function checkTheMachine(): Promise<MachineStep[]> {
  const out: MachineStep[] = []
  const base = import.meta.env.VITE_SUPABASE_URL ?? ''

  if (!base) {
    out.push({ step: 'The site knows where Supabase is', ok: false, said: 'VITE_SUPABASE_URL is not set in this build.' })
    return out
  }

  let ping: Response | null = null
  try {
    ping = await fetch(`${base}/functions/v1/moderate?ping`)
  } catch {
    ping = null
  }

  if (!ping) {
    out.push({
      step: 'The worker is deployed',
      ok: false,
      said: 'It could not be reached at all. Either it was never deployed, or something in this browser is blocking Supabase.',
    })
    return out
  }

  if (ping.status === 404) {
    out.push({
      step: 'The worker is deployed',
      ok: false,
      said: 'There is no function called "moderate" on this project. Deploy it: supabase functions deploy moderate.',
    })
    return out
  }

  if (ping.status === 401 || ping.status === 403) {
    out.push({
      step: 'The worker is deployed',
      ok: false,
      said: `The gateway answered ${ping.status} before the function ran. That is "Verify JWT" on the function: turn it off in Edge Functions, moderate, Details. It checks who is asking by itself.`,
    })
    return out
  }

  const alive = await ping.json().catch(() => null) as
    { hasGroqKey?: boolean; hasServiceKey?: boolean } | null

  out.push({ step: 'The worker is deployed', ok: ping.ok, said: ping.ok ? 'It answers.' : `It answered ${ping.status} to a plain ping.` })
  if (!ping.ok) return out

  out.push({
    step: 'Its secrets are set',
    ok: Boolean(alive?.hasGroqKey && alive?.hasServiceKey),
    said: !alive?.hasGroqKey
      ? 'No GROQ_API_KEY on the function, so nothing can be asked of Groq.'
      : !alive?.hasServiceKey
        ? 'No SUPABASE_SERVICE_ROLE_KEY on the function.'
        : 'Both are there.',
  })

  try {
    const models = await groqModels()
    out.push({
      step: 'Your sign-in gets through, and Groq answers',
      ok: true,
      said: `${models.length} models this key can use.`,
    })
  } catch (error) {
    out.push({
      step: 'Your sign-in gets through, and Groq answers',
      ok: false,
      said: error instanceof Error ? error.message : 'It did not answer.',
    })
    return out
  }

  try {
    const waiting = await aiWorkWaiting()
    out.push({
      step: 'It is switched on, with something to read',
      ok: Boolean(waiting?.is_on) && (waiting?.total ?? 0) > 0,
      said: !waiting?.is_on
        ? 'Switched off. Nothing runs until it is on.'
        : waiting.total === 0
          ? 'On, and nothing is waiting - so a run would do nothing, correctly.'
          : `On, with ${waiting.total} waiting.`,
    })
  } catch (error) {
    out.push({
      step: 'It is switched on, with something to read',
      ok: false,
      said: error instanceof Error ? error.message : 'The queue could not be read.',
    })
  }

  try {
    const door = await pokeState()
    out.push({
      step: 'It is woken the moment work lands',
      ok: Boolean(door.wired && door.net_ready),
      said: !door.net_ready
        ? 'pg_net is not on for this project, so the database cannot call out. Database, Extensions, pg_net.'
        : !door.wired
          ? 'No address or key stored, so new work waits for the clock instead. The statement that sets it is in migration 0224.'
          : door.last_at
            ? `Wired. It last knocked ${timeAgo(door.last_at)}.`
            : 'Wired, and it has not had to knock yet.',
    })
  } catch (error) {
    out.push({
      step: 'It is woken the moment work lands',
      ok: false,
      said: error instanceof Error ? error.message : 'That could not be read.',
    })
  }

  return out
}

/**
 * Whether the database can wake the worker by itself, and when it last did.
 *
 * Never the address and never the key: `poke_state` does not return them,
 * on purpose.
 */
export async function pokeState(): Promise<{
  wired: boolean
  net_ready: boolean
  last_at: string | null
}> {
  const rows = unwrap(await supabase.rpc('poke_state')) as {
    wired: boolean; net_ready: boolean; last_at: string | null
  }[] | null
  return rows?.[0] ?? { wired: false, net_ready: false, last_at: null }
}

/**
 * Everything the machine panel shows, in one call.
 *
 * `pokeState` answered whether the door is wired and nothing else, which is
 * a third of the question somebody standing in front of this actually has:
 * is it running, is anything scheduled to run it, and when did it last do
 * something. No address and no key come back - that has not changed and
 * must not.
 */
export type MachinePulse = {
  is_on: boolean
  mode: 'always' | 'slow' | 'busy' | null
  /** The database knows the worker's address and key. */
  wired: boolean
  /** `pg_net` is installed, so a knock can physically go out. */
  net_ready: boolean
  /** The every-minute sweep is scheduled and switched on. */
  beating: boolean
  /** Its cron line, for showing how often. */
  every: string | null
  last_poke_at: string | null
  last_decision_at: string | null
  decided_today: number
  waiting: number
  oldest_minutes: number | null
}

/**
 * Schedule the every-minute sweep, now.
 *
 * False means there is no `pg_cron` on the project to schedule with, which
 * is a thing to show rather than throw about; it raises only when the
 * account is not staff. See migration 0339 for why this is a call and not
 * something that happened once when a file was applied.
 */
export async function startTheHeartbeat(): Promise<boolean> {
  return Boolean(unwrap(await supabase.rpc('start_the_heartbeat')))
}

export async function machinePulse(): Promise<MachinePulse | null> {
  const rows = unwrap(await supabase.rpc('machine_pulse')) as MachinePulse[] | null
  return rows?.[0] ?? null
}

/** The numbers the console opens on. Counts only, in one round trip. */
export type StaffOverview = {
  reports_open: number
  appeals_open: number
  tickets_open: number
  tickets_urgent: number
  screening: number
  people_total: number
  people_online: number
  joined_today: number
  sanctions_week: number
  machine_on: boolean
  machine_waiting: number
}

export async function staffOverview(): Promise<StaffOverview | null> {
  const rows = unwrap(await supabase.rpc('staff_overview')) as StaffOverview[] | null
  return rows?.[0] ?? null
}

/**
 * Asking Kobby to draft a change to the word filter.
 *
 * It drafts and nothing else: what comes back is a proposal the console
 * shows, and saving each line goes through `saveFlaggedTerm` under the
 * account that ticked it - so a change to what the house catches is in the
 * staff record as somebody's, not the machine's.
 */
export type KobbyDraft = {
  words: {
    pattern: string
    decision: FlaggedTerm['decision']
    reason: string
    scope: string
  }[]
  note: string
  /** Only when the instruction actually asked for the machine to change. */
  settings: Partial<{ warn: boolean; suspend: boolean; how: 'always' | 'slow' | 'busy' }> | null
}

export async function askKobbyForWords(instruct: string): Promise<KobbyDraft> {
  const { data, error } = await supabase.functions.invoke('moderate', { body: { instruct } })
  if (error) {
    const context = (error as { context?: Response }).context
    if (!context) throw new Error(await whyNoFunction('moderate', error.message))
    const said = await context.json?.().catch(() => null)
    throw new Error(said?.error ?? error.message)
  }
  const out = data as KobbyDraft
  /*
   * "allow" is not a decision, and a draft carrying one could only fail.
   *
   * The column is a `screen_decision` - ('ok', 'review', 'block') - and a
   * model told to let something through answers with the English word, so
   * applying the draft raised `invalid input value for enum
   * screen_decision: "allow"` once per ticked word. The function has been
   * taught the right word too, but a draft is read here as well, and a
   * deployed function is a thing with its own clock; anything that is not
   * one of the three reads as `block`, which is the safe way to be wrong.
   */
  const decisionOf = (said: unknown): FlaggedTerm['decision'] => {
    const word = String(said ?? '').trim().toLowerCase()
    if (word === 'allow' || word === 'ok' || word === 'exempt') return 'ok'
    if (word === 'review' || word === 'flag') return 'review'
    return 'block'
  }
  return {
    words: (out.words ?? []).map((one) => ({ ...one, decision: decisionOf(one.decision) })),
    note: out.note ?? '',
    settings: out.settings ?? null,
  }
}

/**
 * Asking Kobby what the rules say, from the Policies page.
 *
 * Staw wanted a bar on that page that answers out of the policies
 * themselves rather than out of a model's memory of other platforms. The
 * grounding is all on the server - the documents are baked next to the
 * function - so nothing here sends policy text, and nothing here could.
 *
 * It works signed out, which is the whole point of putting it on a page
 * people read before they have an account.
 */
export type KobbyAnswer = {
  answer: string
  /*
   * `at` is where the document is read. It was `/policies/${slug}` worked
   * out on the page, which stopped being true the moment Kobby could also
   * answer out of the help articles - those live at `/support/h/`, and a
   * link built from the slug alone would have sent every one of them to a
   * policy that does not exist. A bundle from before the function started
   * sending it has none, so the page still falls back to the old guess.
   */
  sources: { slug: string; title: string; at?: string }[]
  /** False when the documents do not cover it, so the page can say so. */
  covered: boolean
}

/** The same sentence the function says, for when it is not even reached. */
const KOBBY_SORRY =
  'Kobby could not put an answer together just then. Give it a moment and ask again - '
  + 'the policies themselves are all on this page, and support gets you a person.'

export async function askKobbyAboutTheRules(question: string): Promise<KobbyAnswer> {
  const { data, error } = await supabase.functions.invoke('moderate', {
    body: { question: question.slice(0, 300) },
  })
  if (error) {
    /*
     * Only the function's own sentence reaches the page.
     *
     * Everything on that branch is written to be read by somebody who
     * came to look up a rule - the ceiling, the empty question, and the
     * one apology that stands for every failure out at the model. What
     * is deliberately not shown is the diagnostic text the rest of this
     * file hands the console: "the function is not deployed", a stack,
     * a provider's name. A stranger reading the policies cannot act on
     * any of it, and some of it describes our plumbing to them.
     */
    const context = (error as { context?: Response }).context
    const said = context ? await context.json?.().catch(() => null) : null
    throw new Error(typeof said?.error === 'string' ? said.error : KOBBY_SORRY)
  }
  const out = data as KobbyAnswer
  return { answer: out.answer ?? '', sources: out.sources ?? [], covered: out.covered !== false }
}

export async function groqModels(): Promise<string[]> {
  const { data, error } = await supabase.functions.invoke('moderate', { body: { list: true } })
  if (error) {
    const context = (error as { context?: Response }).context
    if (!context) throw new Error(await whyNoFunction('moderate', error.message))
    const said = await context.json?.().catch(() => null)
    throw new Error(said?.error ?? error.message)
  }
  return (data as { models?: string[] }).models ?? []
}

export async function setAiSettings(input: Partial<{
  turn_on: boolean
  how: 'always' | 'slow' | 'busy'
  minutes: number
  over: number
  warn: boolean
  suspend: boolean
  which_model: string
  which_vision_model: string
  let_offs: number
}>) {
  unwrap(await supabase.rpc('set_ai_settings', {
    turn_on: input.turn_on ?? null,
    how: input.how ?? null,
    minutes: input.minutes ?? null,
    over: input.over ?? null,
    warn: input.warn ?? null,
    suspend: input.suspend ?? null,
    which_model: input.which_model ?? null,
    which_vision_model: input.which_vision_model ?? null,
    let_offs: input.let_offs ?? null,
  }))
}

export async function aiRecent(howMany = 50): Promise<AiReview[]> {
  return (unwrap(await supabase.rpc('ai_recent', { how_many: howMany })) as AiReview[]) ?? []
}

/** How much is waiting for the machine right now. */
export async function aiWork(howMany = 20): Promise<{
  subject: string
  /**
   * What sort of thing it is inside its subject. For a chat line this is
   * `chat_to_read.kind`, which is `'voice'` when a transcript put it there
   * rather than somebody typing it - and the console says so, because a
   * moderator reading a slur in a quote should know whether a person typed
   * it or a model heard it.
   */
  kind: string | null
  name: string
  waiting_minutes: number
}[]> {
  return (unwrap(await supabase.rpc('ai_work', { how_many: howMany })) as {
    subject: string; kind: string | null; name: string; waiting_minutes: number
  }[]) ?? []
}

/**
 * Sets it going once, now.
 *
 * The worker is an edge function because it holds two keys no browser may
 * have: the service role, and the Groq one. This hands it the signed-in
 * session and the function checks for itself that the asker is Kobblon.
 */
export async function runModeration(): Promise<
  { looked: number; decided: number; unsure: number; trouble?: string[] }
> {
  const { data, error } = await supabase.functions.invoke('moderate', { body: {} })
  if (error) {
    /*
     * The function says *why* in its body - "no GROQ_API_KEY is set" is the
     * one somebody will actually hit - and supabase-js hides that behind a
     * flat "non-2xx". Reading it back is the difference between a console
     * that says what to do and one that says it did not work.
     */
    const context = (error as { context?: Response }).context
    if (!context) throw new Error(await whyNoFunction('moderate', error.message))
    const said = await context.json?.().catch(() => null)
    throw new Error(said?.error ?? error.message)
  }
  return data as { looked: number; decided: number; unsure: number; trouble?: string[] }
}

// ------------------------------------------------------------ the console

/**
 * Somebody's comings and goings, and roughly where from.
 *
 * Staff only, decided in the database. The zone is **what the browser says**
 * - a setting on somebody's own machine - so a console shows it as a hint
 * and never as proof.
 */
export type AccountSession = {
  id: string
  started_at: string
  last_seen_at: string
  ended_at: string | null
  zone: string | null
  country: string | null
  agent: string | null
}

export async function sessionsOf(target: string, howMany = 30): Promise<AccountSession[]> {
  return (unwrap(await supabase.rpc('sessions_of', {
    target, how_many: howMany,
  })) as AccountSession[]) ?? []
}

/** Where people are, counted by zone rather than listed by person. */
export async function wherePeopleAre(sinceDays = 30): Promise<
  { zone: string; country: string | null; how_many: number }[]
> {
  return (unwrap(await supabase.rpc('where_people_are', {
    since_days: sinceDays,
  })) as { zone: string; country: string | null; how_many: number }[]) ?? []
}

/** Saying somebody is here, and keeping it warm. Quiet about failing. */
export async function touchSession(zone: string | null, agent: string | null) {
  await supabase.rpc('touch_session', { zone_name: zone, agent_text: agent })
}

export async function setSessionCountry(country: string) {
  await supabase.rpc('set_session_country', { where_from: country })
}

export async function endSession() {
  await supabase.rpc('end_session')
}

export type ReportRow = {
  id: number
  target_type: string
  target_id: string
  reason: string
  details: string | null
  status: string
  created_at: string
  reporter_id: string
  reporter_username: string | null
  about_name: string | null
  about_username: string | null
  about_id: string | null
  /* Added in 0176. The console built before it does not read these. */
  outcome?: string | null
  handled_at?: string | null
  subject_label?: string | null
  subject_link?: string | null
  subject_gone?: boolean
  others_open?: number
}

export async function reportQueue(which = 'open', howMany = 100): Promise<ReportRow[]> {
  return (unwrap(await supabase.rpc('report_queue', {
    which, how_many: howMany,
  })) as ReportRow[]) ?? []
}

export async function settleReport(id: number, how: 'actioned' | 'dismissed' | 'open') {
  unwrap(await supabase.rpc('settle_report', { target: id, how }))
}

/**
 * What a staff account is allowed to be shown.
 *
 * Read from the database rather than from a column on a profile, because
 * since 0172 three ranks imply each other and the precedence is decided in
 * one place. Nothing here is a permission: every power is checked again
 * server-side, and this only decides what is worth rendering.
 */
export type StaffRank = 'superadmin' | 'admin' | 'moderator' | 'none'

export async function myStaffRank(): Promise<StaffRank> {
  return (unwrap(await supabase.rpc('my_staff_rank')) as StaffRank) ?? 'none'
}

/** One report, with enough about the person to decide without a second page. */
export type ReportTicket = {
  id: number
  target_type: string
  target_id: string
  reason: string
  details: string | null
  status: string
  outcome: string | null
  handled_note: string | null
  created_at: string
  handled_at: string | null
  handled_by_username: string | null
  reporter_id: string
  reporter_username: string | null
  about_id: string | null
  about_username: string | null
  about_suspended: boolean
  about_suspended_until: string | null
  about_muted_until: string | null
  subject_label: string | null
  subject_link: string | null
  subject_gone: boolean
  past_warnings: number
  past_heavy: number
  past_mutes: number
  other_open: number
}

export async function reportTicket(id: number): Promise<ReportTicket | null> {
  const rows = unwrap(await supabase.rpc('report_ticket', { ticket: id })) as ReportTicket[]
  return rows?.[0] ?? null
}

/**
 * What a report takes: nothing, the content down, a warning, chat suspended,
 * the account suspended, or the account deleted.
 *
 * `termination` is a superadmin's and the machine is refused it by name, both
 * in the database. This passing it does not make it allowed.
 */
export type ReportAction =
  | 'nothing' | 'content_removed' | 'warning'
  | 'chat_suspension'
  /** Chat and voice together: voice is never taken on its own. */
  | 'voice_suspension'
  | 'suspension' | 'termination'

export type TakenReport = {
  action: ReportAction
  report: number
  violation?: number | null
  until?: string | null
  about?: string | null
}

export async function takeReport(input: {
  id: number
  action: ReportAction
  why: string
  rule?: string
  days?: number | null
  note?: string | null
}): Promise<TakenReport> {
  return unwrap(await supabase.rpc('take_report', {
    ticket: input.id,
    action: input.action,
    why: input.why,
    rule: input.rule ?? 'other',
    days: input.days ?? null,
    note: input.note ?? null,
  })) as TakenReport
}

/**
 * Whether the machine has anything to do.
 *
 * One count, so a schedule can ask every minute without reading a queue it
 * throws away. `is_on` and `total` are separate answers on purpose: a quiet
 * platform and a disabled machine look identical if you only ask one.
 */
export type WorkWaiting = {
  is_on: boolean
  mode: string | null
  items: number
  assets: number
  reports: number
  tickets: number
  appeals: number
  /** Chat, Space chat and Community posts waiting to be read. */
  lines: number
  /** Handles, display names and bios waiting to be read. */
  names: number
  total: number
  oldest_minutes: number | null
}

/**
 * The marks beside a name, resolved by the database rather than by a window.
 *
 * `ChatMark` in `@/engine` is the same two words in the same order, and the
 * order is decided server-side so two windows cannot draw them in two.
 *
 * Whoever hands a chat line over fills `marks` from this. A window reading a
 * profile per speaker and deciding for itself is how the tick ends up
 * disagreeing with the database the week a flag changes meaning - which is
 * exactly what happened to `is_admin`.
 */
export async function nameMarks(who: string): Promise<string[]> {
  return (unwrap(await supabase.rpc('name_marks', { who })) as string[]) ?? []
}

/**
 * The same for everybody in a room, in one go.
 *
 * Only the people who wear something come back: a speaker missing from the
 * map wears nothing, which is the common case and not worth a row.
 */
export async function nameMarksFor(who: string[]): Promise<Map<string, string[]>> {
  if (!who.length) return new Map()
  const rows = unwrap(await supabase.rpc('name_marks_for', { who })) as
    { id: string; marks: string[] }[]
  return new Map((rows ?? []).map((row) => [row.id, row.marks ?? []]))
}

/**
 * The same again, for the lists that carry a username and no id.
 *
 * Most of the Catalog is one of those: `browse_market` and its four
 * neighbours select `creator_username` and never `creator_id`, so the only
 * way to ask about those names without rewriting five large functions is
 * to ask by the name itself. It is the same `name_marks` underneath.
 */
export async function nameMarksByName(names: string[]): Promise<Map<string, string[]>> {
  if (!names.length) return new Map()
  const rows = unwrap(await supabase.rpc('name_marks_by_name', { names })) as
    { username: string; marks: string[] }[]
  return new Map((rows ?? []).map((row) => [row.username, row.marks ?? []]))
}

export async function aiWorkWaiting(): Promise<WorkWaiting | null> {
  const rows = unwrap(await supabase.rpc('ai_work_waiting')) as WorkWaiting[]
  return rows?.[0] ?? null
}

/**
 * The notice across the top of the site.
 *
 * Text and an address, never markup: a notice is written by the house today
 * and a line of text that is rendered as HTML is a line of text that can do
 * anything tomorrow.
 */
// ------------------------------------------------- the band across Home

/**
 * The event the homepage draws, and the panel that writes one.
 *
 * `event_showing()` is the only read a visitor makes, and it answers with
 * the ones that are switched on and have not ended, newest first, six
 * at most. Staw: "make that we can set multiple". The
 * drafts are a superadmin's and come back through `events_all()`, which
 * refuses anybody else - the table itself has no grants at all, so there
 * is no second door into the ones nobody has put up yet.
 */
export async function eventShowing(): Promise<PlatformEvent | null> {
  return (await eventsShowing())[0] ?? null
}

/** All of them that are up, for a band that turns. */
export async function eventsShowing(): Promise<PlatformEvent[]> {
  return (unwrap(await supabase.rpc('platform_event_showing')) as PlatformEvent[]) ?? []
}

export type StaffEvent = PlatformEvent & {
  showing: boolean
  written_by: string | null
  created_at: string
}

/** Everything written, drafts included. A superadmin's. */
export async function platformEvents(): Promise<StaffEvent[]> {
  return (unwrap(await supabase.rpc('platform_events_all')) as StaffEvent[]) ?? []
}

/** Write a new one, or change one by id. Returns the id either way. */
export async function savePlatformEvent(input: {
  id?: string | null
  tag: string
  name: string
  blurb: string
  link: string
  action: string
  theme: EventTheme
  prizes: EventPrize[]
  until?: string | null
  showing?: boolean
  /** The full address of a picture in the `events` bucket, or null for the
   * theme's own art. */
  artUrl?: string | null
  backUrl?: string | null
  /** `#rrggbb`, or null for the theme's own colour. */
  backColour?: string | null
  note?: string
  /** Which of the six buttons, or `custom` with a colour of its own. */
  actionLook?: EventButton
  /** `#rrggbb`, only read on `custom`. */
  actionColour?: string | null
}): Promise<string> {
  return unwrap(await supabase.rpc('save_platform_event', {
    which: input.id ?? null,
    tag: input.tag,
    name: input.name,
    blurb: input.blurb,
    link: input.link,
    action: input.action,
    theme: input.theme,
    prizes: input.prizes,
    until: input.until ?? null,
    showing: input.showing ?? false,
    action_look: input.actionLook ?? 'blue',
    action_colour: input.actionColour ?? null,
    art_url: input.artUrl ?? null,
    back_url: input.backUrl ?? null,
    back_colour: input.backColour ?? null,
    note: input.note ?? '',
  })) as string
}

/** The switch, on its own. Putting one up takes whatever was up down. */
export async function showPlatformEvent(which: string, shown: boolean) {
  unwrap(await supabase.rpc('show_platform_event', { which, shown }))
}

export async function deletePlatformEvent(which: string) {
  unwrap(await supabase.rpc('delete_platform_event', { which }))
}

/**
 * The art and the backgrounds for the band on Home.
 *
 * Its own bucket, written by superadmins and nobody else, because what is
 * in it is drawn across the top of the site to everybody who arrives. The
 * full address and not the path, like an avatar: the band is a picture tag
 * and nothing else, and a component that has to know which bucket a row
 * means is a component the Workspace has to be told about.
 */
export const eventBucket = 'events'

export async function uploadEventImage(file: File, as: 'art' | 'back'): Promise<string> {
  const small = await shrink(file, BUDGET.page)
  const dot = small.name.lastIndexOf('.')
  const ending = dot > -1 ? small.name.slice(dot + 1).toLowerCase() : 'png'
  const path = `${as}/${crypto.randomUUID()}.${ending}`
  const put = await supabase.storage.from(eventBucket)
    .upload(path, small, {
      contentType: small.type || 'image/png', upsert: false, cacheControl: FOREVER,
    })
  if (put.error) throw new Error(put.error.message)
  return supabase.storage.from(eventBucket).getPublicUrl(path).data.publicUrl
}

export type SiteNotice = {
  id: string
  body: string
  link: string | null
  link_words: string | null
  tone: NoticeColour
  ends_at: string | null
}

/**
 * The five a notice can be. Whoever writes it picks one, so these are
 * colours and not moods: `warn` was the site deciding what amber meant.
 */
export type NoticeColour = 'green' | 'blue' | 'red' | 'orange' | 'white'

/**
 * The house account, so a word from Kobblon wears Kobblon's face.
 *
 * Asked once and kept: every notification in a list would otherwise ask
 * again, and the answer is the same for everybody.
 */
let houseKnown: Promise<{
  id: string; username: string; display_name: string
  avatar_url: string | null; avatar_changed_at: string | null
} | null> | null = null

export function houseAccount() {
  if (!houseKnown) {
    houseKnown = (async () => {
      try {
        const answer = await supabase.rpc('house_account')
        const rows = answer.data as {
          id: string; username: string; display_name: string
          avatar_url: string | null; avatar_changed_at: string | null
        }[] | null
        return rows?.[0] ?? null
      } catch {
        // A notification with no picture is a notification; a panel that
        // throws because of one is not.
        return null
      }
    })()
  }
  return houseKnown
}

/** Whatever is up, newest first. Two at the most; the database says so. */
export async function noticesNow(): Promise<SiteNotice[]> {
  return (unwrap(await supabase.rpc('notice_now')) as SiteNotice[]) ?? []
}

export async function putUpNotice(input: {
  words: string
  link?: string | null
  linkWords?: string | null
  tone?: NoticeColour
  until?: string | null
}): Promise<string> {
  return unwrap(await supabase.rpc('put_up_notice', {
    words: input.words,
    where_to: input.link ?? null,
    link_label: input.linkWords ?? null,
    mood: input.tone ?? 'blue',
    until: input.until ?? null,
  })) as string
}

/** One of them by id, or every one that is up when nothing is named. */
export async function takeDownNotice(which?: string) {
  unwrap(await supabase.rpc('take_down_notice', { which: which ?? null }))
}

// ---------------------------------------------------------------- reselling

/**
 * What a limited is going for: the cheapest standing offer, the average of
 * the last ten sales, how many have changed hands, how many are offered.
 *
 * The average is of sales rather than listings - listings are what people
 * hope for, sales are what people paid.
 */
export type ResalePrices = {
  cheapest: number | null
  average: number | null
  sold: number
  offers: number
}

export type ResaleOffer = {
  id: string
  price: number
  listed_at: string
  seller_id: string
  seller_username: string
  seller_display_name: string
  mine: boolean
}

export async function resalePrices(item: string): Promise<ResalePrices> {
  const rows = unwrap(await supabase.rpc('resale_prices', { target: item })) as ResalePrices[]
  return rows?.[0] ?? { cheapest: null, average: null, sold: 0, offers: 0 }
}

export async function resaleOffers(item: string, howMany = 20): Promise<ResaleOffer[]> {
  return (unwrap(await supabase.rpc('resale_offers', {
    target: item, how_many: howMany,
  })) as ResaleOffer[]) ?? []
}

/**
 * One point per listing, in the order they were made.
 *
 * Each carries what the cheapest and the dearest standing prices were
 * once that listing existed - a running minimum and maximum, so a point
 * says what was true then rather than what is true now.
 *
 * Where the line starts is the page's business, not this one's: it is
 * the price Kobblon set, which lives on the item rather than in a table
 * of resales.
 */
export type ResalePoint = {
  at: string
  price: number
  cheapest: number
  dearest: number
}

export async function resaleHistory(item: string, howMany = 60): Promise<ResalePoint[]> {
  return (unwrap(await supabase.rpc('resale_history', {
    target: item, how_many: howMany,
  })) as ResalePoint[]) ?? []
}

/** Offering one of yours. It stays yours until somebody buys it. */
export async function listResale(item: string, asking: number): Promise<string> {
  return unwrap(await supabase.rpc('list_resale', { target: item, asking })) as string
}

export async function cancelResale(offer: string) {
  unwrap(await supabase.rpc('cancel_resale', { offer }))
}

/** Buying one from somebody. The copy moves; Kobblon takes its usual cut. */
export async function buyResale(offer: string) {
  unwrap(await supabase.rpc('buy_resale', { offer }))
}

// ----------------------------------------------------------------- outfits

/** A saved look: what somebody had on, kept under a name. */
export type Outfit = {
  id: string
  content_id: number
  name: string
  folder_id: string | null
  folder_name: string | null
  body: Record<string, string> | null
  is_public: boolean
  price: number
  maker_share: number
  created_at: string
  pieces: { slot: string; kind: string; name: string; content_id: number }[]
  /*
   * Where it came from, when it was bought rather than put together. Null
   * on your own: that is the whole difference between the two shelves.
   */
  bought_from: string | null
  bought_at: string | null
  maker_username: string | null
  maker_display_name: string | null
}

export type OutfitFolder = { id: string; name: string; created_at: string; how_many: number }

export async function myOutfits(): Promise<Outfit[]> {
  return (unwrap(await supabase.rpc('my_outfits')) as Outfit[]) ?? []
}

export async function myOutfitFolders(): Promise<OutfitFolder[]> {
  return (unwrap(await supabase.rpc('my_outfit_folders')) as OutfitFolder[]) ?? []
}

/**
 * Keeps what somebody is wearing, under a name.
 *
 * The server reads what they have on rather than taking a list from here -
 * an outfit assembled by a page is an outfit that can disagree with the
 * body it was saved from.
 */
export async function saveOutfit(
  name: string, folder?: string | null, over?: string | null,
): Promise<string> {
  return unwrap(await supabase.rpc('save_outfit', {
    outfit_name: name, into_folder: folder ?? null, over_outfit: over ?? null,
  })) as string
}

/** Puts one on. Returns how many pieces went on. */
export async function wearOutfit(id: string): Promise<number> {
  const on = unwrap(await supabase.rpc('wear_outfit', { target: id })) as number
  await lookJustChanged()
  return on
}

/** Buys every piece of one that the buyer does not already own. */
export async function buyOutfit(id: string): Promise<number> {
  return unwrap(await supabase.rpc('buy_outfit', { target: id })) as number
}

/** Outfits anybody can buy. */
export async function outfitShelf(term?: string, howMany = 40) {
  return (unwrap(await supabase.rpc('outfit_shelf', {
    term: term || null, how_many: howMany,
  })) as (Outfit & {
    owner_username: string
    owner_display_name: string
    owner_is_verified: boolean
    owner_is_staff: boolean
    costs: number
    owned_already: number
  })[]) ?? []
}

/**
 * A folder, renaming one, putting an outfit up for sale, and throwing one
 * away - all of them the owner writing their own rows, which their policy
 * already allows.
 *
 * Written here rather than in the page so the table names live in one file:
 * a page that knows a column name is a page that has to be found again when
 * the column moves.
 */
export async function makeOutfitFolder(name: string): Promise<string> {
  const me = await myId()
  if (!me) throw new Error('Sign in first.')
  const row = unwrap(await supabase.from('outfit_folders')
    .insert({ owner_id: me, name }).select('id').single()) as { id: string }
  return row.id
}

export async function listOutfit(id: string, listed: boolean, price?: number) {
  unwrap(await supabase.from('outfits')
    .update({
      is_public: listed,
      ...(price === undefined ? {} : { price: Math.max(0, Math.round(price)) }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id).select('id').single())
}

/** Throwing one away. The things in it stay yours; only the look goes. */
export async function removeOutfit(id: string) {
  unwrap(await supabase.from('outfits')
    .update({ is_removed: true, is_public: false, updated_at: new Date().toISOString() })
    .eq('id', id).select('id').single())
}

/**
 * One outfit, on its own page: what it is, who made it, and every piece.
 *
 * Taken by the number in the address rather than by uuid, which is what the
 * rest of the Catalog's pages do. Null when there is no such outfit, or it
 * has been taken down, or it is somebody's private one.
 */
export async function outfitPage(tag: number): Promise<OutfitPage | null> {
  const rows = unwrap(await supabase.rpc('outfit_page', { tag })) as OutfitPage[] | null
  return rows?.[0] ?? null
}

export type OutfitPage = {
  id: string
  content_id: number
  name: string
  price: number
  /** What it costs this person: the pieces they do not already own. */
  costs: number
  owned_already: number
  how_many: number
  maker_share: number
  created_at: string
  owner_id: string
  owner_username: string
  owner_display_name: string
  owner_avatar_url: string | null
  owner_is_verified: boolean
  owner_is_staff: boolean
  /** Yours, so the page offers Wear rather than Buy. */
  mine: boolean
  pieces: {
    item_id: string
    content_id: number
    kind: string
    slot: string
    name: string
    price: number
    image_path: string | null
    image_bucket: string | null
    preview_path: string | null
    owned: boolean
  }[]
}

/**
 * Whether somebody is in the Klub, at a tier or better.
 *
 * Asked of the server rather than read off a profile row, because the row
 * says what was bought and this says whether it is still running - and a
 * membership that has lapsed has to stop working the day it lapses, not
 * the next time somebody signs in.
 */
export async function inTheKlub(
  target?: string, atLeast: 'lite' | 'klub' | 'life' = 'lite',
): Promise<boolean> {
  /*
   * The argument is left out rather than sent as null when there is
   * nobody to name.
   *
   * `in_the_klub(target uuid default auth.uid())` reads as "whoever is
   * asking", and a default only fills in an argument that was omitted -
   * an explicit null was not omitted, it was passed, and it is null. So
   * `{ target: null }` asked whether nobody is in the Klub and every
   * Klub check this site made about the person making it answered no.
   * Staw found it as "Reacting is a Klub thing" said to a member.
   *
   * 0379 makes the function coalesce, so this is now belt as well as
   * braces - but the shape is the right one either way, and it is what
   * `personPlaces` has always done.
   */
  return unwrap(await supabase.rpc('in_the_klub', {
    ...(target ? { target } : {}), at_least: atLeast,
  })) as boolean
}

/* ------------------------------------------------------------ Klub Kobblon */

export type KlubPlan = {
  code: string
  months: number
  /** What it costs in Brix. The price the platform can actually take. */
  brix: number
  /** What the same plan would be in cents of euro, for the day cards work. */
  cents: number
  label: string
  flag: string | null
  sort: number
}

export type KlubOffer = {
  code: string
  months: number
  opens: string
  closes: string
  wants: 'fresh' | 'running'
  as_trial: boolean
  title: string
  says: string
}

export type MyKlub = {
  tier: 'none' | 'lite' | 'klub' | 'life'
  until: string | null
  is_trial: boolean
  since: string | null
  brix: number
  /** The offers this account could take right now, by code. */
  offers: string[]
}

/** What a length of Klub costs. Priced by the server, read by the page. */
export async function klubPlans(): Promise<KlubPlan[]> {
  return unwrap(await supabase
    .from('klub_plans')
    .select('code, months, brix, cents, label, flag, sort')
    .eq('is_offered', true)
    .order('sort')) as KlubPlan[]
}

/** The free windows, with their own dates and their own words. */
export async function klubOffers(): Promise<KlubOffer[]> {
  return unwrap(await supabase
    .from('klub_offers')
    .select('code, months, opens, closes, wants, as_trial, title, says')
    .order('opens')) as KlubOffer[]
}

/**
 * Where this account stands, and which offers are open to it.
 *
 * One call, and every answer worked out by the server: whether an offer is
 * open to *you* is not a thing a page can decide, and a page that decides
 * it is a page that shows a free year to somebody who cannot have one.
 */
export async function myKlub(): Promise<MyKlub | null> {
  const rows = unwrap(await supabase.rpc('my_klub')) as MyKlub[] | null
  return rows?.[0] ?? null
}

/**
 * Taking a free offer, which is what opening the page does.
 *
 * None of the refusals are faults - turning up twice is not an error - so
 * this answers with a word rather than throwing: `given`, `had`, `shut`,
 * `wrong` or `gone`.
 */
export async function claimKlubOffer(
  which: string,
): Promise<'given' | 'had' | 'shut' | 'wrong' | 'gone'> {
  return unwrap(await supabase.rpc('claim_klub_offer', { which })) as
    'given' | 'had' | 'shut' | 'wrong' | 'gone'
}

/** Paying for Klub in Brix. Returns the date it now runs to. */
export async function buyKlub(plan: string): Promise<string> {
  return unwrap(await supabase.rpc('buy_klub', { plan })) as string
}

/**
 * The eleven faces, in the order they are offered.
 *
 * `fire` is not a face and sits with them anyway, which is how everybody
 * else's set works too: it is the one thing in a row of expressions that is
 * about the post rather than about how reading it felt. It goes after the
 * happy ones and before the unhappy ones, which is where the eye expects
 * the loud one.
 */
/*
 * The order they are offered in, which is the order they are drawn in.
 *
 * Ten faces and then the flame. It sat seventh, in the middle of the row,
 * and it is the one thing in the set that is not a face - so the row read
 * as two halves with a gap in it rather than as a set. Staw: "just reorder
 * them so the fire isnt in the middle". The faces run from the mildest to
 * the worst-tempered and the flame, which is not an expression at all,
 * goes on the end.
 */
export const FACES = [
  'smile', 'laugh', 'happy-grin', 'winky-grin', 'heart-eyes',
  'sunglasses', 'shocked', 'sad', 'angry', 'skull', 'fire', 'heart',
] as const

export type Face = (typeof FACES)[number]

export type ReactionCount = { face: Face; how_many: number; mine: boolean }

/**
 * React, change your mind, or take it back.
 *
 * Passing the face you already have takes it off, which is what every
 * reaction control anybody has used does. Returns the face that is now on,
 * or null. Reacting to a World is a Klub thing and the server says so.
 */
export async function react(
  what: 'post' | 'world' | 'clip', which: string, face: Face | null,
): Promise<Face | null> {
  return unwrap(await supabase.rpc('react', { what, which, face })) as Face | null
}

/** What is on one thing: the faces used, how many times, and which is mine. */
export async function reactionsOn(
  what: 'post' | 'world' | 'clip', which: string,
): Promise<ReactionCount[]> {
  return (unwrap(await supabase.rpc('reactions_on', { what, which })) as ReactionCount[]) ?? []
}

/**
 * The same, for a page full of things at once.
 *
 * A wall of twenty posts asking one at a time is twenty round trips before
 * anybody can read the first one.
 */
export async function reactionsOnMany(
  what: 'post' | 'world' | 'clip', whichever: string[],
): Promise<Record<string, ReactionCount[]>> {
  if (!whichever.length) return {}
  const rows = (unwrap(await supabase.rpc('reactions_on_many', {
    what, whichever,
  })) as (ReactionCount & { target_id: string })[]) ?? []

  const by: Record<string, ReactionCount[]> = {}
  for (const row of rows) {
    (by[row.target_id] ??= []).push({ face: row.face, how_many: row.how_many, mine: row.mine })
  }
  return by
}

/**
 * A moderator taking an outfit down.
 *
 * Not the owner's `removeOutfit`, deliberately: an owner deleting their own
 * look and a moderator taking one down are two different events, and only
 * one of them has a reason, a log entry and a word to the person.
 */
export async function takeDownOutfit(id: string, note?: string): Promise<boolean> {
  return unwrap(await supabase.rpc('take_down_outfit', {
    target: id, note: note ?? null,
  })) as boolean
}

/** A new name on a saved look, and nothing else about it moves. */
export async function renameOutfit(id: string, name: string) {
  unwrap(await supabase.rpc('rename_outfit', { outfit: id, new_name: name }))
}

/**
 * This outfit, but what I have on now.
 *
 * Keeps the name, the folder, the price and the Catalog listing - the whole
 * point of pressing Update rather than saving a new one. Returns how many
 * pieces it ended up with. The server reads what is worn rather than taking
 * a list from here, so an outfit cannot be saved as something the body is
 * not actually wearing.
 */
export async function restyleOutfit(id: string): Promise<number> {
  return unwrap(await supabase.rpc('restyle_outfit', { outfit: id })) as number
}

/**
 * Changing something you made, for a fee.
 *
 * Staw: "we also should let people update the mesh & texture & name &
 * description & position & price of their accessories for 60 brix". Every
 * field is optional and left out means "leave it" - a dialog that sends
 * every field back sends the value it happened to be holding, which is the
 * one from before somebody else's change.
 *
 * Comes back `nothing` when nothing moved (and nothing is charged),
 * `changed`, or `pending` when a new mesh or picture sent it back to be
 * looked at again.
 */
export async function updateAvatarItem(item: string, change: {
  name?: string
  description?: string
  meshId?: string | null
  textureId?: string | null
  fit?: WornFit | null
  price?: number
}): Promise<'nothing' | 'changed' | 'pending'> {
  return unwrap(await supabase.rpc('update_avatar_item', {
    item,
    new_name: change.name ?? null,
    new_description: change.description ?? null,
    new_mesh: change.meshId ?? null,
    new_texture: change.textureId ?? null,
    new_fit: change.fit ?? null,
    new_price: change.price ?? null,
  })) as 'nothing' | 'changed' | 'pending'
}

/** What a change to a published item costs. Read, never assumed. */
export async function itemEditPrice(): Promise<number> {
  return (unwrap(await supabase.rpc('item_edit_price')) as number) ?? 60
}

/** What each kind of avatar item costs to make, and who may make one. */
export async function avatarRules(): Promise<AvatarRule[]> {
  return (unwrap(await supabase.rpc('avatar_rules')) as AvatarRule[]) ?? []
}

/**
 * Everything needed to draw one person: their colours and what they have on.
 *
 * Comes back as a row per worn thing. Somebody wearing nothing is a single
 * row with a null slot rather than no rows, so "has no avatar" and "does not
 * exist" stay different answers - a suspended person returns nothing at all.
 */
/**
 * What somebody is wearing, as rows.
 *
 * Called `avatarOf` until the Workspace read round 47, went looking for it
 * and found `avatarOf` in `@/lib/avatars` instead - which returns a profile
 * picture. Two exported functions with one name and two meanings, and the
 * round pointed at the wrong one. Renamed rather than explained.
 *
 * For drawing a figure, use `lookOf` below; this is the rows it is built
 * from.
 */
export async function wornBy(userId: string): Promise<AvatarPiece[]> {
  return (unwrap(await supabase.rpc('avatar_of', { target: userId })) as AvatarPiece[]) ?? []
}

/** What somebody has, to choose from when dressing. */
export async function myAvatarItems(): Promise<AvatarItem[]> {
  return (unwrap(await supabase.rpc('my_avatar_items')) as AvatarItem[]) ?? []
}

/** What somebody has made, for their own Create page. */
export async function myMadeAvatarItems(forCommunity?: string | null): Promise<AvatarItem[]> {
  // Null is you personally, and that means your own things only - a
  // Community's live on its own list, under its own Working as.
  const rows = unwrap(await supabase.rpc('my_made_avatar_items', {
    for_community: forCommunity ?? null,
  })) as AvatarItem[] | null
  return rows ?? []
}

/**
 * Hands a thing to wear over to a Community, or takes it back.
 *
 * For everything made for a Community before there was a column saying so:
 * it reads as its maker's own work, on their shop and with their name in the
 * byline, and nothing but its maker knows otherwise.
 */
export async function moveAvatarItemMaker(itemId: string, toCommunity: string | null) {
  unwrap(await supabase.rpc('move_avatar_item_maker', {
    item_id: itemId, to_community: toCommunity,
  }))
}

/** How the Catalog may be ordered. There is no "best rated": nothing rates these yet. */
export type ShelfOrder = 'newest' | 'oldest' | 'cheapest' | 'dearest' | 'taken'

/** The Catalog. `kind` of null is everything. */
/** The narrowing somebody asked for beyond a name and a kind. */
export type ShelfFilters = {
  /** In Brix. Null either side means no bound on that side. */
  least?: number | null
  most?: number | null
  onlyLimited?: boolean
  onlyFree?: boolean
}

/**
 * What to put in front of somebody, scored by the server.
 *
 * One reader for both places it is shown - the shelf under the avatar and
 * the Catalog's own row - because two ideas of what somebody wants is how a
 * shop recommends a hat on one page and the same person a skirt on the
 * next. The ranking is in `recommended_avatar_items`, where it can be read
 * and argued with.
 *
 * Comes back in `avatar_shelf`'s own columns, so every card that draws a
 * Catalog item draws these with no new code.
 */
export async function recommendedAvatarItems(howMany = 12): Promise<AvatarItem[]> {
  return (unwrap(await supabase.rpc('recommended_avatar_items', {
    how_many: howMany,
  })) as AvatarItem[]) ?? []
}

export async function avatarShelf(
  kind?: AvatarKind | null,
  term?: string,
  howMany = 60,
  madeBy?: string | null,
  order: ShelfOrder = 'newest',
  filters: ShelfFilters = {},
  /** How many to step over first, for a shelf that keeps loading. */
  skip = 0,
): Promise<AvatarItem[]> {
  return (unwrap(await supabase.rpc('avatar_shelf', {
    of_kind: kind ?? null,
    term: term ?? null,
    how_many: howMany,
    least_price: filters.least ?? null,
    most_price: filters.most ?? null,
    only_limited: filters.onlyLimited ?? false,
    only_free: filters.onlyFree ?? false,
    made_by: madeBy ?? null,
    sort_by: order,
    skip,
  })) as AvatarItem[]) ?? []
}

/**
 * Today's item, picked once a day and actually cheaper.
 *
 * Kobblon's own things only, and never a limited. A daily deal takes a
 * third off what a maker earns from every copy sold that day and nobody
 * asked them, so the house discounts the house's things. The cut is real:
 * `buy_avatar_item` charges `price_today`, so `now_price` here is the
 * number somebody is actually charged.
 *
 * Null when the house has nothing eligible, which is the Catalog's first
 * week and nothing to apologise for.
 */
export type DailyItem = AvatarItem & {
  cut_percent: number
  now_price: number
  ends_at: string
}

export async function itemOfTheDay(): Promise<DailyItem | null> {
  const rows = unwrap(await supabase.rpc('item_of_the_day')) as DailyItem[] | null
  return rows?.[0] ?? null
}

/**
 * A shop: what one person sells, or what a Community sells.
 *
 * Only what is on sale - approved, listed, still up. What somebody is still
 * making lives in the Create tab, which is where it can say what it is
 * waiting for; a shop that showed it would be showing strangers something
 * nobody can buy.
 */
export async function shopShelf(
  owner: { user: string } | { community: string },
  howMany = 60,
): Promise<AvatarItem[]> {
  return (unwrap(await supabase.rpc('shop_shelf', {
    owner_user: 'user' in owner ? owner.user : null,
    owner_community: 'community' in owner ? owner.community : null,
    how_many: howMany,
  })) as AvatarItem[]) ?? []
}

/** How many things are on that shelf, for a tab that counts before it opens. */
export async function shopSize(
  owner: { user: string } | { community: string },
): Promise<number> {
  return (unwrap(await supabase.rpc('shop_size', {
    owner_user: 'user' in owner ? owner.user : null,
    owner_community: 'community' in owner ? owner.community : null,
  })) as number) ?? 0
}

/**
 * Changing what you wrote about something you made, and what it costs.
 *
 * Not what it is: the kind, the slot and the picture are fixed once anybody
 * can buy it, or somebody could sell one thing and deliver another.
 */
export async function editAvatarItem(
  id: string, name: string, description: string, price: number,
) {
  unwrap(await supabase.rpc('edit_avatar_item', {
    target: id, new_name: name, about: description, cost: price,
  }))
}

/** Off the shelf, still on everybody wearing it. Reversible. */
export async function archiveAvatarItem(id: string, archived: boolean) {
  unwrap(await supabase.rpc('archive_avatar_item', { target: id, archived }))
}

/**
 * Gone. The server refuses while anybody else owns one, and says so - that
 * is a rule about other people's things, not a warning this page invents.
 */
export async function deleteAvatarItem(id: string) {
  unwrap(await supabase.rpc('delete_avatar_item', { target: id }))
}

export async function buyAvatarItem(id: string, expect?: number) {
  /* `expect` is the price the person was shown. An avatar item's price
     moves on its own through `price_today`, so the gap is wider here
     than on a Gamepass, not narrower. */
  unwrap(await supabase.rpc('buy_avatar_item', { target: id, expect: expect ?? null }))
}

/**
 * Buys a basket. Every item or none - the server does that, not this.
 *
 * Returns how many were bought. A refusal names the item that stopped it and
 * nothing has been charged, which is the only honest way to fail halfway
 * through a list somebody is paying for.
 */
export async function buyAvatarItems(ids: string[]): Promise<number> {
  return unwrap(await supabase.rpc('buy_avatar_items', { targets: ids })) as number
}

/**
 * When a handful of people last changed their avatar.
 *
 * For the faces drawn from a row that does not carry the date - a forum
 * byline, a chat message, a ticket. Without it a stored picture is taken on
 * trust and somebody can wear one face on the forum and another on their
 * profile, which is the thing Staw asked not to happen: "make sure its the
 * same image used everywhere you need your pfp".
 *
 * A plain select, because `profiles` is already readable by anybody who is
 * not looking at a banned account - this is the same column every list RPC
 * hands out. Capped so a page cannot ask for the whole table by looping.
 */
export async function avatarStamps(ids: string[]): Promise<
  { id: string; avatar_url: string | null; avatar_changed_at: string | null }[]
> {
  if (!ids.length) return []
  const { data, error } = await supabase
    .from('profiles')
    .select('id, avatar_url, avatar_changed_at')
    .in('id', ids.slice(0, 200))
  if (error) return []
  return (data ?? []) as { id: string; avatar_url: string | null; avatar_changed_at: string | null }[]
}

/**
 * What follows from the signed-in person changing how they look.
 *
 * It lives here rather than in the six pages that put something on, because
 * six places remembering to do this is five places that will forget - and
 * five of them already had. Wearing a hat from the Catalog, from a shelf,
 * from an outfit or from a World's own shop left every face of them in the
 * tab showing the avatar from before, and left the saved picture showing it
 * to everybody else until they next opened My Avatar.
 *
 * Two halves, and both are needed:
 *
 *   * `markLookChanged` is now, in this browser: every face of them on
 *     screen forgets what it drew and draws again from what the database
 *     says they are wearing.
 *   * `refreshPortrait` is for everybody else, and is what makes it stick.
 *     Held back a moment and only the last one runs, because dressing is a
 *     run of changes - putting on four things would otherwise be four
 *     renders and four files in the bucket for one face.
 */
let portraitSoon: ReturnType<typeof setTimeout> | undefined

async function lookJustChanged() {
  const me = await myId()
  if (!me) return
  markLookChanged(me)
  clearTimeout(portraitSoon)
  portraitSoon = setTimeout(() => { void refreshPortrait(me).catch(() => null) }, 1500)
}

export async function wearAvatarItem(id: string) {
  unwrap(await supabase.rpc('wear_avatar_item', { target: id }))
  await lookJustChanged()
}

export async function takeOffSlot(slot: AvatarSlot) {
  unwrap(await supabase.rpc('take_off_slot', { which: slot }))
  await lookJustChanged()
}

/**
 * Takes off one particular thing.
 *
 * The door to use now that a socket may hold several: with two hats on,
 * "take off the hat slot" names both of them, and a cross beside one row
 * means that row. `takeOffSlot` is still right for emptying a whole slot on
 * purpose, and keeps every rule - the guest lock, the face floor - because
 * it goes through this one per row.
 */
export async function takeOffItem(id: string) {
  unwrap(await supabase.rpc('take_off_item', { target: id }))
  await lookJustChanged()
}

/** Null puts every part back to the colour the engine starts with. */
export async function setBodyColours(colours: Record<string, string> | null) {
  unwrap(await supabase.rpc('set_body_colours', { colours }))
  await lookJustChanged()
}

/**
 * Lists it, or takes it down, and says what it costs while listing.
 *
 * The price belongs here rather than to making one: Staw's rule is that you
 * do not need a price to upload something, only to put it on sale. Leaving
 * `price` out keeps whatever it already had, which is what taking something
 * down and putting it back should do.
 */
export async function listAvatarItem(id: string, listed: boolean, price?: number) {
  unwrap(await supabase.rpc('list_avatar_item', {
    target: id, listed, cost: typeof price === 'number' ? price : null,
  }))
}

/**
 * Sets, or clears, the moment a limited stops selling.
 *
 * Kobblon's only - the server decides that, not this call. `until` is an ISO
 * moment in the future, or null to make it an ordinary item again.
 */
export async function setLimited(id: string, until: string | null) {
  unwrap(await supabase.rpc('set_limited', { target: id, until }))
}

/**
 * Makes an avatar item. The server charges for it and decides whether this
 * person may make one at all, so this passes the answer along rather than
 * checking anything first.
 */
/** Hangs a drawn card on something you made. */
export async function setAvatarPreview(id: string, path: string | null) {
  unwrap(await supabase.rpc('set_avatar_preview', { target: id, picture: path }))
}

/**
 * Draws the card for something just made, and keeps it.
 *
 * After the thing exists rather than before: the card is a picture of the
 * item, and an item that failed to be made should not leave a picture of
 * itself in a bucket. Best effort - a card that did not draw leaves the
 * item showing its own picture, which is right for a face and merely plain
 * for a shirt.
 */
export async function drawAvatarCard(
  id: string, userId: string,
  item: {
    kind: string; slot: string
    imageUrl?: string | null
    meshUrl?: string | null
    /** The real one, from the row's `file_path`: a signed address hides it. */
    meshFormat?: string | null
    textureUrl?: string | null
    /** Which shape in the engine, for a body part. */
    shape?: string | null
    /** How its maker placed it, which an accessory's card now needs. */
    fit?: WornFit | null
  },
): Promise<string | null> {
  /*
   * The mannequin's face goes in here rather than being fetched by the
   * drawing, which must not talk to the database - and it is awaited before
   * the draw rather than during it, so a card is never drawn headless
   * because a request was still in flight.
   */
  const drawn = await drawItemCard({
    ...item,
    faceUrl: await mannequinFace().catch(() => null),
  }).catch(() => null)
  if (!drawn) return null

  const path = `${userId}/card-${crypto.randomUUID()}.webp`
  const put = await supabase.storage.from(catalogBucket)
    .upload(path, drawn, {
      contentType: 'image/webp', upsert: false, cacheControl: FOREVER,
    })
  if (put.error) return null

  try {
    await setAvatarPreview(id, path)
  } catch {
    await supabase.storage.from(catalogBucket).remove([path])
    return null
  }
  return path
}

export async function createAvatarItem(input: {
  kind: AvatarKind
  slot: AvatarSlot
  name: string
  description?: string
  /** Left out until it is listed: making one needs no price. */
  price?: number | null
  imagePath?: string | null
  meshId?: string | null
  textureId?: string | null
  /** The Community it belongs to, if it is not yours. */
  communityId?: string | null
  /**
   * Which shape in the engine, for a body part. There is no file to send:
   * the engine builds the geometry, and the row names which one.
   */
  shape?: string | null
}): Promise<string> {
  return unwrap(await supabase.rpc('create_avatar_item', {
    item_kind: input.kind,
    item_slot: input.slot,
    item_name: input.name,
    about: input.description ?? '',
    cost: typeof input.price === 'number' ? input.price : null,
    picture: input.imagePath ?? null,
    model: input.meshId ?? null,
    texture: input.textureId ?? null,
    maker: input.communityId ?? null,
    form: input.shape ?? null,
  })) as string
}

/**
 * Puts a worn picture in the catalog bucket.
 *
 * Under the uploader's own folder, which is what the bucket's policy allows
 * and nothing else - the same arrangement as previews, so one person cannot
 * write over another's shirt by guessing a name.
 */
export async function uploadCatalogImage(userId: string, file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? 'png'
  const path = `${userId}/${crypto.randomUUID()}.${extension}`
  const put = await supabase.storage.from(catalogBucket)
    .upload(path, file, {
      contentType: typeOf(file, 'image/png'), upsert: false, cacheControl: FOREVER,
    })
  if (put.error) throw new Error(put.error.message)
  return path
}

/**
 * Takes somebody's profile picture from their avatar, and keeps it.
 *
 * Called after anything that changes how they look. Nothing waits on it and
 * nothing fails because of it: a portrait that did not draw leaves the one
 * they had, which is wrong for a moment rather than broken.
 *
 * WebP with alpha, like every other picture Kobblon draws, so a head sits on
 * whatever colour the page behind it is.
 */
/**
 * What somebody is wearing, as a look anything can draw.
 *
 * One assembly, and that is the point of it existing. The avatar page built
 * this for the stage and `refreshPortrait` built it again for the picture,
 * and the second copy quietly left out the mesh format and the placement -
 * so a profile picture was drawn with the accessory missing or sitting
 * somewhere else, which is Staw's "the picture is made from zero, not from
 * the avatar". Two assemblies of the same thing is two answers to one
 * question, and the one nobody is looking at is the wrong one.
 *
 * Signing is a request per model, so this is awaited once and handed round
 * rather than done again per renderer.
 */
export async function lookOf(userId: string): Promise<PortraitLook> {
  /*
   * The bundles come too, or every picture of this person is drawn on
   * the default body however their avatar page looks.
   *
   * Both at once rather than one after the other: a portrait is already
   * two round trips before anything is drawn, and these do not depend
   * on each other.
   */
  const [worn, bundles] = await Promise.all([
    wornBy(userId).catch(() => []),
    getBody(userId).catch(() => null),
  ])
  return { ...(await buildLook(worn)), bundles }
}

/**
 * What a saved outfit looks like, drawn the same way a person is.
 *
 * `outfit_look` answers in `avatar_of`'s own columns, so this is `lookOf`
 * with a different list of rows and not a second idea of what an avatar is.
 * Staw: "for outfits, i want to see each outfit in 3d" - and an outfit drawn
 * by its own code is an outfit that looks subtly unlike the body it goes on.
 */
export async function lookOfOutfit(outfitId: string): Promise<PortraitLook> {
  const rows = (unwrap(await supabase.rpc('outfit_look', { outfit: outfitId })) as AvatarPiece[]) ?? []
  return buildLook(rows)
}

/** The rows, resolved into addresses something can actually draw. */
async function buildLook(worn: AvatarPiece[]): Promise<PortraitLook> {
  const pieces = await Promise.all(
    worn.filter((piece) => piece.slot).map(async (piece) => ({
      slot: piece.slot!,
      /*
       * Where it hangs, answered here rather than by each renderer. The
       * wardrobe speaks in slots and the rig in sockets, and a client left
       * to map between them is a second opinion about what a hat does.
       * Null means a slot that hangs from nothing - clothing, which is
       * painted onto the body rather than attached to it.
       */
      point: socketFor(piece.slot!),
      itemId: piece.item_id,
      kind: piece.kind ?? '',
      name: piece.item_name,
      contentId: piece.content_id,
      cardUrl: cardFor(piece),
      price: piece.price ?? null,
      imageUrl: catalogUrl(piece.image_path, piece.image_bucket ?? undefined),
      meshUrl: piece.mesh_path ? await assetUrl(piece.mesh_path).catch(() => null) : null,
      meshFormat: piece.mesh_format ?? (piece.mesh_path ? formatOf(piece.mesh_path) : null),
      textureUrl: piece.texture_path ? await assetUrl(piece.texture_path).catch(() => null) : null,
      fit: piece.fit ?? null,
      /** Which shape in the engine, for a body part. */
      shape: piece.shape ?? null,
      /** When it stopped selling, so a profile can say it was a limited. */
      sellsUntil: piece.sells_until ?? null,
    })),
  )

  return { body: worn[0]?.body ?? null, pieces }
}

/**
 * Draws somebody's profile picture from the avatar they are actually
 * wearing, and keeps it.
 *
 * It takes a person rather than a look on purpose: a caller that assembles
 * its own is a caller that can assemble it differently, which is exactly
 * what went wrong. The only way to get a portrait is from the database.
 */
export async function refreshPortrait(userId: string): Promise<string | null> {
  /* A redraw asked for out loud cancels the one `lookJustChanged` queued:
     My Avatar does this itself after every change, and letting both run
     means two renders and two files in the bucket for one face. */
  clearTimeout(portraitSoon)

  /*
   * Anything the look asked for and the drawing did not get.
   *
   * `dressFrom` skips a piece whose file did not arrive, which is right on
   * a stage - one hat that would not load should not take the rest of
   * somebody down with it - and wrong here, because this one is kept. A
   * portrait saved while the hair was still failing to load is a hairless
   * face stored as current, and `portraitIsCurrent` then says it is them
   * until the next time they change something. That is what Staw was
   * looking at: hair on the avatar, no hair on the picture.
   *
   * So a draw that lost a piece to a file or an address is not saved at
   * all. The row keeps the picture it had, `avatar_changed_at` is still
   * newer than it, and every page that shows this person draws the face
   * itself until a later refresh gets the whole of it.
   */
  const lost: string[] = []
  const drawn = await drawPortrait(
    await lookOf(userId), undefined, 'head',
    (miss) => { if (miss.passing) lost.push(`${miss.piece.name ?? miss.piece.slot}: ${miss.why}`) },
  ).catch(() => null)
  if (!drawn) return null
  if (lost.length) {
    console.warn('The portrait was not saved; it was missing', lost.join(', '))
    return null
  }

  /*
   * A new name each time rather than writing over the old one. A picture
   * served from a public bucket is cached by every browser and every chat
   * that has ever shown it, and overwriting the file leaves all of them
   * showing the old face for as long as their cache holds.
   */
  const path = `${userId}/portrait-${Date.now()}.webp`
  const put = await supabase.storage.from('avatars')
    .upload(path, drawn, {
      contentType: 'image/webp', upsert: false, cacheControl: FOREVER,
    })
  if (put.error) return null

  const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
  const saved = await supabase.from('profiles')
    .update({ avatar_url: url }).eq('id', userId).select('id').single()
  if (saved.error) {
    await supabase.storage.from('avatars').remove([path])
    return null
  }

  /*
   * After the profile points at the new one, never before. Swept
   * first, a failure here would leave avatar_url aimed at a file
   * that no longer exists.
   */
  await sweepOlder(userId, path, /^portrait-\d+\.webp$/i)

  return url
}

/* ---------------------------------------------------------- appearances */

/**
 * The appearances this person may wear.
 *
 * `default` is in the answer for everybody and has no date on it. The rest
 * are what they claimed, with the day they claimed it, which is the thing
 * that makes a seasonal one worth having: it says they were here that year.
 */
export async function myAppearances() {
  const rows = unwrap(await supabase.rpc('my_appearances'))
  return (rows ?? []) as { appearance: string; claimed_at: string | null }[]
}

/**
 * What is being given away today, or nothing.
 *
 * Asked of the database rather than worked out from the clock on this
 * machine: a date here is a guess about a rule, and the rule lives where
 * the claim is checked. A browser set to December does not get christmas.
 */
export async function appearanceOnOffer() {
  const which = unwrap(await supabase.rpc('appearance_on_offer'))
  return (which ?? null) as string | null
}

/** Take the one on offer. It is applied straight away, which Staw asked for. */
export async function claimAppearance(which: string) {
  unwrap(await supabase.rpc('claim_appearance', { which }))
}

/** Wear one that has already been claimed. */
export async function wearAppearance(which: string) {
  unwrap(await supabase.rpc('set_appearance', { which }))
}

// ------------------------------------------------------------------ quests

/*
 * The quest tab.
 *
 * Everything here is one RPC each, because every one of these is a thing
 * the database has to decide rather than a row the browser may read: how
 * far somebody has got, whether today's claim is still there, whether a
 * reward has been taken. A page that worked any of that out from rows it
 * selected would be a page that could be told a different answer.
 */
/**
 * Your year on Kobblon, counted by the server in one call.
 *
 * Every number is one the platform already keeps. Where it keeps
 * nothing, there is no field here and no slide for it: `docs/vision.md`
 * says no fake numbers, and a year in review is exactly where a
 * platform is tempted to break that.
 *
 * Yours only. There is no target: somebody else's year is theirs to
 * share by sending the card.
 */
export type Brixback = {
  year: number
  joined_at: string
  days_on: number
  worlds_played: number
  top_world_id: string | null
  top_world_name: string | null
  top_world_content_id: number | null
  top_world_emblem: string | null
  top_world_days: number | null
  worlds_published: number
  flicks_posted: number
  media_kept: number
  stickers_drawn: number
  items_got: number
  badges_won: number
  friends_made: number
  wall_posts: number
  forum_posts: number
  reactions_given: number
  dailies_claimed: number
  brix_from_dailies: number
}

export async function myBrixback(year?: number): Promise<Brixback | null> {
  const rows = unwrap(await supabase.rpc('brixback', { for_year: year ?? null })) as Brixback[]
  return rows?.[0] ?? null
}

/**
 * Reaching the end of your Brixback, and taking what it gives you.
 *
 * Safe to call again and again: the function grants and notifies only
 * what is new, so the page can call it every time it reaches the last
 * screen rather than remembering whether it already did. Remembering
 * is the thing that goes wrong here, because the answer can change
 * underneath you when a prize is added after somebody watched.
 *
 * True means something actually arrived.
 */
export async function finishBrixback(year?: number): Promise<boolean> {
  return !!unwrap(await supabase.rpc('finish_brixback', { for_year: year ?? null }))
}

export async function questBoard(): Promise<Quest[]> {
  return (unwrap(await supabase.rpc('quest_board')) as Quest[]) ?? []
}

/** Says you are doing it, which is also where the counting starts from. */
export async function startQuest(id: string) {
  unwrap(await supabase.rpc('start_quest', { quest: id }))
}

/** Takes the reward. Returns the balance it left behind. */
export async function claimQuest(id: string): Promise<number> {
  return unwrap(await supabase.rpc('claim_quest', { quest: id })) as number
}

/**
 * One board of accounts, either side of the switch.
 *
 * Fifty rows and one total each: the ledger behind the Brix boards stays
 * private to the person it belongs to, and nothing here says what anybody
 * bought or when.
 *
 * A side with no honest answer comes back empty rather than wrong - a
 * Community cannot own a World, so there is no Communities side to either
 * World board, and `worth` on that side would be a second copy of `brix`.
 */
export async function leaderboard(board: OwnerBoard, side: BoardSide): Promise<BoardRow[]> {
  return (unwrap(await supabase.rpc('leaderboard', { board, side })) as BoardRow[]) ?? []
}

/** A board of Worlds: most liked, or most visited. */
export async function worldLeaderboard(board: WorldBoard): Promise<WorldBoardRow[]> {
  return (unwrap(await supabase.rpc('world_leaderboard', { board })) as WorldBoardRow[]) ?? []
}

/**
 * What one account has on every player board, and where that puts them.
 *
 * Takes a person, because the profile shows somebody else's: left empty it
 * reads whoever is asking, which is what the leaderboard page wants.
 */
export async function personPlaces(who?: string): Promise<PersonPlace[]> {
  return (unwrap(await supabase.rpc('person_places', who ? { who } : {})) as PersonPlace[]) ?? []
}

export async function dailyWaiting(): Promise<boolean> {
  return (unwrap(await supabase.rpc('daily_waiting')) as boolean) ?? false
}

export async function claimDaily(): Promise<number> {
  return unwrap(await supabase.rpc('claim_daily')) as number
}

/** A verified creator asking for their World to be one. */
export async function requestWorldQuest(input: {
  world: string
  minutes: number
  reward: number
  tag?: string | null
}): Promise<string> {
  return unwrap(await supabase.rpc('request_world_quest', {
    world: input.world,
    minutes: input.minutes,
    reward: input.reward,
    tag: input.tag?.trim() || null,
  })) as string
}

/**
 * Writing one outright, which is a superadmin's and nobody else's.
 *
 * No fee, no approval and no waiting: the board belongs to Kobblon, and the
 * request path above is for a creator asking for one about their own World.
 * Any kind, including time in a World, as long as the World is named.
 */
export async function addQuest(input: {
  title: string
  counted: QuestCounted
  goal: number
  reward: number
  lead?: string | null
  tag?: string | null
  background?: string | null
  until?: string | null
  world?: string | null
}): Promise<string> {
  return unwrap(await supabase.rpc('add_quest', {
    title: input.title.trim(),
    counted: input.counted,
    goal: input.goal,
    reward: input.reward,
    lead: input.lead?.trim() || null,
    tag: input.tag?.trim() || null,
    background: input.background?.trim() || null,
    until: input.until || null,
    world: input.world || null,
  })) as string
}

export async function myQuestRequests(): Promise<QuestRequest[]> {
  return (unwrap(await supabase.rpc('my_quest_requests')) as QuestRequest[]) ?? []
}

// ------------------------------------------------- communities, for staff

/*
 * The Communities panel.
 *
 * Every one of these is a rank the database decides, not this file: the
 * console hides what a rank cannot do so nobody presses a button to be
 * told no, and the function refuses it anyway so hiding it is a courtesy
 * rather than the security.
 */
export type CommunityTab = 'all' | 'flagged' | 'closed' | 'verified'

export async function staffCommunities(
  { look = null, which = 'all', howMany = 50 }:
  { look?: string | null; which?: CommunityTab; howMany?: number } = {},
): Promise<StaffCommunity[]> {
  return (unwrap(await supabase.rpc('staff_communities', {
    look, which, how_many: howMany,
  })) as StaffCommunity[]) ?? []
}

/** Moderator and up: opens a report, so it lands where reports are read. */
export async function flagCommunity(id: string, why: string): Promise<number> {
  return unwrap(await supabase.rpc('flag_community', { community: id, why })) as number
}

/** Admin and up. */
export async function verifyCommunity(id: string, yes: boolean, why?: string) {
  return unwrap(await supabase.rpc('verify_community', {
    community: id, yes, why: why?.trim() || null,
  })) as boolean
}

/** Admin and up. Returns when the real data goes, two months out. */
/*
 * `staff` on the front of both, because 0034 already has a
 * `close_community` that is the owner shutting their own Community, and it
 * holds nothing for two months. Different thing, different name.
 */
export async function staffCloseCommunity(id: string, why: string): Promise<string> {
  return unwrap(await supabase.rpc('staff_close_community', { community: id, why })) as string
}

export async function staffReopenCommunity(id: string, why?: string) {
  unwrap(await supabase.rpc('staff_reopen_community', {
    community: id, why: why?.trim() || null,
  }))
}

/** Superadmin. Named apart from the owner's own `transfer_community`. */
export async function staffTransferCommunity(id: string, toWhom: string, why?: string) {
  unwrap(await supabase.rpc('staff_transfer_community', {
    community: id, to_whom: toWhom, why: why?.trim() || null,
  }))
}

/** Superadmin, and only on one that has been closed. */
export async function eraseCommunity(id: string) {
  unwrap(await supabase.rpc('erase_community', { community: id }))
}

/* ------------------------------------------------------------- economy */

export type EconomyNow = {
  in_circulation: number
  holders: number
  richest: number
  average: number
  minted: number
  burned: number
  movements: number
  limiteds: number
  resold: number
}

export type EconomyDay = {
  day: string
  minted: number
  burned: number
  net: number
  held: number
}

export type EconomyKind = { kind: string; came: number; went: number; movements: number }

export type LimitedRow = {
  item_id: string
  content_id: number
  name: string
  price: number
  sells_until: string
  closed: boolean
  sold_total: number
  sold_window: number
  average_window: number
  average_before: number
  cheapest: number | null
  offers: number
}

/** What the currency looks like right now. Admin and up; the database says so. */
export async function economyNow(): Promise<EconomyNow> {
  const rows = unwrap(await supabase.rpc('economy_now')) as EconomyNow[]
  return rows?.[0] ?? {
    in_circulation: 0, holders: 0, richest: 0, average: 0,
    minted: 0, burned: 0, movements: 0, limiteds: 0, resold: 0,
  }
}

/** A day a row, oldest first, with days of no movement still in it. */
export async function economyFlow(days = 30): Promise<EconomyDay[]> {
  return (unwrap(await supabase.rpc('economy_flow', { days })) ?? []) as EconomyDay[]
}

/** Where it came from and where it went, by the ledger's own reason. */
export async function economyByKind(days = 30): Promise<EconomyKind[]> {
  return (unwrap(await supabase.rpc('economy_by_kind', { days })) ?? []) as EconomyKind[]
}

/** The limiteds and what they have been going for. */
export async function limitedMarket(days = 30): Promise<LimitedRow[]> {
  return (unwrap(await supabase.rpc('limited_market', { days })) ?? []) as LimitedRow[]
}

/*
 * The shutters.
 *
 * One row that says whether the website is drawing itself or showing the
 * maintenance notice, and it is readable signed out because the first thing
 * the site does is ask - before anybody has signed in.
 *
 * It is a curtain and not a lock: the API carries on while it is down, and
 * anything that must actually be closed is closed in the database. Said
 * again here because this is the function somebody will reach for when they
 * mean the other thing.
 */
export type SiteState = {
  maintenance: boolean
  note: string | null
  set_at: string
  set_by: string | null
}

export async function siteState(): Promise<SiteState | null> {
  const { data, error } = await supabase
    .from('site_state')
    .select('maintenance, note, set_at, set_by')
    .maybeSingle()
  /*
   * A failure is not a shut site. The row is read on every load by
   * everybody, so a hiccup that answered "maintenance" would take the
   * website down for the length of the hiccup - the one direction this must
   * never fail in.
   */
  if (error) return null
  return (data as SiteState) ?? null
}

/** Throw the switch. Admins and superadmins only; the database decides. */
export async function setMaintenance(shut: boolean, words?: string): Promise<SiteState> {
  return unwrap(await supabase.rpc('set_maintenance', {
    shut,
    words: words?.trim() ? words.trim() : null,
  })) as SiteState
}

/* ---------------------------------------------------------------- forum */

/**
 * Attachments live in their own public bucket.
 *
 * Public because a thread whose screenshot nobody can see is a thread with
 * no screenshot, and a signed link that expires is a thread that rots a
 * month after it was useful. The folder is the uploader's own id, which is
 * what the storage policy checks, so nothing can be written against
 * somebody else's name.
 */
export const forumBucket = 'forum'

export function forumImageUrl(path: string): string {
  return supabase.storage.from(forumBucket).getPublicUrl(path).data.publicUrl
}

/**
 * Whether an attachment is a clip rather than a picture.
 *
 * Decided from the ending of the stored path, because the path is all a
 * reader has: the post carries `images` and nothing else, and asking the
 * bucket for the type of every attachment on a page is a round trip per
 * thumbnail to learn something the filename already says.
 *
 * It is the uploader's own extension, so it is only as true as they were -
 * a `.mp4` that is really a picture renders as a clip that will not play.
 * That is a wrong thumbnail and not a hole: nothing here is executed, and
 * what the browser actually does with the bytes is decided by the type
 * storage recorded, not by this.
 */
const CLIP_ENDINGS = ['mp4', 'webm', 'ogv', 'ogg', 'mov', 'm4v']

export function isForumClip(path: string): boolean {
  const dot = path.lastIndexOf('.')
  return dot > -1 && CLIP_ENDINGS.includes(path.slice(dot + 1).toLowerCase())
}

/**
 * Puts one attachment up and hands back its path, or throws with the
 * reason.
 *
 * Still called `uploadForumImage` and still the one path for both, because
 * the bucket, the folder rule and the size limit are the same for a clip as
 * for a picture - only the list of types storage accepts differs, and that
 * is 0284's business rather than this function's.
 */
export async function uploadForumImage(file: File, userId: string): Promise<string> {
  // Pictures come down to 1600; a video is not a picture and `shrink`
  // hands it straight back.
  const small = await shrink(file, BUDGET.page)
  const dot = small.name.lastIndexOf('.')
  const ending = dot > -1 ? small.name.slice(dot + 1).toLowerCase() : 'png'
  const path = `${userId}/${crypto.randomUUID()}.${ending}`
  const put = await supabase.storage.from(forumBucket)
    .upload(path, small, {
      contentType: small.type || 'image/png', upsert: false, cacheControl: FOREVER,
    })
  if (put.error) throw new Error(put.error.message)
  return path
}

/** The categories, each with what is going on in it. */
export async function forumBoards(): Promise<ForumBoard[]> {
  return (unwrap(await supabase.rpc('forum_boards')) as ForumBoard[]) ?? []
}

/**
 * A board, or the whole forum when no category is named - which is what
 * the shelves on the front page are.
 */
export async function forumTopics(input: {
  category?: string | null
  sort?: ForumSort
  limit?: number
  offset?: number
  unanswered?: boolean
} = {}): Promise<ForumTopic[]> {
  return (unwrap(await supabase.rpc('forum_topics_list', {
    in_category: input.category ?? null,
    in_sort: input.sort ?? 'active',
    in_limit: input.limit ?? 20,
    in_offset: input.offset ?? 0,
    in_unanswered: input.unanswered ?? false,
  })) as ForumTopic[]) ?? []
}

/**
 * Topics matching some words, best first.
 *
 * Comes back as the same `ForumTopic` a board does, so a result draws with
 * the row the list already has rather than a second kind that drifts.
 *
 * It matches **words**, not fragments: "scrip" finds nothing, "scripting"
 * finds "scripts". That is Postgres's own full-text search without
 * `pg_trgm`, and the search box says so rather than looking broken.
 */
export async function forumSearch(input: {
  terms: string
  category?: string | null
  limit?: number
  offset?: number
}): Promise<ForumTopic[]> {
  const terms = input.terms.trim()
  if (!terms) return []
  return (unwrap(await supabase.rpc('forum_search', {
    in_terms: terms,
    in_category: input.category ?? null,
    in_limit: input.limit ?? 20,
    in_offset: input.offset ?? 0,
  })) as ForumTopic[]) ?? []
}

/** How many topics a search finds, for the pager's page count. */
export async function forumSearchCount(
  terms: string, category?: string | null,
): Promise<number> {
  const want = terms.trim()
  if (!want) return 0
  return (unwrap(await supabase.rpc('forum_search_count', {
    in_terms: want, in_category: category ?? null,
  })) as number) ?? 0
}

/** How many topics a board holds, under the same filter the list uses. */
export async function forumTopicsCount(input: {
  category?: string | null
  unanswered?: boolean
} = {}): Promise<number> {
  return (unwrap(await supabase.rpc('forum_topics_count', {
    in_category: input.category ?? null,
    in_unanswered: input.unanswered ?? false,
  })) as number) ?? 0
}

/**
 * Which boards this account looks after, if any.
 *
 * Asked at the moment of use rather than kept: being put in charge of a
 * board happens while somebody is signed in, and a value read once at sign
 * -in is the trap this project keeps falling into.
 */
export async function forumBoardsIMind(): Promise<{ category: string; name: string }[]> {
  return (unwrap(await supabase.rpc('forum_boards_i_mind')) as
    { category: string; name: string }[]) ?? []
}

/**
 * Which boards somebody else looks after.
 *
 * Read off the table rather than through a function: who minds a board is
 * public by design - the people on a board should be able to see who is
 * answerable for it - and 0289 grants `select` to everybody for that
 * reason. The writes are the function's.
 */
export async function forumBoardStaffOf(user: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('forum_category_staff')
    .select('category')
    .eq('user_id', user)
  if (error) throw error
  return (data ?? []).map((row) => row.category as string)
}

/** Who looks after a board. Public: a board's staff are answerable for it. */
export async function forumBoardStaff(category: string): Promise<{
  user_id: string; username: string; display_name: string; avatar_url: string | null
}[]> {
  return (unwrap(await supabase.rpc('forum_board_staff', { in_category: category })) as {
    user_id: string; username: string; display_name: string; avatar_url: string | null
  }[]) ?? []
}

/** Putting somebody in charge of a board, or taking them off it. Admins only. */
export async function setForumBoardStaff(
  category: string, user: string, on: boolean,
): Promise<void> {
  unwrap(await supabase.rpc('set_forum_board_staff', {
    in_category: category, in_user: user, in_on: on,
  }))
}

/** One topic. Null rather than a throw when it is not there to be read. */
export async function forumTopic(id: number): Promise<ForumTopic | null> {
  const rows = (unwrap(await supabase.rpc('forum_topic', { in_id: id })) as ForumTopic[]) ?? []
  return rows[0] ?? null
}

export async function forumReplies(
  topic: number, limit = 50, offset = 0,
): Promise<ForumReply[]> {
  return (unwrap(await supabase.rpc('forum_replies', {
    in_topic: topic, in_limit: limit, in_offset: offset,
  })) as ForumReply[]) ?? []
}

/** Opening a topic. Returns its number, which is where the page then goes. */
export async function forumCreateTopic(input: {
  category: string; title: string; body: string; images?: string[]
}): Promise<number> {
  return unwrap(await supabase.rpc('forum_topic_create', {
    in_category: input.category,
    in_title: input.title,
    in_body: input.body,
    in_images: input.images ?? [],
  })) as number
}

export async function forumReply(input: {
  topic: number; body: string; images?: string[]; replyTo?: number | null
}): Promise<number> {
  return unwrap(await supabase.rpc('forum_reply', {
    in_topic: input.topic,
    in_body: input.body,
    in_images: input.images ?? [],
    in_reply_to: input.replyTo ?? null,
  })) as number
}

/**
 * Rewriting your own topic or post.
 *
 * `images` is what the post carries afterwards, not what to add: pass the
 * whole set, pass `[]` to take them all off, and leave it out to say
 * nothing about them. 0296 reads `null` as "leave them alone", so an older
 * caller that does not know about attachments cannot wipe them by being
 * quiet.
 */
export async function forumEdit(
  what: 'topic' | 'post', id: number, body: string,
  title?: string | null, images?: string[] | null,
): Promise<void> {
  unwrap(await supabase.rpc('forum_edit', {
    in_what: what, in_id: id, in_body: body,
    in_title: title ?? null, in_images: images ?? null,
  }))
}

/** The author deleting their own, or staff taking it down. Same flag. */
export async function forumRemove(what: 'topic' | 'post', id: number): Promise<void> {
  unwrap(await supabase.rpc('forum_remove', { in_what: what, in_id: id }))
}

/**
 * Taking a forum post down as staff, with the author told why.
 *
 * `forumRemove` above is the same flag and no words: it is the author
 * deleting their own. This one is a moderation decision - it writes the
 * record, tells the person and points them at their standing so they can
 * appeal - and it is what the console uses.
 */
export async function takeDownForum(
  what: 'forum_topic' | 'forum_post', id: number, why: string,
): Promise<void> {
  unwrap(await supabase.rpc('take_down_forum', { what, which: id, said: why }))
}

/** Putting one back. Staff only, and the author is told that too. */
export async function forumRestore(what: 'topic' | 'post', id: number): Promise<void> {
  unwrap(await supabase.rpc('forum_restore', { in_what: what, in_id: id }))
}

/**
 * Every topic, the taken-down ones included. Staff only.
 *
 * The forum's own reading functions all filter `not is_removed`, so this
 * is the only way a console can show what has been removed - see 0295 for
 * why that is a second door rather than a wider one.
 */
export async function forumStaffTopics(input: {
  which?: 'all' | 'live' | 'removed' | 'locked' | 'pinned'
  category?: string | null
  limit?: number
  offset?: number
} = {}): Promise<ForumTopic[]> {
  return (unwrap(await supabase.rpc('forum_staff_topics', {
    in_which: input.which ?? 'all',
    in_category: input.category ?? null,
    in_limit: input.limit ?? 60,
    in_offset: input.offset ?? 0,
  })) as ForumTopic[]) ?? []
}

/** Staff marking a topic. The server refuses a mark the category has not got. */
export async function forumSetStatus(topic: number, status: ForumStatus): Promise<void> {
  unwrap(await supabase.rpc('forum_set_status', { in_topic: topic, in_status: status }))
}

export async function forumSetFlags(
  topic: number, flags: { pinned?: boolean; locked?: boolean },
): Promise<void> {
  unwrap(await supabase.rpc('forum_set_flags', {
    in_topic: topic,
    in_pinned: flags.pinned ?? null,
    in_locked: flags.locked ?? null,
  }))
}

/** The person who asked saying what answered them. Staff can too. */
export async function forumMarkAnswer(post: number): Promise<void> {
  unwrap(await supabase.rpc('forum_mark_answer', { in_post: post }))
}

/** The one mark. Pressing it again takes it off; returns whether it is on. */
export async function forumLike(what: 'topic' | 'post', id: number): Promise<boolean> {
  return unwrap(await supabase.rpc('forum_like', { in_what: what, in_id: id })) as boolean
}

/**
 * Having read it. One account, once, ever - a guest moves nothing, which is
 * why this can be called without checking first and does nothing when
 * nobody is signed in.
 */
/**
 * Say that this thread has been read.
 *
 * Signed in, the database keys the reading to the account and refuses a
 * second one the same day, so calling this twice costs nothing and this
 * note is only about everybody else: signed out there is nobody to key on,
 * so the server counts whatever it is told, and the once-a-day rule has to
 * live here. It is kept per topic per day in `localStorage`, which stops a
 * refresh or a page that mounts twice counting twice and stops nothing
 * else - 0286 says at length why that is accepted for this one number.
 *
 * A browser with storage blocked asks every time. That is the right way
 * round: the alternative is a reader who never counts at all.
 */
const SEEN_KEY = 'kobblon.forum.seen'

function askedToday(topic: number): boolean {
  const today = new Date().toISOString().slice(0, 10)
  try {
    const had = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}') as Record<string, string>
    if (had[topic] === today) return true
    /* Yesterday's entries are not worth carrying, so only today's is kept. */
    const keep: Record<string, string> = {}
    for (const [id, day] of Object.entries(had)) if (day === today) keep[id] = day
    keep[topic] = today
    localStorage.setItem(SEEN_KEY, JSON.stringify(keep))
  } catch {
    /* No storage, no memory of having asked. Ask. */
  }
  return false
}

export async function forumSeen(topic: number): Promise<void> {
  if (askedToday(topic)) return
  await supabase.rpc('forum_seen', { in_topic: topic })
}


/* ------------------------------------------------------- forum profiles */

/** What else to read after this one. */
export async function forumRelated(topic: number, howMany = 5): Promise<ForumRelated[]> {
  const rows = unwrap(await supabase.rpc('forum_related', {
    in_topic: topic, in_limit: howMany,
  }))
  return (rows as ForumRelated[]) ?? []
}

/** Somebody's forum profile, by username. */
export async function forumProfile(username: string): Promise<ForumPerson | null> {
  const rows = (unwrap(await supabase.rpc('forum_profile', {
    in_username: username,
  })) as ForumPerson[]) ?? []
  return rows[0] ?? null
}

/** Everything somebody has written on the forum, newest first. */
export async function forumPostsOf(
  who: string, howMany = 20, from = 0,
): Promise<ForumWritten[]> {
  const rows = unwrap(await supabase.rpc('forum_posts_of', {
    in_user: who, in_limit: howMany, in_offset: from,
  }))
  return (rows as ForumWritten[]) ?? []
}

/** The tags somebody may pick, and the one nobody may. */
export async function forumTagList(): Promise<ForumTagOption[]> {
  const rows = unwrap(await supabase.rpc('forum_tag_list'))
  return (rows as ForumTagOption[]) ?? []
}

/**
 * Your own roles and your own bio, both at once.
 *
 * Up to three roles, in the order you put them in, which is the order
 * they are drawn in. An empty array means none.
 *
 * A bio of null hands the question back to your Kobblon profile rather
 * than leaving an empty sentence on the forum.
 *
 * The cap is the database's, not this function's: `set_forum_profile`
 * refuses a fourth and a trigger refuses it again however the row
 * arrives. What is here is the form stopping somebody before they are
 * refused, which is a courtesy rather than a rule.
 */
export async function setForumProfile(tags: string[], bio: string | null): Promise<void> {
  unwrap(await supabase.rpc('set_forum_profile', { in_tags: tags, in_bio: bio }))
}

/* ------------------------------------------------------------ Kobby drafting */

/** What Kobby can be asked to draft the words for. */
export type DraftKind = 'appeal' | 'report' | 'ticket'

/**
 * Ask Kobby for the message, so somebody can edit it and send it.
 *
 * Staw: "make it so we can press on a button for kobby to give an answer
 * (keep it playful but a bit formal)".
 *
 * **It drafts; it does not decide and it does not send.** What comes back
 * is text in a box, which a member of staff reads, changes and sends
 * under their own name - the decision was theirs before this was pressed
 * and `outcome` is what tells the draft which decision to write for. The
 * facts are read on the server from the id rather than sent from here,
 * because a client that supplies the facts can supply different ones and
 * get a letter about something that never happened.
 */
export async function draftAnswer(
  kind: DraftKind, id: string | number, outcome?: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ text?: string; error?: string }>(
    'moderate',
    { body: { draft: { kind, id, outcome } } },
  )
  if (error) {
    /* The function's own sentence where there is one: "there is no
       appeal with that number" is worth more than "it failed". */
    const response = (error as { context?: Response }).context
    const detail = await response?.json?.().catch(() => null)
    throw new Error(detail?.error ?? 'Kobby could not be reached.')
  }
  if (data?.error) throw new Error(data.error)
  if (!data?.text) throw new Error('Kobby had nothing to say.')
  return data.text
}

/* --------------------------------------------------------- friend nicknames */

/**
 * Every nickname you have given, as one map's worth of rows.
 *
 * Only ever your own: the policy on `friend_nicknames` is
 * `owner_id = auth.uid()` for every operation, so this cannot return
 * somebody else's notes even if it were asked to.
 */
export async function myFriendNicknames(): Promise<{ about_id: string; name: string }[]> {
  const rows = unwrap(await supabase.rpc('my_friend_nicknames'))
  return (rows as { about_id: string; name: string }[]) ?? []
}

/**
 * Give somebody a nickname, or clear it with null.
 *
 * Thirty-two characters, trimmed, and otherwise anything: spaces,
 * punctuation, emoji, a name somebody else already has. It is not a
 * handle and nobody is addressed by it - Staw: "you can write anything
 * while u cant when u have ur own username or displayname".
 */
export async function setFriendNickname(about: string, name: string | null): Promise<void> {
  unwrap(await supabase.rpc('set_friend_nickname', { about, name }))
}

/* -------------------------------------------------------- the platform version */

/**
 * Which version Kobblon is on, from the database rather than from a bundle.
 *
 * One number for all three products - the website, the Launcher and the
 * Workspace - decided by `platform_version()` against the **server's**
 * `current_date`. That is the whole reason it is an RPC: three bundled
 * lists read against three machine clocks give three answers that are
 * usually the same, and one platform version cannot be "usually".
 *
 * It is readable with no account, because the Launcher draws the number on
 * its window before it knows who is at the keyboard.
 */
export async function fetchPlatformVersion(): Promise<{
  name: string
  next?: { name: string; on: string }
  live: boolean
} | null> {
  const { data, error } = await supabase.rpc('platform_version')
  if (error) throw new Error(error.message)
  const row = (Array.isArray(data) ? data[0] : data) as {
    name: string | null
    next_name: string | null
    next_on: string | null
  } | null
  if (!row?.name) return null
  return {
    name: row.name,
    next: row.next_name && row.next_on ? { name: row.next_name, on: row.next_on } : undefined,
    live: true,
  }
}

/** Every release on the list, for the staff screen. */
export async function listPlatformReleases(): Promise<{
  name: string
  begins_on: string
  note: string | null
}[]> {
  const { data, error } = await supabase
    .from('platform_releases')
    .select('name, begins_on, note')
    .order('begins_on', { ascending: false })
  if (error) throw new Error(error.message)
  return data ?? []
}

/** Add a release, or move one that is already on the list. */
export async function setPlatformRelease(name: string, starts: string, why?: string) {
  const { error } = await supabase.rpc('set_platform_release', {
    release: name, starts, why: why?.trim() || null,
  })
  if (error) throw new Error(error.message)
}

/** Take one back off. The one in force refuses. */
export async function dropPlatformRelease(name: string) {
  const { error } = await supabase.rpc('drop_platform_release', { release: name })
  if (error) throw new Error(error.message)
}

/**
 * Mark every stored profile picture as out of date, so each is drawn again.
 *
 * It does not draw anything - nothing on a server can, a portrait being a
 * WebGL render of a dressed avatar. It moves `avatar_changed_at` past the
 * stamp in each stored filename, which makes every page draw the face
 * itself from then on and makes each person's own browser save a fresh one
 * the next time they open a page signed in.
 *
 * Returns how many rows it touched. Admin only, and refused in the
 * database rather than here.
 */
export async function refreshEveryPortrait(): Promise<number> {
  const { data, error } = await supabase.rpc('refresh_every_portrait')
  if (error) throw new Error(error.message)
  return Number(data ?? 0)
}

/* ------------------------------------------- what people ask Kobby about */

export type KobbyQuestion = {
  id: number
  asked_by: string | null
  question: string
  answered: boolean
  created_at: string
}

/**
 * The questions people have put to Kobby about the rules, newest first.
 *
 * `kobby_questions` has no grants on purpose - nothing reads the table
 * directly, including this. It comes through `kobby_question_log`, which is
 * `security definer` and refuses anybody whose profile is not `is_admin`,
 * so the rank is decided in the database and not by which panel this is
 * called from.
 *
 * It has existed since the day Ask Kobby shipped and nothing on the site
 * called it, which means every question anybody has asked was being written
 * down where no one could read it. That is the whole reason this is here.
 */
export async function kobbyQuestionLog(howMany = 100): Promise<KobbyQuestion[]> {
  const rows = unwrap(await supabase.rpc('kobby_question_log', { how_many: howMany }))
  return (rows as KobbyQuestion[]) ?? []
}

/* ----------------------------------------------------------------- parties */

/**
 * A party: people who are together before a World is picked, and who land
 * in the same copy when the leader presses play.
 *
 * Every rule about who may be in one is in the database - a friend asked
 * you, there is room, you are in one party at a time - so these just ask.
 */
export type PartyMember = {
  user_id: string
  username: string
  display_name: string
  avatar_url: string | null
  avatar_changed_at: string | null
  is_guest: boolean
  joined_at: string
}

export type Party = {
  id: string
  leader_id: string
  world_id: string | null
  world_name: string | null
  world_content_id: number | null
  server_id: string | null
  going_at: string | null
  members: PartyMember[]
}

export type PartyInvite = {
  party_id: string
  asked_at: string
  asked_by: string
  username: string
  display_name: string
  avatar_url: string | null
  avatar_changed_at: string | null
  how_many: number
}

type PartyRow = PartyMember & {
  party_id: string
  leader_id: string
  world_id: string | null
  world_name: string | null
  world_content_id: number | null
  server_id: string | null
  going_at: string | null
}

export async function myParty(): Promise<Party | null> {
  const rows = (unwrap(await supabase.rpc('my_party')) as PartyRow[]) ?? []
  if (!rows.length) return null
  const [first] = rows
  return {
    id: first.party_id,
    leader_id: first.leader_id,
    world_id: first.world_id,
    world_name: first.world_name,
    world_content_id: first.world_content_id,
    server_id: first.server_id,
    going_at: first.going_at,
    members: rows.map((row) => ({
      user_id: row.user_id,
      username: row.username,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      avatar_changed_at: row.avatar_changed_at,
      is_guest: row.is_guest,
      joined_at: row.joined_at,
    })),
  }
}

/** When your party became a party of one, or null while it is not. */
export async function myPartyAloneSince(): Promise<string | null> {
  return (unwrap(await supabase.rpc('my_party_alone_since')) as string | null) ?? null
}

/** How long one person may hold a party open, in seconds. */
export const PARTY_ALONE_SECONDS = 5 * 60

/** Your party's chat, made the first time it is asked for. */
export async function myPartyChat(): Promise<string | null> {
  return (unwrap(await supabase.rpc('my_party_chat')) as string | null) ?? null
}

export async function partyInvitesForMe(): Promise<PartyInvite[]> {
  return (unwrap(await supabase.rpc('party_invites_for_me')) as PartyInvite[]) ?? []
}

export async function inviteToParty(who: string) {
  unwrap(await supabase.rpc('invite_to_party', { who }))
}

export async function acceptPartyInvite(party: string) {
  unwrap(await supabase.rpc('accept_party_invite', { party }))
}

export async function declinePartyInvite(party: string) {
  unwrap(await supabase.rpc('decline_party_invite', { party }))
}

export async function leaveParty() {
  unwrap(await supabase.rpc('leave_party'))
}

export async function removeFromParty(who: string) {
  unwrap(await supabase.rpc('remove_from_party', { who }))
}

/** Where the party is going. The leader's to say; the Launcher reads it. */
export async function partyIsGoingTo(world: string, room?: string | null) {
  unwrap(await supabase.rpc('party_is_going_to', { world, room: room ?? null }))
}

/* ------------------------------------------------------------------ Home */

/**
 * The shelves somebody has turned off on their own Home.
 *
 * What is stored is what is *off*, so a shelf added later is on for
 * everybody - including the people who have already arranged their Home,
 * because nobody has switched off a thing that did not exist yet.
 */
export async function myHomeShelves(): Promise<string[]> {
  const me = await myId()
  if (!me) return []
  const { data } = await supabase
    .from('home_shelves')
    .select('hidden')
    .eq('user_id', me)
    .maybeSingle()
  return (data?.hidden as string[] | null) ?? []
}

/** Putting it back the way they want it. The row is theirs; the policy says so. */
export async function setHomeShelves(hidden: string[]) {
  const { error } = await supabase.rpc('set_home_shelves', { hide: hidden })
  if (error) throw error
}

// ---------------------------------------------------------------- stickers

/*
 * Stickers people make, and the beta they arrive inside.
 *
 * 0392 holds the reasoning. The two parts worth knowing here: the token a
 * message carries is the sticker's own id, so nothing had to learn a new
 * shape; and the file is always a copy in the public `stickers` bucket,
 * never a pointer at the Library picture or the asset it was made from.
 * Three of the four sources Staw named are private, so a pointer would
 * either leak an unpublished row or go dark when its signed address ran
 * out.
 */

export type BetaState = {
  name: string
  label: string
  /** The stretch of days has not run out. */
  running: boolean
  /** This account is one of the ones it is open to. */
  in_it: boolean
  ends_at: string
  share: number
}

/** Where a beta stands for this account, or null if there is no such beta. */
export async function betaState(name: string): Promise<BetaState | null> {
  const rows = unwrap(await supabase.rpc('beta_state', { which: name })) as BetaState[]
  return rows?.[0] ?? null
}

export type StickerRow = {
  id: string
  label: string
  /** In the `stickers` bucket. `stickerUrl` turns it into an address. */
  path: string
  saves: number
  made_at: string
  maker_id: string
  maker_username: string
  maker_display_name: string | null
  source: 'upload' | 'library' | 'thing' | 'market'
  source_ref: string | null
  /** You have kept it. */
  kept: boolean
  /** You made it. */
  mine: boolean
}

/** Where the file is. The bucket is public; there is nothing to sign. */
export const stickerUrl = (path: string) =>
  supabase.storage.from('stickers').getPublicUrl(path).data.publicUrl

/** What a message carries to send one. */
export const stickerToken = (one: { id: string }) => `:${one.id}:`

/**
 * One made sticker as the drawing code already understands it.
 *
 * `NamedPicture` is what every sticker in a message has been for since
 * 0316, on both sides, so a made one is handed over in exactly that shape
 * rather than as a second kind of thing every drawing site has to learn.
 * `pack` says `made`, which is the one bit a picker needs to tell them
 * apart.
 */
export const asNamedPicture = (one: StickerRow): NamedPicture => ({
  name: one.id,
  pack: 'made',
  label: one.label,
  picture: stickerUrl(one.path),
  small: stickerUrl(one.path),
  draws: 'alone',
  sort: 0,
})

/** Yours, newest first. */
export async function myStickers(howMany = 200): Promise<StickerRow[]> {
  return (unwrap(await supabase.rpc('stickers_mine', { how_many: howMany })) as StickerRow[]) ?? []
}

/** The ones you kept, newest kept first. */
export async function keptStickers(howMany = 200): Promise<StickerRow[]> {
  return (unwrap(await supabase.rpc('stickers_kept', { how_many: howMany })) as StickerRow[]) ?? []
}

/**
 * The next few for the feed.
 *
 * `seen` is the pile this tab has already shown, so the shuffle keeps
 * producing something new instead of handing back the same twelve. It is
 * the client's memory rather than a column, because a row per person per
 * sticker seen is a table that grows faster than the stickers do and buys
 * nothing: coming back tomorrow to a reshuffled feed is the behaviour
 * people expect anyway.
 */
export async function stickerFeed(seen: string[], howMany = 12): Promise<StickerRow[]> {
  return (unwrap(await supabase.rpc('sticker_feed', {
    seen, how_many: howMany,
  })) as StickerRow[]) ?? []
}

/**
 * Make one. The picture goes up first, then the row points at it.
 *
 * Always re-encoded to a 512 square WebP, whatever came in: the bucket
 * takes WebP and PNG only, and every cell that draws a sticker is square.
 * `squareSticker` contains rather than crops, because the person already
 * chose their crop.
 */
export async function makeSticker(userId: string, input: {
  label: string
  file: File
  source?: StickerRow['source']
  sourceRef?: string | null
}): Promise<string> {
  const square = await squareSticker(input.file, 512)
  const path = `${userId}/${crypto.randomUUID()}.webp`

  const { error } = await supabase.storage
    .from('stickers')
    .upload(path, square, { contentType: 'image/webp', cacheControl: FOREVER })
  if (error) throw new Error(error.message)

  try {
    return unwrap(await supabase.rpc('make_sticker', {
      label: input.label,
      path,
      source: input.source ?? 'upload',
      source_ref: input.sourceRef ?? null,
    })) as string
  } catch (err) {
    /* The row refused, so the file is litter. Taken back out rather than
       left in a bucket Kobblon pays for. */
    await supabase.storage.from('stickers').remove([path])
    throw err
  }
}

/** Drop one of yours for good. The row goes, then the file. */
export async function dropSticker(id: string): Promise<void> {
  const path = unwrap(await supabase.rpc('drop_sticker', { which: id })) as string | null
  if (path) await supabase.storage.from('stickers').remove([path])
}

/** Keep one, or stop keeping it. Both answer with the new count. */
export async function saveSticker(id: string): Promise<number> {
  return (unwrap(await supabase.rpc('save_sticker', { which: id })) as number) ?? 0
}

export async function unsaveSticker(id: string): Promise<number> {
  return (unwrap(await supabase.rpc('unsave_sticker', { which: id })) as number) ?? 0
}

/** One by id, for the feed opened on a single sticker. */
export async function oneSticker(id: string): Promise<StickerRow | null> {
  const rows = unwrap(await supabase.rpc('sticker_rows', { ids: [id] })) as StickerRow[]
  return rows?.[0] ?? null
}

// ------------------------------------------------------------------ flicks

/*
 * Flicks: what people took in a World, published to one feed.
 *
 * Staw asked for the sticker feed's shape with media in it instead:
 * screenshots and clips out of the Library, scrolled one at a time, with
 * a track off the creator marketplace under a set of pictures.
 *
 * 0395 holds the reasoning. The two parts worth knowing here: a flick is
 * one clip **or** up to ten pictures, never both; and putting something
 * in a flick is what publishes it, so taking the flick down puts the
 * pictures back to being private rather than leaving a copy loose.
 */

export type FlickItem = {
  kind: 'clip' | 'shot'
  bucket: 'clips' | 'screens'
  path: string
  /** A clip's still. Null for a picture, which is its own. */
  poster_path: string | null
  seconds: number
  world_name: string | null
  world_id: string | null
  /** The World's number, which is what its address is made of. */
  world_content_id: number | null
  /** Its emblem, for the row that offers the way in. */
  world_emblem_url: string | null
  /** How it is framed, or null for all of it. */
  crop: Crop | null
}

export type Flick = {
  id: string
  content_id: number
  caption: string | null
  created_at: string
  owner_id: string
  owner_username: string
  owner_display_name: string | null
  owner_avatar_url: string | null
  /** The track, and null the moment it stops being public or approved. */
  audio_id: string | null
  audio_name: string | null
  audio_path: string | null
  audio_content_id: number | null
  audio_maker: string | null
  items: FlickItem[]
  /** What people pressed, counted on the row. */
  faces: ReactionCount[]
  /** How many comments, counted on the row rather than asked per flick. */
  talk: number
  mine: boolean
}

/** Where one of its pictures is. Both buckets are public; the row is the door. */
export const flickItemUrl = (one: FlickItem) =>
  supabase.storage.from(one.bucket).getPublicUrl(one.path).data.publicUrl

/** A clip's still, or the picture itself. */
export const flickItemPoster = (one: FlickItem) =>
  (one.kind === 'shot'
    ? flickItemUrl(one)
    : one.poster_path
      ? supabase.storage.from(one.bucket).getPublicUrl(one.poster_path).data.publicUrl
      : null)

/**
 * The next few for the feed.
 *
 * `seen` is this tab's memory, passed up, so the shuffle keeps producing
 * something new. Same decision the sticker feed made and for the same
 * reason: a row per person per thing they have looked at is a table that
 * grows faster than the flicks do.
 */
export async function flickFeed(seen: string[], howMany = 8): Promise<Flick[]> {
  return (unwrap(await supabase.rpc('flick_rows', {
    ids: null, owner: null, seen, how_many: howMany, number: null,
  })) as Flick[]) ?? []
}

/**
 * One, by whatever was in the address.
 *
 * `FLK-12`, a bare `12`, or the uuid. A link somebody pasted carries the
 * number; a link the page built carries whichever it had. Both land, and
 * neither is the feed - a flick you said you were not interested in
 * still opens when somebody sends it to you, or they get a blank page
 * and no way to know why.
 */
export async function oneFlick(ref: string): Promise<Flick | null> {
  const number = flickNumber(ref)
  const rows = unwrap(await supabase.rpc('flick_rows', number !== null
    ? { ids: null, owner: null, seen: [], how_many: 1, number }
    : { ids: [ref], owner: null, seen: [], how_many: 1, number: null })) as Flick[]
  return rows?.[0] ?? null
}

/**
 * When the newest flick that is not yours went up, or '' for none.
 *
 * Read off the table rather than through `flick_rows`, because that one
 * shuffles for the feed and a shuffle has no newest. The rows are
 * readable by anybody - the policy allows it and the grant exists - so
 * this is one small query rather than a function nobody else would
 * call.
 *
 * Yours are left out on purpose: a dot telling you that you posted
 * something is a dot about nothing.
 */
export async function newestFlickAt(): Promise<string> {
  const me = await myId()
  let query = supabase.from('flicks')
    .select('created_at')
    .eq('is_removed', false)
    .order('created_at', { ascending: false })
    .limit(1)
  if (me) query = query.neq('owner_id', me)
  const rows = (unwrap(await query) as { created_at: string }[] | null) ?? []
  return rows[0]?.created_at ?? ''
}

/** Somebody's own, newest first. What a profile's Flicks tab shows. */
export async function flicksBy(ownerId: string, howMany = 30): Promise<Flick[]> {
  return (unwrap(await supabase.rpc('flick_rows', {
    ids: null, owner: ownerId, seen: [], how_many: howMany, number: null,
  })) as Flick[]) ?? []
}

/* ------------------------------------------------- talking under a flick */

export type FlickComment = {
  id: number
  body: string
  created_at: string
  author_id: string
  author_username: string
  author_display_name: string | null
  author_avatar_url: string | null
  mine: boolean
}

export async function flickTalk(id: string, howMany = 100): Promise<FlickComment[]> {
  return (unwrap(await supabase.rpc('flick_talk', {
    which: id, how_many: howMany,
  })) as FlickComment[]) ?? []
}

export async function commentOnFlick(id: string, body: string): Promise<number> {
  return unwrap(await supabase.rpc('comment_on_flick', { which: id, body })) as number
}

/** The author, the flick's owner, or a moderator. */
export async function removeFlickComment(id: number): Promise<void> {
  unwrap(await supabase.rpc('remove_flick_comment', { which: id }))
}

/**
 * Not interested, which is a row rather than this tab's memory.
 *
 * `seen` says "you have had this one this time" and may be forgotten on
 * a reload. This says "do not show me this again", and a preference that
 * forgets itself is not a preference.
 */
export async function hideFlick(id: string, hidden = true): Promise<void> {
  unwrap(await supabase.rpc('hide_flick', { which: id, hidden }))
}

/** The caption and the track. Not what is in it - see 0398 for why. */
export async function editFlick(id: string, caption: string | null, audioId: string | null) {
  unwrap(await supabase.rpc('edit_flick', {
    which: id, caption: caption?.trim() || null, audio: audioId,
  }))
}

/** Put something in the feed. One clip, or up to ten pictures with a track. */
export async function publishFlick(input: {
  caption?: string | null
  audioId?: string | null
  clipId?: string | null
  shotIds?: string[]
}): Promise<string> {
  return unwrap(await supabase.rpc('publish_flick', {
    caption: input.caption?.trim() || null,
    audio: input.audioId ?? null,
    clip: input.clipId ?? null,
    shots: input.shotIds?.length ? input.shotIds : null,
  })) as string
}

/**
 * A moderator taking something down, by the kind the server knows.
 *
 * The one function for all of them - `take_down` has learned a new kind
 * nine times and every page that needs one calls this rather than
 * inventing its own. The reason is always required: "A removal with no
 * reason teaches people that this is arbitrary", in the function's own
 * words.
 */
export async function takeDown(what: string, which: string, reason: string) {
  unwrap(await supabase.rpc('take_down', { what, which, reason }))
}

/** Take one of yours out of the feed. The pictures stay in your Library. */
export async function dropFlick(id: string): Promise<void> {
  unwrap(await supabase.rpc('drop_flick', { which: id }))
}

export type FlickTrack = {
  id: string
  content_id: number
  name: string
  file_path: string
  seconds: number
  maker_username: string
  maker_display_name: string | null
  price: number
}

/**
 * The tracks you may put under a flick: the approved, public audio on the
 * creator marketplace.
 *
 * Staw: "u click add audio then a card opens up with all the audio
 * available from the creator marketplace but its as if u were just
 * choosing an audio in an audio library". So it is a list to search and
 * press play on, not a shop - nothing here buys anything, because using
 * a public track in a flick is not taking a copy of it.
 */
export async function flickTracks(search = '', howMany = 60): Promise<FlickTrack[]> {
  return (unwrap(await supabase.rpc('flick_audio', {
    search: search.trim() || null, how_many: howMany,
  })) as FlickTrack[]) ?? []
}

/**
 * Whether this account is Kobblon's own.
 *
 * Asked of the database rather than compared here, so the website and
 * the applications cannot disagree about who Kobblon is - the function
 * reads the username off the profile and is the same one `take_down`
 * trusts. A page comparing `profile.username === 'kobblon'` would also
 * have to know about `kobbleston`, which is the second name on that
 * account and the kind of fact that goes out of date in one place.
 */
export async function amKobblon(): Promise<boolean> {
  const { data } = await supabase.rpc('is_kobblon')
  return data === true
}

/**
 * Kobblon's own account putting a picture or a video in its Library.
 *
 * Staw: "only kobblon (the account 'kobblon') can actually upload images
 * & videos alongside being able to take clips & screenshots from its
 * gallery". Everybody else posts what the Launcher took, which is what
 * the feed is for.
 *
 * The refusal is the server's. This function is perfectly callable by
 * anybody and says so when it is: the page hides the tab as a courtesy,
 * never as the thing that stops anybody.
 */
export async function kobblonUpload(userId: string, input: {
  file: File
  title?: string | null
  seconds?: number
}): Promise<string> {
  const video = input.file.type.startsWith('video/')
  const bucket = video ? 'clips' : 'screens'

  /* A picture is redrawn to something sendable; a video is the thing
     itself and is never touched. `@/lib/shrink` holds that rule. */
  const sending = video ? input.file : await shrink(input.file, BUDGET.page)
  const extension = sending.name.split('.').pop()?.toLowerCase() ?? (video ? 'mp4' : 'webp')
  const path = `${userId}/${crypto.randomUUID()}.${extension}`

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, sending, { contentType: typeOf(sending), cacheControl: FOREVER })
  if (error) throw new Error(error.message)

  try {
    return unwrap(await supabase.rpc('kobblon_upload', {
      kind: video ? 'clip' : 'shot',
      path,
      title: input.title?.trim() || null,
      seconds: Math.round(input.seconds ?? 0),
    })) as string
  } catch (err) {
    /* The row refused, so the file is litter in a bucket Kobblon pays
       for. Same tidy-up `makeSticker` does. */
    await supabase.storage.from(bucket).remove([path])
    throw err
  }
}

// ------------------------------------------------------- the body somebody has

/**
 * Which bundle fills each of somebody's six limbs.
 *
 * **Asked of the server every time, and never worked out here.** What a
 * person is wearing is public and any page can read `avatar_worn`; what
 * they are *allowed* to be wearing is a different question, and it is
 * the one the renderer needs. A limb can be taken down, sold off, or
 * belong to a bundle that was pulled back in, and every one of those
 * leaves a worn row that looks perfectly fine and must not be drawn.
 *
 * Null on any trouble rather than a throw, because the rig already falls
 * back to Kobbert for a slot it has no answer for. A body that is not
 * the one somebody chose is a bad day; a page that will not render
 * because a lookup failed is a worse one.
 */
export async function getBody(
  who: string,
): Promise<Partial<Record<string, string>> | null> {
  try {
    const rows = unwrap(
      await supabase.rpc('body_of', { who }),
    ) as { slot: string; bundle_key: string }[] | null
    if (!rows?.length) return null
    const out: Record<string, string> = {}
    for (const row of rows) out[row.slot] = row.bundle_key
    return out
  } catch {
    /* Including the window before the migration is run, where the
       function does not exist yet and every avatar would otherwise
       stop drawing. Kobbert is the honest answer then. */
    return null
  }
}
