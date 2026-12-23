import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AccountStatusCard } from '@/components/social/AccountStatusCard'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { accountStanding, acknowledgeStanding } from '@/lib/api'
import { supabase } from '@/lib/supabase'

/**
 * The card a decision puts in front of the account it was made about,
 * wherever that account happens to be standing.
 *
 * Staw drew it as a popup rather than a page: "this card appears everywhere
 * on the logged in pages (+forum)". So it is one mount beside the router
 * rather than a screen each side of the site swaps in, which is what it was
 * - `Locked` stood in for the whole of `AppShell`'s outlet and the forum,
 * which is half the site, never saw it at all.
 *
 * The three states differ in what is behind the card, and in nothing else:
 *
 *   warned     the rest of the site is untouched, but Worlds are not: since
 *              0420 `may_play` refuses to let an unanswered warning into
 *              one. The card is over the site until they say they have
 *              read it, and then it is gone and they carry on.
 *   suspended  the page behind is blank - the bar and the rail stay, so they
 *              can see where they are - until the time on it is spent and
 *              the same box lets them back.
 *   banned     the same blank, no box, and the way out is the one thing a
 *              closed account can still do: sign out.
 *
 * A feature block ('limited') is the fourth, and it is here too now -
 * Staw was still seeing the old card on Home and asked for every one of
 * them to come through this. It leaves the account working and there is
 * nothing to press on it, so it is the one that can be closed: a notice,
 * not a gate. "Got it" is written down where the other three are, on
 * `violations.acknowledged_at` (0332), and not in this browser - a
 * decision about an account is not a per-browser fact, and remembering
 * it here would show the card again on their phone as though they had
 * never read it. The block itself stays on; it is the card that stops.
 */

/**
 * The pages a decision must not close, and so the pages the card stands
 * aside for: its own four doors all land on one of them. The appeal, the
 * record, support and the rules are the only things somebody has left, and
 * a modal over the appeal form is the same as having no appeal.
 */
const SPARED = [
  '/standing', '/support', '/guidelines', '/policies', '/terms', '/privacy',
  '/login', '/signup', '/creator/sign-in', '/launcher/sign-in',
]

export const sparedFromStanding = (path: string) =>
  SPARED.some((one) => path.startsWith(one))

/**
 * Whether the page behind the card is blank.
 *
 * Read off the profile row rather than the standing call, because it has to
 * be known on the same render as the page it is replacing - waiting for an
 * RPC would show one frame of somebody's Home before taking it away.
 */
export const standingShuts = (
  profile: { is_suspended?: boolean | null; is_banned?: boolean | null } | null | undefined,
  path: string,
) => (!!profile?.is_suspended || !!profile?.is_banned) && !sparedFromStanding(path)

/*
 * The second place a dismissed notice is written down.
 *
 * The first is the row: `violations.acknowledged_at`, set by
 * `acknowledge_my_standing` (0332), which is where it belongs and is why
 * reading a notice on the laptop counts on the phone. This is the net
 * under that, and it exists because the failure it covers is the one
 * Staw actually saw - press Got it, refresh, the card is back - which is
 * what happens if the write did not land for any reason at all: the RPC
 * erroring, the tab closing mid-call, a copy of the function that does
 * not know about feature blocks yet.
 *
 * What it is allowed to do is deliberately one-sided. It can only ever
 * hide a card the server has already said is a notice and nothing else -
 * a restriction, which shuts nothing and asks nothing. It can never hide
 * a warning, a suspension or a closure, and it can never show anything.
 * So the worst it can do is let somebody off reading a notice twice on
 * one machine, and the server stays the record.
 */
const READ = 'kob.notices-read'

const noticesRead = (): string[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(READ) ?? '[]')
    return Array.isArray(raw) ? raw.map(String) : []
  } catch {
    return []
  }
}

const rememberNoticeRead = (id: string | number | null | undefined) => {
  if (id === null || id === undefined) return
  try {
    localStorage.setItem(READ, JSON.stringify([...new Set([...noticesRead(), String(id)])].slice(-40)))
  } catch {
    /* A browser with storage switched off keeps the row and nothing else. */
  }
}

export function StandingGate() {
  const { session, profile, signOut, refreshProfile } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const say = useToast()
  const [sending, setSending] = useState(false)
  const [answered, setAnswered] = useState(false)

  /*
   * Asked once per account, and asked again when the row changes under it:
   * a moderator lifting a suspension writes `is_suspended`, and the card
   * has to go without a reload. Nothing is asked at all with nobody signed
   * in, which is every page a visitor sees.
   */
  const standing = useAsync(
    async () => (session ? accountStanding() : null),
    [session?.user?.id, profile?.is_suspended, profile?.is_banned],
  )

  /*
   * And asked again the moment a decision is made, rather than the next
   * time the page is loaded.
   *
   * Staw: "i want that restrictions, warnings, account suspension, bans,
   * etc to be instant, like when it happens it appears instantly on your
   * page". Both tables this reads are already in the realtime publication
   * - `violations` since 0315, `profiles` long before - so there is
   * nothing to add on the database side, only somebody listening.
   *
   * Two subscriptions and not one, because the two halves of a decision
   * land in different places: the row explaining it goes into
   * `violations`, and the flags that blank the page behind the card go
   * onto the profile. A ban writes both; a warning writes only the first;
   * a moderator lifting a suspension writes only the second. Listening to
   * either alone leaves one of those three silent until a reload.
   *
   * `refreshProfile` first and the standing after it, because
   * `standingShuts` reads the profile and the card reads the standing,
   * and the order stops a frame where the card is up over a page that is
   * still showing.
   */
  const token = session?.access_token
  const again = useRef<() => void>(() => {})
  again.current = () => {
    setAnswered(false)
    void refreshProfile().finally(() => standing.reload())
  }

  useEffect(() => {
    const me = session?.user?.id
    if (!me) return
    /*
     * The socket is told who it is before it asks for anything.
     *
     * `postgres_changes` is filtered by the same row-level policies as a
     * read, so a socket that connected before the session was restored
     * subscribes successfully and is then sent nothing at all - the one
     * failure that looks exactly like "no decision has been made". The
     * token is pushed in here rather than waited for, and the effect
     * runs again when it changes.
     */
    if (token) void supabase.realtime.setAuth(token)
    const channel = supabase
      .channel(`standing:${me}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'violations', filter: `user_id=eq.${me}` },
        () => again.current(),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${me}` },
        () => again.current(),
      )
      .subscribe()

    /*
     * And the net under it. A socket can be asleep, dropped or behind a
     * network that ate the frame, and the symptom of each is the same:
     * somebody looking at a page that is out of date about their own
     * account. Coming back to the tab asks once. Not a poll - nothing
     * happens while the tab is in front of them, because the socket is
     * the thing that is meant to work and this only covers it being
     * away.
     */
    const woke = () => { if (document.visibilityState === 'visible') again.current() }
    document.addEventListener('visibilitychange', woke)
    window.addEventListener('online', woke)

    return () => {
      document.removeEventListener('visibilitychange', woke)
      window.removeEventListener('online', woke)
      void supabase.removeChannel(channel)
    }
  }, [session?.user?.id, token])

  const one = standing.data
  /* The only one that can be closed: it shuts nothing and asks nothing. */
  const closeable = one?.level === 'limited'
  /* And once it has been read it is read, on every device, for good. */
  const shows = !!one && one.level !== 'clear'
    && !(closeable && (one.acknowledged || noticesRead().includes(String(one.violation_id))))

  if (!shows || answered || sparedFromStanding(location.pathname)) return null

  const answer = async () => {
    setSending(true)
    try {
      const what = await acknowledgeStanding()
      /*
       * 'nothing' counts as done for a restriction. It is what the server
       * says when there was no open row to mark, which on this card means
       * somebody else already marked it or 0332 is not applied yet -
       * neither is a reason to keep showing a notice to somebody who has
       * just pressed Got it.
       */
      if (what === 'back' || what === 'warning_cleared' || what === 'noted'
        || (closeable && what === 'nothing')) {
        /*
         * Hidden now, and then asked again rather than taken on trust.
         * The hide is this browser's word for it and the reload is the
         * row's; if the row disagrees - nothing was written down, so the
         * card is owed again on the next page - the next answer comes
         * from the server and not from this flag.
         */
        setAnswered(true)
        if (closeable) rememberNoticeRead(one.violation_id)
        standing.reload()
        if (what === 'back') say('Welcome back. Keep it clean.', 'success')
        else if (what === 'warning_cleared') say('Noted. Keep it clean.', 'success')
        /*
         * The row the rest of the page reads has changed, and a suspension
         * coming off changes what every other page may do. Reloaded rather
         * than patched in place, because that is one truth instead of two.
         */
        if (what === 'back') window.location.reload()
        return
      }
      say('That did not go through.', 'error')
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not go through.', 'error')
    }
    setSending(false)
  }

  return (
    <div
      /*
         Centred, and standing up rather than lying down. It was pinned to
         the top of the window at the width of a page column, which put a
         short card in the corner of a big screen reading as a banner that
         had slipped. A decision about somebody's account is the only thing
         on the screen while it is up, so it sits in the middle of it and it
         is the shape of a card: narrow, tall, one button.
       */
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/80 p-4 py-6 backdrop-blur-sm kob-scroll"
      role="dialog"
      aria-modal="true"
      aria-label={one.headline}
    >
      <AccountStatusCard
        className="my-auto flex w-full max-w-[27rem] animate-pop-in flex-col sm:min-h-[26rem]"
        standing={one}
        busy={sending}
        onAcknowledge={one.can_acknowledge ? () => void answer() : undefined}
        /* Read once and it stays read, on the row rather than in this
           browser. The restriction itself stays on; the card stops. */
        onClose={closeable ? () => void answer() : undefined}
        /* The only thing a closed account can still do, and without it the
           card was a room with no door. */
        onSignOut={one.level === 'banned' ? () => void signOut() : undefined}
        /* The doors stay inside the site: an href here would be a whole
           page load, and on a static host that is a round trip through the
           404 fallback for a link two components away. */
        onOpen={(href) => navigate(href)}
      />
    </div>
  )
}
