import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/lib/supabase'
import { unreadMail, klubOffers, myKlub, betaState, type MyKlub } from '@/lib/api'
import { cn } from '@/lib/cn'
import { chromeNav, outNav, sideNav, topNav } from './nav'
import { profileLink } from '@/lib/links'
import { Button } from '@/components/ui/Button'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { useWide } from '@/hooks/useWidth'

/** Pending friend requests waiting on an answer from this person. */
export function useFriendRequestCount() {
  const { profile } = useAuth()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!profile) return
    let active = true

    const load = async () => {
      const { count: n } = await supabase
        .from('friendships')
        .select('id', { count: 'exact', head: true })
        .eq('addressee_id', profile.id)
        .eq('status', 'pending')
      if (active) setCount(n ?? 0)
    }
    load()

    const channel = supabase
      .channel(`friendships:${profile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${profile.id}` },
        load)
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [profile])

  return count
}

/** Unread post from Kobblon, which is counted apart from the bell. */
export function useMailCount() {
  const { profile } = useAuth()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!profile) return
    let active = true

    const load = async () => {
      const waiting = await unreadMail().catch(() => 0)
      if (active) setCount(waiting)
    }
    load()

    const channel = supabase
      .channel(`sidebar-mail:${profile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'mail', filter: `user_id=eq.${profile.id}` },
        load)
      .subscribe()

    window.addEventListener('kobblon:mail', load)

    return () => {
      active = false
      window.removeEventListener('kobblon:mail', load)
      supabase.removeChannel(channel)
    }
  }, [profile])

  return count
}


/**
 * Klub Kobblon, offered in the rail.
 *
 * The one card in a rail of rows, because it is the one thing here that is
 * not a place you already have - it is an offer, and an offer that looks
 * like a navigation row is an offer nobody reads.
 *
 * It says what is true for whoever is reading it: the free year while that
 * window is open, the date yours runs to once you have one, and the plain
 * offer the rest of the time. All three come from the server - `my_klub`
 * decides whether an offer is open to this account, never this card.
 */
function KlubCard({ onNavigate }: { onNavigate?: () => void }) {
  const { profile } = useAuth()
  const [mine, setMine] = useState<MyKlub | null>(null)
  const [free, setFree] = useState<string | null>(null)

  useEffect(() => {
    let wanted = true
    void (async () => {
      /* A visitor has no membership to read, so the card asks the offers
         table instead and says what is on. */
      if (!profile) {
        const open = await klubOffers().catch(() => [])
        const now = Date.now()
        const one = open.find((o) => (
          o.wants === 'fresh' && now >= Date.parse(o.opens) && now < Date.parse(o.closes)
        ))
        if (wanted) setFree(one ? `${one.months} months free` : null)
        return
      }
      const here = await myKlub().catch(() => null)
      if (wanted) setMine(here)
    })()
    return () => { wanted = false }
  }, [profile?.id])

  const running = mine && mine.tier !== 'none'
  const offered = (mine?.offers ?? []).length > 0

  return (
    <NavLink
      to="/klub"
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'relative mt-4 block overflow-hidden rounded-xl border-2 p-3.5 transition-colors',
          isActive
            ? 'border-onbrand/40'
            : 'border-onbrand/15 hover:border-onbrand/35',
        )
      }
    >
      {/* Staw's waves behind it, so the one card in a rail of rows looks
          like the offer it is rather than a row with a border on it. */}
      <img
        src="/brand/waves.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 to-black/20"
      />
      <span className="relative block">
      <Icon name="klub-badge" className="h-6 w-6" />
      <p className="mt-2 text-sm font-extrabold leading-snug text-on-art">
        {running
          ? 'You are in Klub Kobblon.'
          : 'More of Kobblon, for less. Join Klub Kobblon.'}
      </p>
      <p className="mt-1 text-xs leading-snug text-on-art/70">
        {running
          ? (mine!.tier === 'life'
            ? 'For life.'
            : `Runs to ${new Date(mine!.until!).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.`)
          : offered
            ? 'Your free year is waiting.'
            : free ?? 'A hard hat by your name, and the run of the Klub.'}
      </p>
      <p className="mt-2 text-xs font-bold text-on-art underline underline-offset-2">
        {running ? 'See the Klub' : 'Take a look'}
      </p>
      </span>
    </NavLink>
  )
}

/**
 * Which betas this account is inside, for the slots that only exist while
 * one runs.
 *
 * Asked once, and asked of the database rather than worked out here: the
 * Launcher and the Workspace ask the same function, so a person who has
 * stickers in one window has them in all three. A half picked in a bundle
 * is a different half in every bundle.
 */
const WATCHED = ['stickers']

function useBetas() {
  const { profile } = useAuth()
  const [inside, setInside] = useState<string[]>([])

  useEffect(() => {
    if (!profile) { setInside([]); return }
    let live = true
    void Promise.all(WATCHED.map(async (name) => {
      const state = await betaState(name)
      return state?.in_it ? name : null
    })).then((all) => {
      if (live) setInside(all.filter((one): one is string => !!one))
    })
    return () => { live = false }
  }, [profile?.id])

  return inside
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { profile } = useAuth()
  const requests = useFriendRequestCount()
  const post = useMailCount()
  const betas = useBetas()

  return (
    <div className="flex h-full flex-col border-r border-onbrand/10 bg-chrome">
      <nav className="flex-1 space-y-1.5 overflow-y-auto p-3 pt-4 kob-scroll" aria-label="Main">
        {/*
          * Without an account, the rows that need one are not drawn. What
          * is left is what a visitor can actually open, and the foot of
          * the rail offers the account instead of pretending they have
          * one.
          */}
        {sideNav
          .filter((item) => profile || !item.needsAccount)
          /* A beta's slot is only drawn for the accounts it is open to.
             The page refuses the rest on its own; this is so the other
             half is not shown a door that will not open. */
          .filter((item) => !item.beta || betas.includes(item.beta))
          .map((item) => {
          // Profile only makes sense once we know whose it is.
          const to = item.to === '/profile'
            ? (profile ? profileLink(profile) : '/login')
            : item.to
          const badge = item.badge === 'friends' ? requests
            : item.badge === 'mail' ? post
            : 0

          return (
            <NavLink
              key={item.to}
              to={to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-sm font-bold transition-colors',
                  isActive
                    ? 'bg-pick text-pick-on'
                    : 'text-onbrand/75 hover:bg-onbrand/10 hover:text-onbrand',
                )
              }
            >
              <Glyph icon={item.icon} name={item.ours} className="w-5 text-lede" />
              <span className="flex-1">{item.label}</span>
              {badge > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-onbrand px-1.5 text-mini font-extrabold text-brand-deep">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </NavLink>
          )
        })}

        {/* In the top bar on a big screen, nowhere at all on a phone
            until now. Drawn here only below `lg`, so it is never two
            doors to the same page on one screen. */}
        <div className="space-y-1.5 lg:hidden">
          {chromeNav
            .filter((item) => profile || !item.needsAccount)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-sm font-bold transition-colors',
                    isActive
                      ? 'bg-pick text-pick-on'
                      : 'text-onbrand/75 hover:bg-onbrand/10 hover:text-onbrand',
                  )
                }
              >
                <Glyph icon={item.icon} name={item.ours} className="w-5 text-lede" />
                <span className="flex-1">{item.label}</span>
              </NavLink>
            ))}
        </div>

        {/*
          * The sections bar lives across the top and is hidden on a phone,
          * so without this the drawer is half a menu there: Communities and
          * the Catalog had no way in at all on a phone that was not the
          * search field. It is a second group rather than more rows, because
          * the rail is yours and these are the platform's, and running them
          * together is how the two menus stopped meaning anything distinct.
          */}
        <p className="px-3.5 pb-1 pt-4 font-display text-tiny font-extrabold uppercase tracking-[0.2em] text-onbrand/40 lg:hidden">
          Browse
        </p>
        <div className="space-y-1.5 lg:hidden">
          {topNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-sm font-bold transition-colors',
                  isActive
                    ? 'bg-pick text-pick-on'
                    : 'text-onbrand/75 hover:bg-onbrand/10 hover:text-onbrand',
                )
              }
            >
              <Glyph icon={item.icon} name={item.ours} className="w-5 text-lede" />
              <span className="flex-1">{item.label}</span>
            </NavLink>
          ))}
        </div>

        <KlubCard onNavigate={onNavigate} />

        <p className="px-3.5 pb-1 pt-5 font-display text-tiny font-extrabold uppercase tracking-[0.2em] text-onbrand/40">
          At Kobblon
        </p>
        <div className="space-y-0.5">
          {outNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3.5 rounded-xl px-3.5 py-2 text-note font-bold transition-colors',
                  isActive
                    ? 'bg-onbrand/15 text-onbrand'
                    : 'text-onbrand/55 hover:bg-onbrand/10 hover:text-onbrand',
                )
              }
            >
              <Glyph icon={item.icon} className="w-5 text-note" />
              <span className="flex-1">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {!profile && (
        /*
          * The way in, at the foot of the rail where the person's own card
          * sits once there is one. A visitor used to get a rail of five
          * rows that each threw them at this screen; now it is offered
          * once, as itself.
          */
        <div className="border-t border-onbrand/10 p-3">
          <Button to="/signup" variant="yes" className="w-full" onClick={onNavigate}>
            Make an account
          </Button>
          <Button to="/login" variant="ghost" className="mt-2 w-full" onClick={onNavigate}>
            Log in
          </Button>
        </div>
      )}

      {profile && (
        <NavLink
          to={profileLink(profile)}
          onClick={onNavigate}
          className="flex items-center gap-3 border-t border-onbrand/10 p-3 transition-colors hover:bg-onbrand/10"
        >
          <span className="relative">
            <PersonAvatar person={profile} size="sm" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-onbrand">{profile.display_name}</span>
            <span className="block truncate text-xs text-onbrand/50">@{profile.username}</span>
          </span>
        </NavLink>
      )}
    </div>
  )
}

export function AppSidebar() {
  /*
   * Not mounted below `lg`, rather than mounted and hidden.
   *
   * `hidden lg:block` stopped it being painted on a phone and left it
   * running: the drawer draws this same component, so pressing the burger
   * put a second copy on the page, counting the same friend requests and
   * joining a channel the first copy was already in. Two of everything
   * behind one menu.
   */
  const wide = useWide()
  if (!wide) return null

  return (
    <aside
      className="fixed bottom-0 left-0 top-14 z-40 w-56 lg:block"
      aria-label="Sidebar"
    >
      <SidebarContent />
    </aside>
  )
}
