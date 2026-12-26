import { Suspense, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Shutters } from '@/components/layout/Shutters'
import { AppShell } from '@/components/layout/AppShell'
import { Boundary } from '@/components/layout/Boundary'
import { lazyPage } from '@/lib/lazyPage'
import { StandingGate } from '@/components/social/StandingGate'
import { CommunityShell } from '@/components/community/CommunityShell'
import { ToastProvider } from '@/components/ui/Toast'
import { PartyProvider } from '@/hooks/useParty'
import { TitleTips } from '@/components/ui/TitleTips'
import { ScrollToTop } from '@/components/layout/ScrollToTop'
import { AuthProvider, useAuth } from '@/hooks/useAuth'
import { TextSizeProvider } from '@/hooks/useTextSize'
import { ThemeProvider } from '@/hooks/useTheme'
import { AppearanceProvider } from '@/hooks/useAppearance'
import { ClaimAppearance } from '@/components/brand/ClaimAppearance'
import { LoadingScreen } from '@/components/ui/Loading'
import { bootIsUp, holdBoot, releaseBoot } from '@/lib/boot'
import Landing from '@/pages/Landing'
import Auth from '@/pages/Auth'
import Home from '@/pages/Home'
import Discover from '@/pages/Discover'
import NotFound from '@/pages/NotFound'

// Everything behind the front door loads on demand.
const CreateHub = lazyPage(() => import('@/pages/CreateHub'))
const AssetPage = lazyPage(() => import('@/pages/AssetPage'))
const CreateOverview = lazyPage(() => import('@/pages/CreateHub').then((m) => ({ default: m.CreateOverview })))
const CreateWorld = lazyPage(() => import('@/pages/CreateWorld'))
const CreateWorlds = lazyPage(() => import('@/pages/CreateHub').then((m) => ({ default: m.CreateWorlds })))
const CreateUploads = lazyPage(() => import('@/pages/CreateUploads'))
const CreateMarketplace = lazyPage(() => import('@/pages/CreateHub').then((m) => ({ default: m.CreateMarketplace })))
const CreateInventory = lazyPage(() => import('@/pages/CreateHub').then((m) => ({ default: m.CreateInventory })))
const CreateAnalytics = lazyPage(() => import('@/pages/CreateHub').then((m) => ({ default: m.CreateAnalytics })))
const EventPage = lazyPage(() => import('@/pages/EventPage'))
const ThingPage = lazyPage(() => import('@/pages/ThingPage'))
const HomeAll = lazyPage(() => import('@/pages/HomeAll'))
const ClipPage = lazyPage(() => import('@/pages/ClipPage'))
const People = lazyPage(() => import('@/pages/People'))
const Communities = lazyPage(() => import('@/pages/Communities'))
const CommunityPage = lazyPage(() => import('@/pages/CommunityPage'))
const CreateAds = lazyPage(() => import('@/pages/CreateAds'))
const ConfigureCommunity = lazyPage(() => import('@/pages/ConfigureCommunity'))
const Terms = lazyPage(() => import('@/pages/Policies').then((m) => ({ default: m.Terms })))
const Guidelines = lazyPage(() => import('@/pages/Policies').then((m) => ({ default: m.Guidelines })))
const Privacy = lazyPage(() => import('@/pages/Policies').then((m) => ({ default: m.Privacy })))
const PolicyHub = lazyPage(() => import('@/pages/Policies'))
const PolicyPage = lazyPage(() => import('@/pages/Policies').then((m) => ({ default: m.PolicyPage })))
const Standing = lazyPage(() => import('@/pages/Standing'))
const StandingItem = lazyPage(() => import('@/pages/StandingItem'))
const Inbox = lazyPage(() => import('@/pages/Inbox'))
const Support = lazyPage(() => import('@/pages/Support'))
const HelpPage = lazyPage(() => import('@/pages/Support').then((m) => ({ default: m.HelpPage })))
const Tickets = lazyPage(() => import('@/pages/Support').then((m) => ({ default: m.Tickets })))
const OldTicket = lazyPage(() => import('@/pages/Support').then((m) => ({ default: m.OldTicket })))
const Download = lazyPage(() => import('@/pages/Download'))
/* The design system, at its own address: every token and every shared
   component, with no account and no database behind it. */
const StyleGuide = lazyPage(() => import('@/pages/StyleGuide'))
const Forum = lazyPage(() => import('@/pages/Forum'))
const ForumCategory = lazyPage(() => import('@/pages/Forum').then((m) => ({ default: m.ForumCategory })))
const ForumMine = lazyPage(() => import('@/pages/Forum').then((m) => ({ default: m.ForumMine })))
const ForumSearch = lazyPage(() => import('@/pages/Forum').then((m) => ({ default: m.ForumSearch })))
const ForumTopicPage = lazyPage(() => import('@/pages/Forum').then((m) => ({ default: m.ForumTopicPage })))
const ForumNew = lazyPage(() => import('@/pages/Forum').then((m) => ({ default: m.ForumNew })))
const ForumProfile = lazyPage(() => import('@/pages/ForumProfile'))
const About = lazyPage(() => import('@/pages/About'))
/* The three Inside Kobblon pages: one each for the three things being here
   actually is - you are safe, there is somewhere to go, and what you make is
   worth something. */
const InsideSafety = lazyPage(() => import('@/pages/inside/Safety'))
const InsidePlayers = lazyPage(() => import('@/pages/inside/Players'))
const InsideEconomy = lazyPage(() => import('@/pages/inside/Economy'))
const AppSignIn = lazyPage(() => import('@/pages/AppSignIn'))
const WorldPage = lazyPage(() => import('@/pages/WorldPage'))
const Friends = lazyPage(() => import('@/pages/Friends'))
const Library = lazyPage(() => import('@/pages/Library'))
const Flicks = lazyPage(() => import('@/pages/Flicks'))
const Catalog = lazyPage(() => import('@/pages/Catalog'))
const CreateAvatarItems = lazyPage(() => import('@/pages/CreateAvatarItems'))
const Brix = lazyPage(() => import('@/pages/Brix'))
const Klub = lazyPage(() => import('@/pages/Klub'))
const KlubPay = lazyPage(() => import('@/pages/KlubPay'))
const DiscordJump = lazyPage(() => import('@/pages/DiscordJump'))
const BrixCodes = lazyPage(() => import('@/pages/BrixCodes'))
const Leaderboards = lazyPage(() => import('@/pages/Leaderboards'))
/* Brixback: the year, looked back at. Its own room, outside the shell -
   it is full screen and the chrome would be a frame round a story. */
const Brixback = lazyPage(() => import('@/pages/Brixback'))
const Profile = lazyPage(() => import('@/pages/Profile'))
const Settings = lazyPage(() => import('@/pages/Settings'))
const Staff = lazyPage(() => import('@/pages/Staff'))
const CatalogItem = lazyPage(() => import('@/pages/CatalogItem'))
const OutfitPage = lazyPage(() => import('@/pages/OutfitPage'))
const MyAvatar = lazyPage(() => import('@/pages/MyAvatar'))

/*
 * The one wait the whole site shows.
 *
 * While the document's own mark is still up - which is every cold load,
 * every reload, and the whole of reading the session - this draws nothing
 * and holds that mark instead. Drawing a second reveal over the first is
 * what restarted the film a fifth of the way in. See `lib/boot`.
 *
 * Once the mark is gone, a wait is an ordinary wait inside the site, so it
 * gets `LoadingScreen` - quietly, because a chunk that arrives in two
 * hundred milliseconds should not flash a four-second reveal at anybody.
 */
/**
 * The boundary, told where it is.
 *
 * A page that throws used to leave the apology screen up until somebody
 * reloaded, because the boundary had nothing to tell it the address had
 * changed. It does now, so pressing anything in the shell gives the next
 * page a clean go.
 */
function PageBoundary({ children }: { children: ReactNode }) {
  const where = useLocation()
  return <Boundary resetKey={where.pathname}>{children}</Boundary>
}

function Booting() {
  const [underTheMark] = useState(bootIsUp)

  useEffect(() => {
    if (!underTheMark) return
    holdBoot()
    return releaseBoot
  }, [underTheMark])

  if (underTheMark) return <div className="min-h-dvh bg-ink" />
  return <LoadingScreen quiet />
}

/** Signed-out visitors get the landing page rather than a bounce to a form. */
function RequireAuth() {
  const { session, loading } = useAuth()
  const where = useLocation()
  if (loading) return <Booting />
  if (session) return <Outlet />
  /*
   * To the login screen, carrying where they were going.
   *
   * This used to throw them at the landing page: somebody who followed a
   * real link to their standing, their inbox or a shared Home address was
   * put on the front door with no word about why and nothing to press to
   * get back. The address goes along as `next` and the login page sends
   * them on once they are in.
   */
  const asked = `${where.pathname}${where.search}`
  return <Navigate to={`/login?next=${encodeURIComponent(asked)}`} replace />
}

function RootRoute() {
  const { session, loading } = useAuth()
  if (loading) return <Booting />
  return session ? <Navigate to="/home" replace /> : <Landing />
}

export default function App() {
  /*
   * The document holds its own mark until here: an effect runs once React
   * has actually put something on screen. If what React put on screen is
   * itself a wait, `Booting` has taken a hold of its own by now - a child's
   * effects run before its parent's - and the mark stays up. See
   * `lib/boot`.
   */
  useEffect(releaseBoot, [])

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      {/* Inside the router and above everything else: a page opened from a
          link starts at the top of itself, which the browser does for a
          document load and a router does not. */}
      <ScrollToTop />
      <ThemeProvider>
      <TextSizeProvider>
      <AuthProvider>
        <AppearanceProvider>
        <ToastProvider>
        <PartyProvider>
          {/* The one appearance that is being given away, offered once. It
              is mounted here rather than on a page because it is about the
              account and not about where somebody happens to be. */}
          <ClaimAppearance />
          {/*
            * A warning, a suspension or a closure, in front of whatever
            * page somebody is on. Beside the router rather than inside one
            * side's shell, because Staw asked for it "everywhere on the
            * logged in pages (+forum)" and the forum wears its own chrome:
            * mounted in `AppShell` it would have missed half the site.
            */}
          <StandingGate />
          {/* Every plain `title` on the page draws our bubble instead of the
              browser's grey box. One layer rather than a wrapper per tip. */}
          <TitleTips />
          {/* A page that will not draw says so, rather than leaving a blank
              rectangle with nothing to press. */}
          <PageBoundary>
          <Suspense fallback={<Booting />}>
            {/* In front of the whole router: while the shutters are down
                there is one page, and admins walk past it. */}
            <Shutters>
            <Routes>
              <Route path="/terms" element={<Terms />} />
              <Route path="/guidelines" element={<Guidelines />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/about" element={<About />} />
              <Route path="/about/safety" element={<InsideSafety />} />
              <Route path="/about/players" element={<InsidePlayers />} />
              <Route path="/about/economy" element={<InsideEconomy />} />
              <Route path="/policies" element={<PolicyHub />} />
              <Route path="/download" element={<Download />} />
              {/* The Inner Stock page is gone - Staw, cutting the corporate
                  side of At Kobblon. The old address lands on What is
                  Kobblon rather than on nothing. */}
              <Route path="/inner-stock" element={<Navigate to="/about" replace />} />
              <Route path="/style" element={<StyleGuide />} />
              {/* The forum is an At Kobblon page: readable by anybody,
                  writable by anybody signed in. The order matters - /new
                  before nothing else could claim it, and the two prefixed
                  routes so a category named "t" could never be a topic. */}
              {/*
                * Support is an At Kobblon page and takes no account at
                * all.
                *
                * Staw: "the support page can become an at kobblon page and
                * even ppl who arent logged in can make tickets". That is
                * the only honest arrangement for it - somebody locked out
                * of their account cannot sign in to say so, and a company
                * writing about a partnership has no account to sign in
                * with. `open_ticket` takes an anonymous caller since 0293
                * and insists on an email address instead, because without
                * one the ticket has nowhere to be answered.
                *
                * It sits outside `AppShell` because it wears that side's
                * chrome: nested, it would draw this side's bar and foot
                * underneath the app's, which is two of each. Standing went
                * the other way, into `AppShell` below.
                */}
              <Route path="/support" element={<Support />} />
              {/* Before `:id`, which would otherwise swallow it: `h` is not
                  a number, so the ticket route would read it as ticket NaN
                  and open the list with nothing on top. */}
              <Route path="/support/h/:slug" element={<HelpPage />} />
              {/*
               * Writing to a person is its own page now. Staw: "for
               * support we need multiple pages: one thats like a help
               * center with docs and the second one for tickets".
               */}
              <Route path="/support/tickets" element={<Tickets />} />
              <Route path="/support/tickets/:id" element={<Tickets />} />
              {/*
               * The old address for a ticket, which is in every reply
               * email already sent. It keeps working and lands on the new
               * one rather than on a page that no longer holds tickets.
               */}
              <Route path="/support/:id" element={<OldTicket />} />

              <Route path="/forum" element={<Forum />} />
              <Route path="/forum/new" element={<ForumNew />} />
              <Route path="/forum/c/:slug" element={<ForumCategory />} />
              <Route path="/forum/search" element={<ForumSearch />} />
              <Route path="/forum/mine" element={<ForumMine />} />
              <Route path="/forum/t/:id" element={<ForumTopicPage />} />
              {/*
               * Somebody, on the forum. A page of its own rather than a
               * band on the Kobblon profile: Staw asked for it to be "a
               * bit more professioanl", which means it shows what a
               * stranger reading a thread wants and not the rest.
               */}
              <Route path="/forum/u/:username" element={<ForumProfile />} />
              {/* Where a Kobblon application sends somebody to sign in. Named
                  one at a time rather than by pattern: /anything/sign-in
                  should be nothing, not a sign-in page for an app that does
                  not exist. Outside the app shell, because this is a step in
                  somebody else's flow rather than a page of the website. */}
              <Route path="/creator/sign-in" element={<AppSignIn />} />
              <Route path="/launcher/sign-in" element={<AppSignIn />} />
              <Route path="/policies/:slug" element={<PolicyPage />} />

              <Route path="/login" element={<Auth mode="login" />} />
              <Route path="/signup" element={<Auth mode="signup" />} />

              {/* the side of the site anyone can read without an account */}
              {/*
               * The front door carries its own chrome now.
               *
               * It is an At Kobblon page since round 432, so `AboutShell`
               * gives it the ribbon, the foot and the cookie card -
               * and inside `PublicLayout` it was getting a second bar
               * above the ribbon, with its own Log in and Sign up. Staw
               * saw two bars stacked on the live site.
               */}
              <Route path="/" element={<RootRoute />} />

              {/*
                * Brixback is the whole window.
                *
                * Staw: "i want that the brixback be fullscreen instead
                * of having the topbar/sidebar, footer, etc". Inside
                * `AppShell` it drew the bar, the rail and the foot
                * behind its own fixed room, which is chrome you cannot
                * reach sitting under a thing that covers it. So it is
                * signed-in and outside the shell, like the sign-in
                * pages an application sends people to.
                */}
              <Route element={<RequireAuth />}>
                <Route path="/brixback" element={<Brixback />} />
              </Route>

              <Route element={<AppShell />}>
                {/*
                  * Account standing is one account's own record - the bar,
                  * the history, every appeal - so it is a signed-in page
                  * and lives behind the rail with the rest of the account.
                  * `AppShell`'s own list of pages a suspension must not
                  * close already names it.
                  */}
                {/* Klub Kobblon is read by anybody - a visitor has to be
                    able to see what the membership is before they make an
                    account to take it. */}
                <Route path="/klub" element={<Klub />} />
                <Route path="/klub/pay/:plan" element={<KlubPay />} />

                <Route element={<RequireAuth />}>
                  <Route path="/standing" element={<Standing />} />
                  <Route path="/standing/:id" element={<StandingItem />} />
                </Route>
                {/* open to guests so a shared link works logged out */}
                <Route path="/discover" element={<Discover />} />
                {/* A World is readable by anybody; playing it needs the
                    Launcher. Not /e/, which community events already own. */}
                <Route path="/clips/:id" element={<ClipPage />} />
                <Route path="/clips/:id/:slug" element={<ClipPage />} />
                <Route path="/worlds/:id" element={<WorldPage />} />
                <Route path="/worlds/:id/:slug" element={<WorldPage />} />
                <Route path="/create" element={<CreateHub />}>
                  <Route index element={<CreateOverview />} />
                  <Route path="worlds" element={<CreateWorlds />} />
                  {/* Create said /spaces for as long as Worlds were called
                      Spaces. Anything written down then still lands. */}
                  <Route path="spaces" element={<Navigate to="/create/worlds" replace />} />
                  <Route path="uploads" element={<CreateUploads />} />
                  <Route path="marketplace" element={<CreateMarketplace />} />
                  <Route path="inventory" element={<CreateInventory />} />
                  <Route path="analytics" element={<CreateAnalytics />} />
                  <Route path="ads" element={<CreateAds />} />
                  {/* Things to wear, which the Catalog sells. Before the
                      `:tag` route below, or a page called "avatar" would be
                      read as somebody's content number. */}
                  <Route path="avatar" element={<CreateAvatarItems />} />
                  {/* Setting a World up: the same job Creator does on the
                      desktop, through the same function. */}
                  <Route path="worlds/:id" element={<CreateWorld />} />
                  <Route path=":tag" element={<AssetPage />} />
                </Route>
                <Route path="/people" element={<People />} />
                <Route path="/d/:id" element={<DiscordJump />} />
                {/* The Catalog: anybody may look, account or not. */}
                <Route path="/catalog" element={<Catalog />} />
                {/* Before the `:tag` route, or an outfit's address is read
                    as an item's and looked up as one. */}
                <Route path="/catalog/outfit/:tag" element={<OutfitPage />} />
                <Route path="/catalog/:tag" element={<CatalogItem />} />
                {/* Style was the flat avatar and its shop. The Catalog
                    replaced both, and everything written down then - a link
                    somebody pasted, a bookmark - still lands. */}
                <Route path="/style" element={<Navigate to="/catalog" replace />} />
                <Route path="/style/:tag" element={<Navigate to="/catalog" replace />} />
                <Route element={<CommunityShell />}>
                  <Route path="/communities" element={<Communities />} />
                  <Route
                    path="/communities/new"
                    element={<Navigate to="/communities?new=1" replace />}
                  />
                  <Route path="/c/:id/:name" element={<CommunityPage />} />
                  <Route path="/c/:slug" element={<CommunityPage />} />
                </Route>
                {/* The numbered addresses are the real ones; the older
                    name-only forms still answer and redirect. */}
                <Route path="/u/:id/:name" element={<Profile />} />
                {/* Somebody's people, on the same page yours is on. */}
                <Route path="/u/:id/:name/friends" element={<Friends />} />
                <Route path="/u/:username" element={<Profile />} />
                {/* The 2D Spaces are gone. Their addresses land on the
                    Worlds that replaced them rather than nowhere. */}
                <Route path="/s/:id/:name" element={<Navigate to="/discover" replace />} />
                <Route path="/s/:id" element={<Navigate to="/discover" replace />} />
                {/* A badge and a gamepass each have their own page, at the
                    same number a script awards or checks them by. */}
                {/* One home shelf, all of it, with the way back on top. */}
                <Route path="/home/all/:what" element={<HomeAll />} />
                <Route path="/badge/:tag" element={<ThingPage />} />
                <Route path="/pass/:tag" element={<ThingPage />} />
                <Route path="/e/:id/:name" element={<EventPage />} />
                <Route path="/e/:id" element={<EventPage />} />

                <Route element={<RequireAuth />}>
                  <Route path="/home" element={<Home />} />
                  <Route element={<CommunityShell />}>
                    <Route path="/c/:slug/configure" element={<ConfigureCommunity />} />
                  </Route>
                  <Route path="/friends" element={<Friends />} />
                  {/*
                    * Transactions, which is what the page has always been
                    * called on the page itself. Staw: it "shouldnt even be
                    * brix but Transactions". The address said one thing and
                    * the heading said another.
                    *
                    * /brix still answers, and redirects. Somebody has it
                    * bookmarked, it has been pasted in chats, and a dead
                    * link is a worse greeting than an old name.
                    */}
                  <Route path="/transactions" element={<Brix />} />
                  <Route path="/transactions/codes" element={<BrixCodes />} />
                  <Route path="/brix" element={<Navigate to="/transactions" replace />} />
                  <Route path="/brix/codes" element={<Navigate to="/transactions/codes" replace />} />
                  {/* No Brix shop while there is no processor. Staw:
                      "disable the buy brix page we cant buy any yet so
                      hide this page from everyone". The page and its
                      prices are kept in the repository for the day the
                      till opens; nothing routes to them. */}
                  <Route path="/leaderboards" element={<Leaderboards />} />
                  <Route path="/library" element={<Library />} />
                  {/* Flicks, and one flick on its own. This was the
                      sticker feed; keeping a sticker moved to pressing
                      one somebody sent you, and the column turned out to
                      be the right shape for the pictures people take in
                      a World and never show anybody. */}
                  <Route path="/flicks" element={<Flicks />} />
                  <Route path="/flicks/:id" element={<Flicks />} />
                  {/* Your avatar is yours. Signed out there is nothing to
                      show but an empty face and an @ with no name after it,
                      which is how it looked before this moved in here. */}
                  <Route path="/avatar" element={<MyAvatar />} />
                  <Route path="/settings" element={<Settings />} />
                  {/* The page sends anybody who is not staff away, and
                      every function it calls refuses them again. */}
                  <Route path="/staff" element={<Staff />} />
                  {/* A panel is an address, so a queue can be linked to and
                      a reload does not drop you back on the first one. */}
                  <Route path="/staff/:panel" element={<Staff />} />
                  <Route path="/inbox" element={<Inbox />} />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
            </Shutters>
          </Suspense>
          </PageBoundary>
        </PartyProvider>
        </ToastProvider>
        </AppearanceProvider>
      </AuthProvider>
      </TextSizeProvider>
    </ThemeProvider>
    </BrowserRouter>
  )
}
