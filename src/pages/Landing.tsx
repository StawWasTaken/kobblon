import { Link } from 'react-router-dom'
import { faArrowRight, faStore } from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Signature } from '@/components/brand/Signature'
import { Commercial } from '@/components/landing/Commercial'
import { WorldChart } from '@/components/landing/WorldChart'
import { WorldArt } from '@/components/worlds/WorldArt'
import { worldLink } from '@/lib/links'
import { worldThumbnail } from '@/lib/worldart'
import { Piece } from '@/components/landing/Piece'
import { TopTopics } from '@/components/forum/TopTopics'
import { CommunityWall } from '@/components/landing/CommunityWall'
import { CatalogShelf } from '@/components/landing/CatalogShelf'
import { JoinPanel } from '@/components/landing/JoinPanel'
import { PersonCard } from '@/components/social/PersonCard'
import { AboutShell } from '@/components/layout/AboutShell'
import { Lane } from '@/components/about/Band'
import { Panel, Squiggle, StuckFace } from '@/components/about/Panel'
import { Reveal } from '@/components/about/Reveal'
import { Parallax } from '@/components/about/Parallax'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import { formatCount } from '@/lib/format'
import { Title } from '@/components/about/Type'
import { PixelField } from '@/components/brand/PixelField'
import { Skeleton } from '@/components/ui/States'
import { useAsync } from '@/hooks/useAsync'
import {
  getPlatformStats, listAssets, listCommunities, listPeople, listWorlds, avatarShelf,
} from '@/lib/api'
import { asset } from '@/lib/asset'
import { cn } from '@/lib/cn'
import type { MarketAsset, World } from '@/types/db'

/*
 * The front door, built from scratch on the notice board.
 *
 * Staw asked for this page to be rebuilt rather than restyled again, and
 * to keep only its header. What it was: six bands down the page, each
 * one the full width, each introduced by a heading and a sentence, so
 * the whole of it was one column of announcements and you reached the
 * forum somewhere around the fourth screen.
 *
 * What it is now: **one board.** A wide column of the things that change
 * - what is being played, what has just gone up, what people are saying
 * - with a narrow column beside it for the things that are true whoever
 * you are: the counters, the newest people, the Catalog, the way into
 * the Marketplace. That shape is the one the old sites used and it is
 * the right one here for the same reason: a front page is read by
 * glancing around it, not by scrolling through it.
 *
 * Three rules it keeps from the page it replaces, because they were
 * right:
 *
 *   * **The ask is in the opening.** Somebody who lands here either
 *     leaves or signs up, so the form is beside the line at the top and
 *     there is no second sign-up band.
 *   * **A panel is a name and the thing itself.** No section explains
 *     itself before showing itself.
 *   * **Nothing is written over somebody's cover**, and an empty shelf
 *     says so plainly rather than being dressed up.
 */

/**
 * One counter, as a row.
 *
 * `StatTile` is a tall card and four of them stacked down a 20rem
 * column is a wall of numbers taller than the Worlds beside it - which
 * is what shipped and what Staw saw. A counter is a number and a word;
 * drawn as a row, the four of them take the height of one tile.
 */
function Count({ value, label, icon, live }: {
  value: number
  label: string
  icon: KobIcon
  /** The one that is a fact about this second rather than a total. */
  live?: boolean
}) {
  return (
    <div className="rounded-[1.1rem] border-2 border-ink-line bg-ink-raised/60 p-3.5">
      <div className="flex items-center gap-2">
        <Icon
          name={icon}
          tone="currentColor"
          className={cn('h-4 w-4', live ? 'text-space-bright' : 'text-brand-bright')}
        />
        <span className="text-xs font-bold uppercase tracking-wide text-muted">{label}</span>
      </div>
      <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums leading-none">
        {formatCount(value)}
      </p>
    </div>
  )
}

/**
 * A mascot stuck to the edge of a panel, half on and half off it.
 *
 * Staw: "theres elements that should not be perfectly inside a box".
 * Drawn inside, these read as pictures in a slot; hung over the edge,
 * the panel stops being a box with contents and becomes a thing with
 * somebody leaning on it. It is the same idea as the name pills.
 *
 * The panel must not clip, which is why nothing on this page sets
 * `overflow-hidden` on one.
 */
function Hanger({ src, className, size }: { src: string; className: string; size: string }) {
  return (
    <img
      src={asset(src)}
      alt=""
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute z-20 select-none object-contain drop-shadow-[0_6px_0_rgba(0,0,0,0.35)]',
        size,
        className,
      )}
    />
  )
}

/**
 * The top World, given the room a poster gets.
 *
 * A chart is the right drawing for ten Worlds and the wrong one for two:
 * one row in a panel two thirds of the page wide is mostly empty panel,
 * which is what the live page looked like. So the first World is a
 * picture with its name under it, and whatever else there is runs as
 * rows beneath - the chart does the job it is good at once there is
 * enough for it to rank.
 */
function Feature({ world }: { world: World }) {
  return (
    <Link to={worldLink(world)} className="group block">
      <span className="block aspect-[16/7] overflow-hidden rounded-[1.4rem] border-2 border-ink-line bg-media">
        {world.cover_is_video && world.cover_url ? (
          <WorldArt world={world} />
        ) : (
          <img
            src={worldThumbnail(world)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        )}
      </span>
      <span className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-2xl font-extrabold leading-tight transition-colors group-hover:text-brand-bright sm:text-3xl">
            {world.name}
          </span>
          <span className="mt-1 block truncate text-sm text-white/45">
            {world.creator_username ? `by @${world.creator_username}` : `by ${world.creator_name ?? 'Kobblon'}`}
          </span>
        </span>
        <span className="shrink-0 text-sm font-bold text-link">Walk in →</span>
      </span>
    </Link>
  )
}

/** The World in the opening, and who made it. */
const SHOWING = {
  world: 'Kobblon HQ',
  builder: 'kobblon',
  picture: '/brand/landing-towers.webp',
}

/**
 * What a panel says when there is genuinely nothing in it yet.
 *
 * One line and a dashed border, which is the whole point: an empty shelf
 * dressed up with artwork reads as a feature, and this has to read as
 * "nobody has done this yet, and you could be the first".
 */
function Nothing({ children }: { children: string }) {
  return (
    <p className="rounded-[1.2rem] border-2 border-dashed border-white/12 bg-white/[0.02] px-5 py-6 text-sm leading-relaxed text-white/50">
      {children}
    </p>
  )
}

export default function Landing() {
  const stats = useAsync(getPlatformStats, [])
  const spaces = useAsync(() => listWorlds({ sort: 'trending', limit: 5 }), [])
  const fresh = useAsync(() => listWorlds({ sort: 'new', limit: 8 }), [])
  /*
   * A shelf of one kind of thing is not a shelf, it is a shelf of fonts.
   * Each kind is asked for on its own and they are dealt out in turn, so what
   * runs along the page is a mix of whatever people happened to upload last.
   */
  const assets = useAsync(async () => {
    const kinds = ['image', 'audio', 'video', 'font', 'mesh', 'build'] as const
    const lots = await Promise.all(
      kinds.map((kind) => listAssets({ kind, limit: 6 }).catch(() => [])),
    )

    const mixed: MarketAsset[] = []
    for (let i = 0; i < 6; i += 1) {
      for (const lot of lots) if (lot[i]) mixed.push(lot[i])
    }
    return mixed.slice(0, 18)
  }, [])
  const communities = useAsync(() => listCommunities(''), [])
  /* Who signed up last, which is the one thing on this page that says
     somebody else arrived today. */
  /*
   * Guests are left out, and so is anything that has already been
   * emptied. A panel called "New here!" listing four accounts named
   * AccountDeleted and a Guest is worse than no panel: it is the front
   * page saying nobody real has turned up.
   */
  const folk = useAsync(
    async () => (await listPeople({ sort: 'new', limit: 24 })
      .then((got) => got.people).catch(() => []))
      .filter((one) => !one.is_guest && !one.username?.toLowerCase().startsWith('accountdelete'))
      .slice(0, 6),
    [],
  )
  // Things to wear. The Catalog is open to anybody, logged in or not.
  const style = useAsync(() => avatarShelf(null, undefined, 10).catch(() => []), [])

  /*
   * What is new, minus what is already being played above it.
   *
   * On a young platform the two asks return the same Worlds, and the
   * live page drew one World twice on one screen - once as the chart and
   * once as the newest thing. The second panel shows what the first one
   * did not.
   */
  const shown = new Set((spaces.data ?? []).slice(0, 4).map((one) => one.id))
  const newest = (fresh.data ?? []).filter((one) => !shown.has(one.id)).slice(0, 3)

  const biggest = [...(communities.data ?? [])]
    .sort((a, b) => b.member_count - a.member_count)
    .slice(0, 4)
  const it = stats.data

  return (
    <AboutShell
      top={
      /*
        * The line and the form, side by side, over something somebody built.
        * Not held, not scrolled in: a form that arrives as you scroll is a
        * form you cannot click, and this one is the point of the page.
        */
      <section className="relative overflow-hidden">
        <Parallax strength={70} className="absolute inset-0">
          <img
            src={asset(SHOWING.picture)}
            alt={`${SHOWING.world}, built on Kobblon`}
            className="h-[112%] w-full object-cover object-[50%_38%]"
          />
        </Parallax>
        <PixelField className="opacity-25" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70rem_40rem_at_20%_0%,rgba(27,52,232,0.45),transparent_65%)]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/75 to-ink" />

        {/* Room for the ribbon, which is taller than a bar. */}
        <Lane className="grid items-center gap-12 pb-20 pt-40 sm:pt-52 lg:grid-cols-[1fr_24rem] lg:gap-16 lg:pb-28">
          <div>
            <Reveal>
              <h1 className="font-display text-[clamp(2.6rem,6.4vw,5.25rem)] font-extrabold leading-[0.95] tracking-tight drop-shadow-[0_6px_30px_rgba(0,0,0,0.6)]">
                Somebody built this.
                <br />
                <span className="text-brand-bright">Walk in!</span>
              </h1>
            </Reveal>
            <Reveal delay={120}>
              <p className="mt-7 max-w-md text-lg leading-relaxed text-white/60">
                Worlds, made by the people who are standing in them.
              </p>
            </Reveal>
            <Reveal delay={200}>
              {/* One action. The card beside it already carries "already
                  have an account?", and two of those on one screen is a
                  front page arguing with itself. */}
              <div className="mt-8">
                <Button to="/discover" variant="yes" size="lg">Have a look round!</Button>
              </div>
            </Reveal>

            {/* The credit, the way Roblox credited a builder on theirs: the
                claim above made checkable, with a page you can open. */}
            <Reveal delay={260}>
              <p className="mt-12 font-display text-sm text-white/60">
                {SHOWING.world}
                <span className="block text-xs text-white/40">
                  Built by{' '}
                  <Link to={`/u/${SHOWING.builder}`} className="text-white/60 hover:text-white hover:underline">
                    @{SHOWING.builder}
                  </Link>
                </span>
              </p>
            </Reveal>
          </div>

          <Reveal delay={90}>
            {/*
             * The sign-up card in a panel like everything else, so the
             * front door is drawn in the same hand as the rest of the
             * site. The card inside keeps its own shape: it is a form,
             * and a form does not lean.
             */}
            <Panel name="Start here!" tone="green" lean={2} shape={1}>
              <JoinPanel />
            </Panel>
          </Reveal>
        </Lane>

        <StuckFace face="heart-eyes" turn={-13} className="left-8 top-44 hidden lg:block" size="h-16 w-16" />
        <StuckFace face="sunglasses" turn={11} className="bottom-24 left-[46%] hidden lg:block" size="h-14 w-14" />
      </section>
      }
    >


      {/* ------------------------------------------------------ the board */}
      {/*
       * A mosaic, not a column and a rail.
       *
       * The version before this was a wide column with a narrow one
       * beside it, which is better than six bands but still reads top to
       * bottom: everything in the rail was below everything else by the
       * time it was drawn. Staw asked for the placement to be worked
       * again, so the board is now twelve columns and each panel takes
       * the width its contents actually want:
       *
       *   * what is being played is the biggest thing on the page, so it
       *     takes two thirds, with the counters standing beside it;
       *   * the three that are a short list each - just published, the
       *     Catalog, who is new - share a row of thirds;
       *   * the forum is wide, because a topic is a line of text and
       *     lines want length;
       *   * the Marketplace is the narrow one beside it, because it is
       *     one sentence and a button;
       *   * the Communities run the full width under them, where four
       *     cards across have room to be looked at.
       *
       * "New here!" and "Clubs and crowds!" keep their drawing exactly as
       * it was - Staw's instruction - and only their place on the board
       * changed.
       */}
      {/*
       * `overflow-x-clip` on the board, not on the panels.
       *
       * The mascots hang past the panels on purpose, and at a narrow
       * desktop width the one on the right hangs past the page as well,
       * which would give the whole site a horizontal scrollbar. Clipping
       * here cuts that overhang at the edge of the page while leaving
       * every panel unclipped, which is what the hangers need.
       */}
      <div className="overflow-x-clip bg-ink">
        <div className="relative z-10 mx-auto -mt-10 max-w-6xl px-5 pb-16 sm:px-8">
          {/*
           * `items-start`, which is the difference between a board and a
           * wall of equal boxes: a grid row stretches its cells to the
           * tallest of them by default, so the Catalog panel - four cards
           * - was drawn as tall as the seven people beside it, with the
           * difference left as empty panel. Each one is now the height of
           * what is in it.
           */}
          <div className="grid items-start gap-7 lg:grid-cols-12">

            <Panel name="Being played!" tone="brand" lean={-2} shape={0} className="relative lg:col-span-8">
              {/* Two of them running into it, off the top corner. This
                  panel is the one about Worlds with people in them, and
                  that is the drawing of exactly that. */}
              <Hanger
                src="/mascot/letsgo.png"
                size="w-32 lg:w-40"
                className="-right-10 -top-14 hidden lg:block"
              />
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 text-sm text-muted">
                  The Worlds with people in them right now.
                </p>
                <Button to="/discover" variant="subtle" iconRight={faArrowRight}>
                  Find a World
                </Button>
              </div>
              {!spaces.loading && !spaces.data?.length ? (
                <Nothing>
                  Nobody has published a World yet. Yours would be the first one on this page.
                </Nothing>
              ) : spaces.loading ? (
                <Skeleton className="aspect-[16/7] w-full rounded-[1.4rem]" />
              ) : (
                <>
                  <Feature world={spaces.data![0]} />
                  {spaces.data!.length > 1 && (
                    <div className="mt-6">
                      <WorldChart worlds={spaces.data!.slice(1, 4)} loading={false} />
                    </div>
                  )}
                </>
              )}
            </Panel>

            {it && (
              <Panel name="Right now!" tone="gold" lean={2.5} shape={2} className="lg:col-span-4">
                {/*
                 * Four blocks rather than four ruled rows, and the one
                 * that is true of this second - who is online - wears the
                 * green rather than the brand blue, because it is the
                 * only one of the four that is not a total.
                 */}
                <div className="grid grid-cols-2 gap-2.5">
                  <Count value={it.people_online} label="online" icon="circle-user" live />
                  <Count value={it.total_accounts} label="people" icon="people" />
                  <Count value={it.published_spaces} label="Worlds" icon="workspace/world" />
                  <Count value={it.total_visits} label="visits" icon="click" />
                </div>
                <p className="mt-4 text-sm leading-relaxed text-muted">
                  Every number on this card is counted, not estimated, and none of
                  it is padded. There are no bots here to pad it with.
                </p>
                <Button to="/about" variant="subtle" block className="mt-4">
                  What is Kobblon?
                </Button>
              </Panel>
            )}

            <div className="lg:col-span-12"><Squiggle /></div>

            {/*
             * Stretched to the panel beside it, and filled.
             *
             * Staw liked this shelf for the reason it was built - it
             * keeps moving and keeps showing different things - so the
             * still row that replaced it was the wrong correction. What
             * was actually wrong was the height: four stills in a panel
             * as tall as seven people is mostly air, and a shelf that
             * scrolls has no such problem, because it fills whatever
             * room it is given.
             */}
            <Panel
              name="Wear it!"
              tone="violet"
              lean={2}
              shape={0}
              fill
              className="self-stretch lg:col-span-8 lg:h-[34rem]"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 text-sm text-muted">
                  Put something on and it comes with you into every World.
                </p>
                <Button to="/catalog" variant="subtle" icon={faStore}>Open the Catalog</Button>
              </div>
              <div className="relative min-h-[20rem] flex-1">
                {!style.loading && !style.data?.length ? (
                  <Nothing>The Catalog is filling up.</Nothing>
                ) : (
                  <CatalogShelf items={style.data ?? []} loading={style.loading} />
                )}
              </div>

              {/* Somebody wearing the thing, leaning on the corner of the
                  panel rather than standing inside it. */}
              <Hanger
                src="/mascot/sunglasses.png"
                size="w-32 lg:w-40"
                /* Top right, over the corner of the Catalog panel. */
                className="-right-12 -top-16 hidden lg:block"
              />
            </Panel>

            <Panel name="New here!" tone="brand" lean={-2.5} shape={1} fill className="relative self-stretch lg:col-span-4 lg:h-[34rem]">
              {/* Waving from off the bottom corner, big enough to be a
                  person rather than an icon. */}
              <Hanger
                src="/mascot/wave.png"
                size="w-36 lg:w-44"
                className="-bottom-16 -left-14 hidden lg:block"
              />
              {folk.loading ? (
                <div className="grid gap-2">
                  {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
                </div>
              ) : folk.data?.length ? (
                <>
                  <div className="grid min-h-0 flex-1 content-start gap-2 overflow-hidden">
                    {folk.data.map((person) => (
                      <PersonCard key={person.id} person={person} />
                    ))}
                  </div>
                  <Button to="/people" variant="subtle" block className="mt-4">
                    Everybody else
                  </Button>
                </>
              ) : (
                <Nothing>Nobody has signed up yet. You would be the first.</Nothing>
              )}
            </Panel>

            <div className="lg:col-span-12"><Squiggle className="scale-x-[-1]" /></div>

            <Panel name="People are saying!" tone="violet" lean={1.5} shape={2} className="lg:col-span-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 text-sm text-muted">
                  Questions, bug reports and arguments about Brix. Reading takes no account.
                </p>
                <Button to="/forum" variant="subtle" iconRight={faArrowRight}>
                  Open the forum
                </Button>
              </div>
              <TopTopics head={false} />
            </Panel>

            <Panel name="Just published!" tone="gold" lean={-1.5} shape={1} className="lg:col-span-4">
              <p className="mb-4 text-sm text-muted">Out this week, newest first.</p>
              {!fresh.loading && !newest.length ? (
                <Nothing>
                  Everything that is up is already on this page. There is room for more.
                </Nothing>
              ) : (
                <WorldChart worlds={newest} loading={fresh.loading} />
              )}
              <Button to="/discover" variant="subtle" block className="mt-4" iconRight={faArrowRight}>
                Everything else
              </Button>
            </Panel>


                                    {/* Unchanged, by request: only where it sits has moved. */}
            <div className="lg:col-span-12"><Squiggle /></div>

                                    {/* Unchanged, by request. */}
            <Panel name="Clubs and crowds!" tone="green" lean={2} shape={1} className="lg:col-span-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-1 text-sm text-muted">
                  Fan clubs, build teams, and groups about one in-joke.
                </p>
                <Button to="/communities" variant="subtle" iconRight={faArrowRight}>
                  Browse Communities
                </Button>
              </div>
              {!communities.loading && !biggest.length ? (
                <Nothing>No Communities yet. Start the first one and people can join it.</Nothing>
              ) : (
                <CommunityWall communities={biggest} loading={communities.loading} />
              )}
            </Panel>
            <Panel name="Made by hand!" tone="green" lean={-2} shape={0} className="lg:col-span-4">
              <p className="text-sm leading-relaxed text-muted">
                Everything in a World came from somebody: the images, the sounds,
                the fonts, the parts. All of it is in the Marketplace, most of it
                for nothing.
              </p>
              <Button
                className="mt-4"
                to="/create/marketplace"
                variant="subtle"
                iconRight={faArrowRight}
                block
              >
                Open the marketplace
              </Button>
            </Panel>
          </div>

          {/*
           * The Marketplace, as a wall of six.
           *
           * It has been three things on this page and the first two were
           * wrong for the same reason. Two marquees sliding opposite ways
           * cut their own cards off at the window; a bare grid under a
           * plain heading was six cards belonging to nothing, with a
           * panel four columns away saying what they were. This is one
           * block: the pill names it, the cards fill it, and `Piece`
           * takes the grid's width rather than its own fixed one, which
           * is what had them overlapping.
           */}
          <Panel name="Fresh out of the Marketplace!" tone="gold" lean={1.5} shape={2} className="mt-12">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-sm text-muted">
                The last six things anybody put up for other people to build with.
              </p>
              <Button to="/create/marketplace" variant="subtle" iconRight={faArrowRight}>
                All of it
              </Button>
            </div>

            {!assets.loading && !assets.data?.length ? (
              <Nothing>The marketplace is empty. Upload the first image, sound or font.</Nothing>
            ) : assets.loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {(assets.data ?? []).slice(0, 6).map((item) => (
                  <Piece key={item.id} item={item} width="w-full" />
                ))}
              </div>
            )}
          </Panel>

          {/* The advert, under the fold, loaded only when asked for. */}
          <div className="mt-10"><Commercial /></div>

          <Squiggle className="mt-12" />

          {/* ------------------------------------------------- Staw's note */}
          <Reveal delay={160}>
            <div className="mt-12 grid gap-7 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <Panel name="From Staw" tone="brand" lean={-2} shape={1}>
                {/*
                  * Him down the left, the letter down the right.
                  *
                  * `items-stretch` and `h-full` are the whole trick: Staw
                  * wants the picture as tall as the panel's text, from the
                  * top of the title to the bottom of the signature, and a
                  * fixed height cannot do that because the paragraph
                  * rewraps at every width. The column stretches and the
                  * image fills it.
                  *
                  * Stacked under about 640px, where two columns would leave
                  * the text about nine characters wide.
                  */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-stretch sm:gap-6">
                  <img
                    src={asset('/brand/staw.webp')}
                    alt=""
                    aria-hidden="true"
                    className="h-56 w-full shrink-0 select-none rounded-2xl border-2 border-ink-line object-cover sm:h-full sm:w-52"
                  />

                  <div className="min-w-0 flex-1">
                    <Title className="text-[clamp(1.4rem,2.2vw,1.9rem)]">Fifteen and over.</Title>
                    <p className="mt-4 text-sm leading-relaxed text-white/60">
                      Uploads are screened when they arrive and a person looks at anything
                      the check is unsure about. Every World runs shut off from the rest of
                      the site, so what somebody builds cannot reach anybody else's account.
                    </p>
                    <p className="mt-6 text-sm text-white/45">Signed,</p>
                    <Signature className="mt-1 w-fit" />
                    <p className="mt-1 text-xs font-bold uppercase tracking-wide text-white/40">
                      CEO of Kobblon
                    </p>
                  </div>
                </div>
              </Panel>

              <Panel name="Get the apps!" tone="gold" lean={2.5} shape={0}>
                <p className="text-sm leading-relaxed text-muted">
                  Worlds run in the Launcher and get built in Kobblon Workspace,
                  both on the desktop. Neither is out yet, and nobody here is
                  guessing at a date.
                </p>
                <Button to="/download" variant="subtle" block className="mt-4">
                  Have a look anyway
                </Button>
              </Panel>
            </div>
          </Reveal>
        </div>
      </div>
    </AboutShell>
  )
}
