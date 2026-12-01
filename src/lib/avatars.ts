import { nicknameOf } from '@/hooks/useNicknames'
/*
 * There are no stock pictures any more, and that now includes guests.
 *
 * Eight Kobby pictures were handed out at random so that an account always
 * had something, and a ninth - `guest-avatar.png` - stood in for everybody
 * passing through. Both are gone for the same reason: a profile picture is a
 * shot of the person's own avatar, so a stock picture is not a fallback, it
 * is a different face sitting on their account until they notice. A guest
 * has a real avatar - white body, the guest shirt, trousers and cap - and
 * showing a stock face instead was showing somebody who does not exist.
 *
 * Nothing has one, `avatar_url` being empty is the ordinary state, and what
 * fills it is `useHeadshot`, which draws the avatar there and then.
 */

/**
 * The picture stored for somebody, if there is one.
 *
 * Null is not a gap to paper over here - `Avatar` takes that null and draws
 * the person instead, which is the whole of Staw's "if theres no pfp then
 * the avatar must render IMMEDIATELY".
 */
export function avatarOf(
  person?: { avatar_url?: string | null } | null,
): string | null {
  return person?.avatar_url || null
}

/**
 * Somebody who is not there any more.
 *
 * Two different things end up here and they look the same from outside: an
 * account on its way out, which carries `closed_at` and the two months
 * before the data actually goes, and one closed for good. The row is still
 * readable in both cases on purpose - Staw: an old friend in a list should
 * read "Account Deleted" with a picture that will not load, not vanish and
 * leave somebody wondering whether they were blocked.
 *
 * A warning and a suspension are not this. A suspended account looks
 * entirely normal to everybody else, which is the whole of the change to
 * `profiles_read` in migration 0267.
 */
export function isGone(
  person?: { closed_at?: string | null; is_banned?: boolean | null } | null,
): boolean {
  return !!person && (!!person.closed_at || !!person.is_banned)
}

/**
 * The name a closed account actually carries.
 *
 * Since 0331 `ban_account` and `admin_delete_account` rename the row to
 * `AccountDeleted<content_id>` - a real rename, the handle and the display
 * name both, kept in `former_*` so that lifting it gives them back. So the
 * name to print is the row's own name, and the words "Account Deleted" are
 * only a fallback for a row closed before that migration, which still
 * carries the real handle and must not have it printed.
 */
export function goneHandle(
  person?: { username?: string | null; display_name?: string | null } | null,
): string {
  const stored = person?.display_name || person?.username || ''
  return /^AccountDeleted/i.test(stored) ? stored : 'Account Deleted'
}

/** What to call them once there is nobody behind the name. */
export function nameOf(
  person?: {
    id?: string | null
    user_id?: string | null
    username?: string | null
    display_name?: string | null
    closed_at?: string | null
    is_banned?: boolean | null
  } | null,
  fallback = '?',
): string {
  if (isGone(person)) return goneHandle(person)
  /*
   * Your own name for them wins over theirs.
   *
   * Staw: a nickname "calls ur friend like that everywhere you are with
   * them". Everywhere is this function - it is what forty lists, rows and
   * rosters already call - so the nickname goes in here rather than into
   * forty call sites that would each have to remember.
   *
   * A closed account is deliberately above this: an account that is gone
   * reads "Account Deleted" even if you had a name for them, because what
   * that line is telling you is that there is nobody behind it any more.
   *
   * Rows name the person differently depending on which query built them -
   * `id` on a profile, `user_id` on a party member - so both are tried.
   * This reads the map rather than subscribing to it; a component that
   * must redraw when a nickname changes calls `useNickname` as well, which
   * is what `PersonAvatar`, the chat rows and the profile header do.
   */
  const mine = nicknameOf(person?.id ?? person?.user_id)
  return mine || person?.display_name || fallback
}
