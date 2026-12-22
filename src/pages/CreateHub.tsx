import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useOutletContext, useSearchParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faUpload, faMagnifyingGlass, faCircleCheck, faBoxArchive, faTrash, faPenRuler,
  faBoxOpen, faXmark, faShapes, faEye, faHandPointer, faGear,
  faPen, faClock, faThumbsUp, faArrowUpRightFromSquare, faChartSimple,
  faShirt, faRectangleAd,
} from '@fortawesome/free-solid-svg-icons'
import { worldIcon } from '@/lib/naming'
import { worldTag } from '@/lib/kinds'
import {
  Stat, Head, Sheet, HubRow, Chip, Tab, TabRow, TabBed, Flag, LiveFlag, HubTile,
} from '@/components/create/HubShapes'
import { Button } from '@/components/ui/Button'
import { worldEmblem } from '@/lib/worldart'
import { Select } from '@/components/ui/Select'
import { Menu } from '@/components/ui/Menu'
import { Confirm } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { MoreButton } from '@/components/ui/MoreButton'
import { editInWorkspace } from '@/lib/app'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { GuestGate } from '@/components/ui/GuestGate'
import { AssetTile, contentTag, kindIcons, kindLabels } from '@/components/create/AssetTile'
import { Door, HubBar, HubWelcome } from '@/components/create/HubShell'
import { CreateRail } from '@/components/create/CreateRail'
import { WorkingAsProvider, useWorkingAs } from '@/components/create/WorkingAs'
import { UploadDialog } from '@/components/create/UploadDialog'
import { useAuth } from '@/hooks/useAuth'
import { QuestWorkshop } from '@/components/quests/QuestWorkshop'
import { useAsync } from '@/hooks/useAsync'
import { usePaged } from '@/hooks/usePaged'
import { Pages } from '@/components/ui/Pages'
import { CREATE_ICON, useFavicon, useTitle } from '@/hooks/useTitle'

/** Everything under Create names itself inside Create, not inside the site. */
const CREATE = 'Creator Hub'
import {
  communityAnalytics, creatorAnalytics, listAssets,
  archiveWorld, deleteWorld, listCommunityUploads, listInventory, listOwnAssets,
  myWorlds,
} from '@/lib/api'
import type { AssetSort, WorldShelf } from '@/lib/api'
import { formatCount, timeAgo } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { AssetKind, World } from '@/types/db'

type HubContext = {
  openUpload: () => void
  inventory: ReturnType<typeof useAsync<Awaited<ReturnType<typeof listInventory>>>>
}

export const useHub = () => useOutletContext<HubContext>()

/* ------------------------------------------------------------------ shell */

export default function CreateHub() {
  // The mark on the tab says which half of Kobblon you are in.
  useFavicon(CREATE_ICON)

  const { profile } = useAuth()
  const [uploading, setUploading] = useState(false)

  const inventory = useAsync(
    async () => (profile ? listInventory() : []),
    [profile?.id],
  )

  return (
    <WorkingAsProvider>
    {/*
      * A rail and a column, which is the shape Staw asked to keep after
      * seeing it gone: "id like to keep a sidebar (a bit like what we
      * had before but also like the polytoria screenshot)".
      *
      * What is different is in `CreateRail` itself. The old one carried
      * a note under every room and ran to 288 pixels; this one is a
      * mark and a word at 240, which is the Polytoria rail he sent.
      * Same eight rooms, a third of the ink.
      */}
    <div className="flex items-start">
      <CreateRail ownedCount={inventory.data?.length ?? 0} />

      {/* Capped and centred in what is left, because a Hub page stretched
          across a 1900 pixel screen is the other way to be overcrowded. */}
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-5xl">
          <Outlet context={{ openUpload: () => setUploading(true), inventory } satisfies HubContext} />
        </div>
      </div>

      <UploadDialog
        open={uploading}
        onClose={() => setUploading(false)}
        onUploaded={() => window.dispatchEvent(new CustomEvent('kobblon:uploaded'))}
      />
    </div>
    </WorkingAsProvider>
  )
}

/* --------------------------------------------------------------- overview */

/*
 * The front of the Creator Hub.
 *
 * It was five small number tiles across the top and two half-width cards
 * under them, which is a dashboard: it opens on how you are doing rather
 * than on what you are doing, and the Worlds you are actually building were
 * a figure in a box rather than a thing you could open.
 *
 * So it is the same shape as a World page and a Community page now - the
 * work down the middle, the standing numbers down the side. The numbers
 * have not gone; they have stopped being the first thing and the biggest.
 */

export function CreateOverview() {
  useTitle(null, CREATE)
  const { profile } = useAuth()
  const { openUpload, inventory } = useHub()

  const { target } = useWorkingAs()
  /* Which of the two shelves is in front of you on the front page. */

  const mine = useAsync(
    async () => (target ? listCommunityUploads(target.id) : profile ? listOwnAssets(profile.id) : []),
    [profile?.id, target?.id],
  )
  const worlds = useAsync(
    async () => (profile && !target ? myWorlds() : []),
    [profile?.id, target?.id],
  )
  const rows = useAsync(
    async () => (target
      ? communityAnalytics(target.id)
      : profile ? creatorAnalytics(profile.id) : []),
    [profile?.id, target?.id],
  )

  useEffect(() => {
    const reload = () => mine.reload()
    window.addEventListener('kobblon:uploaded', reload)
    return () => window.removeEventListener('kobblon:uploaded', reload)
  }, [mine])

  const visits = (worlds.data ?? []).reduce((sum, world) => sum + (world.visit_count ?? 0), 0)
  const unpublished = (worlds.data ?? []).filter((world) => !world.is_published).length
  const waiting = (mine.data ?? []).filter((one) => one.status === 'pending').length
  const uses = (rows.data ?? []).reduce((sum, row) => sum + Number(row.uses ?? 0), 0)
  const views = (rows.data ?? []).reduce((sum, row) => sum + Number(row.views ?? 0), 0)

  /* The same test `QuestWorkshop` makes of itself, so the heading over
     it appears and disappears with it rather than sitting over nothing. */
  const mayQuest = profile?.is_superadmin === true || profile?.is_verified === true

  return (
    <div>
      {/*
        * The Hub's front door.
        *
        * It was a dashboard: a banner, five number tiles, a shelf of
        * Worlds, a shelf of uploads, a quest panel and two shortcut
        * cards, all above the fold of nothing. Every one of those has
        * its own room, so the front page was the whole Hub again in
        * miniature, which is Staw's "too much infos/frames, buttons at
        * the same place" exactly.
        *
        * Now it is the rooms, and that is all it is. Three big red ones
        * for making something, the rest in blue, the numbers on one
        * quiet line. Nothing on this page is a copy of what is behind a
        * door.
        */}
      <HubWelcome
        name={target ? target.name : profile?.display_name ?? profile?.username}
        /* Who you are building as lives in the rail now, so the only
           thing beside the line is the thing to do. */
        aside={(
          <GuestGate action="upload">
            <Button variant="yes" icon={faUpload} onClick={openUpload} disabled={!profile}>
              Upload
            </Button>
          </GuestGate>
        )}
      />

      {/*
        * What you came to do, before what you came to look at. Red,
        * because red is making something on Kobblon now.
        */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {!target && (
          <Door
            tone="red"
            to="/create/worlds"
            icon={worldIcon}
            label="My Worlds"
            note="Build, publish and set them up"
            count={formatCount(worlds.data?.length ?? 0)}
          />
        )}
        <Door
          tone="red"
          to="/create/uploads"
          icon={faUpload}
          label="My Uploads"
          note="Pictures, sounds, meshes, fonts"
          count={formatCount(mine.data?.length ?? 0)}
        />
        <Door
          tone="red"
          to="/create/avatar"
          icon={faShirt}
          label="Things to Wear"
          note="Put something in the Catalog"
        />
      </div>

      {/*
        * The numbers, on one line and small.
        *
        * They were five tiles the size of the work. They are a footnote
        * to it now: still read in one pass, no longer the loudest thing
        * on a page about making things.
        */}
      <dl className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-3 kob-cut-lg border-2 border-ink-line bg-ink-raised/40 px-5 py-4">
        {!target && <Tally label="Visits" value={formatCount(visits)} />}
        <Tally label="Views" value={formatCount(views)} />
        <Tally label="Uses" value={formatCount(uses)} />
        {!target && <Tally label="Owned" value={formatCount(inventory.data?.length ?? 0)} />}
        {unpublished > 0 && <Tally label="Not published" value={formatCount(unpublished)} warn />}
        {waiting > 0 && <Tally label="In review" value={formatCount(waiting)} warn />}
      </dl>

      {/* Everything else, with room round it. */}
      <h2 className="mb-4 mt-9 font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
        <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm bg-forge align-middle" />
        What you build with
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Door
          to="/create/marketplace"
          icon={faShapes}
          label="Marketplace"
          note="Anything anybody has made"
        />
        <Door
          to="/create/inventory"
          icon={faBoxOpen}
          label="Inventory"
          note="Everything you own"
          count={formatCount(inventory.data?.length ?? 0)}
        />
        <Door
          to="/create/ads"
          icon={faRectangleAd}
          label="Ads"
          note="Your work, in front of people"
        />
        <Door
          to="/create/analytics"
          icon={faChartSimple}
          label="Analytics"
          note="Views and uses, counted"
        />
      </div>

      {/*
        * Quests for your Worlds. Only ever drawn for a verified creator,
        * and it draws nothing for anybody else, so it costs the page no
        * room when it does not apply.
        */}
      {/* Quests, which only a verified creator sees and which draws
          nothing at all for anybody else, so it costs no room when it
          does not apply. Its own heading like everything else here,
          rather than a row loose at the foot of the page. */}
      {mayQuest && (
        <>
          <h2 className="mb-4 mt-9 font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-sm bg-forge align-middle" />
            Quests for your Worlds
          </h2>
          <QuestWorkshop />
        </>
      )}
    </div>
  )
}

/** One number on the Hub's quiet line. */
function Tally({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-mini font-extrabold uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className={cn('font-display text-xl font-extrabold', warn ? 'text-warn' : 'text-white')}>
        {value}
      </dd>
    </div>
  )
}


/* ----------------------------------------------------------------- spaces */

const shelves: { value: WorldShelf; label: string }[] = [
  { value: 'active', label: 'In use' },
  { value: 'published', label: 'Published' },
  { value: 'drafts', label: 'Drafts' },
  { value: 'archived', label: 'Archived' },
]

export function CreateWorlds() {
  useTitle('My Worlds', CREATE)
  const { profile } = useAuth()
  const { target } = useWorkingAs()
  const toast = useToast()
  const [removing, setRemoving] = useState<World | null>(null)
  /* Which of your Worlds: the live ones or the ones put away. */
  const [shelf, setShelf] = useState<WorldShelf>('active')

  const worlds = useAsync(
    async () => (profile && !target ? myWorlds(shelf) : []),
    [profile?.id, target?.id, shelf],
  )

  const run = async (what: () => Promise<unknown>, said: string) => {
    try {
      await what()
      await worlds.reload()
      toast(said)
    } catch (err) {
      toast((err as Error).message)
    }
  }

  return (
    <div className="space-y-5">
      <HubBar icon={worldIcon} title={target ? `${target.name}'s Worlds` : 'My Worlds'} />

      {/*
        * A World belongs to the person who built it. Until a World can be
        * handed to a Community, working as one has nothing to show, and
        * saying so beats an empty list that looks broken.
        */}
      {target ? (
        <Sheet>
          <EmptyState
            mood="noResults"
            title="Worlds are not handed to Communities yet!"
            body="A World belongs to whoever built it. Switch back to yourself to see yours."
          />
        </Sheet>
      ) : (
        <>
          {/*
            * Where a World comes from, said once, at the top.
            *
            * Staw's Polytoria reference opens its Worlds page with a
            * "Create World" box rather than with the list, because the
            * list is empty on the day somebody most needs telling. Ours
            * cannot make one in the browser - a World is built in
            * Workspace - so this is the honest version of that box: what
            * to go and get, and the one green button on the page.
            */}
          <Sheet title="Make a World" icon={worldIcon}>
            <div className="flex flex-col items-center gap-3 py-1 text-center">
              <p className="max-w-md text-sm text-muted">
                Worlds get built in Kobblon Workspace on your desktop. Publish one
                and it lands right here, ready to set up!
              </p>
              <Button variant="yes" icon={faArrowUpRightFromSquare} to="/download">
                Get Workspace
              </Button>
            </div>
          </Sheet>

          <TabRow label="Which Worlds">
            {shelves.map((one) => (
              <Tab key={one.value} on={shelf === one.value} onClick={() => setShelf(one.value)}>
                {one.label}
              </Tab>
            ))}
          </TabRow>

          {/* One panel for all three states, so the tab has the same
              thing attached whether the shelf is loading, empty or
              full. */}
          <TabBed className="space-y-3">
          {worlds.loading && <Skeleton className="h-32 rounded-2xl" />}

          {!worlds.loading && !worlds.data?.length && (
            <Sheet plain>
              <EmptyState
                mood="noResults"
                title={shelf === 'archived' ? 'Nothing put away' : 'No Worlds yet'}
                body={shelf === 'archived'
                  ? 'A World you archive waits here. It still opens for anybody holding its link.'
                  : 'Worlds are built in Kobblon Workspace on the desktop. Publish one there and it appears here, ready to be set up and put in front of people.'}
                action={shelf === 'archived'
                  ? undefined
                  : <Button variant="subtle" to="/download">Get Workspace</Button>}
              />
            </Sheet>
          )}

          {!!worlds.data?.length && (
            <Sheet plain flush>
              {worlds.data.map((world) => (
                <HubRow key={world.id} className="py-3.5">
                  <HubTile src={worldEmblem(world)} />

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <Link
                        to={`/create/worlds/${worldTag(world.content_id) || world.id}`}
                        className="truncate text-sm font-extrabold hover:text-link"
                      >
                        {world.name}
                      </Link>
                      {world.is_published
                        ? <LiveFlag />
                        : <Flag tone="bg-ink-raised text-white/55" icon={faPen}>Draft</Flag>}
                      {world.archived_at && (
                        <Flag tone="bg-ink-raised text-white/55" icon={faBoxArchive}>Archived</Flag>
                      )}
                    </span>

                    <span className="mt-0.5 block truncate font-mono text-mini text-muted">
                      {world.content_id ? `WLD-${world.content_id}` : 'No number yet'}
                    </span>

                    {/*
                      * The same facts Workspace shows in its own list, in
                      * the same order, read from the same my_worlds(): a
                      * World that looks like one thing on the desktop and
                      * another here is two products.
                      */}
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-mini font-bold text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Glyph icon={faEye} />
                        {formatCount(world.visit_count)} {world.visit_count === 1 ? 'visit' : 'visits'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Glyph icon={faThumbsUp} on />
                        {formatCount(world.like_count ?? 0)} {world.like_count === 1 ? 'like' : 'likes'}
                      </span>
                      {world.updated_at && (
                        <span className="inline-flex items-center gap-1">
                          <Glyph icon={faClock} />
                          saved {timeAgo(world.updated_at)}
                        </span>
                      )}
                    </span>
                  </span>

                  <Button size="sm" variant="subtle" icon={faGear} to={`/create/worlds/${worldTag(world.content_id) || world.id}`}>
                    Set it up
                  </Button>

                  <Menu
                    label={`More for ${world.name}`}
                    /* The profile's button, not a bare mark. Staw: "make
                       that more button like the button in the second
                       screenshot - the one from the profile page". */
                    trigger={<MoreButton variant="subtle" size="sm" />}
                    items={[
                      {
                        /*
                           Building happens on the desktop, so this hands
                           the World over rather than pretending a browser
                           tab can open it. If the Workspace is not on the
                           machine, `editInWorkspace` says so rather than
                           doing nothing at all.
                        */
                        label: 'Edit in the Workspace',
                        ours: 'workspace',
                        icon: faPenRuler,
                        onSelect: () => {
                          void editInWorkspace(world.id, () => toast(
                            'Workspace is not on this computer. Get it from the download page!',
                          ))
                        },
                      },
                      {
                        label: world.archived_at ? 'Take out of the archive' : 'Archive',
                        icon: faBoxArchive,
                        onSelect: () => void run(
                          () => archiveWorld(world.id, !world.archived_at),
                          world.archived_at ? 'Back in use.' : 'Put away.',
                        ),
                      },
                      {
                        label: 'Delete',
                        icon: faTrash,
                        danger: true,
                        onSelect: () => setRemoving(world),
                      },
                    ]}
                  />
                </HubRow>
              ))}
            </Sheet>
          )}
          </TabBed>
        </>
      )}

      <Confirm
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={removing ? `Delete ${removing.name}?` : ''}
        lead="Its pictures and its manifest go too, and that cannot be undone. Archiving puts it away instead."
        confirmText="Delete it"
        icon={faTrash}
        tone="danger"
        onConfirm={() => {
          const world = removing
          setRemoving(null)
          if (world) void run(() => deleteWorld(world.id), `${world.name} is gone.`)
        }}
      />
    </div>
  )
}

const kinds: (AssetKind | 'all')[] = ['all', 'image', 'audio', 'video', 'font', 'mesh', 'build']

export function CreateMarketplace() {
  useTitle('Creator Marketplace', CREATE)
  const { profile } = useAuth()
  const { openUpload } = useHub()
  const [params, setParams] = useSearchParams()
  const [kind, setKind] = useState<AssetKind | 'all'>('all')
  const [sort, setSort] = useState<AssetSort>('new')
  const [term, setTerm] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(term)
  // Who made it is a filter of its own: anybody by name, or Kobblon in
  // one click, because the official shelf is the one people want most.
  const [maker, setMaker] = useState(params.get('by') ?? '')
  const [makerDraft, setMakerDraft] = useState(params.get('by') ?? '')
  const field = useRef<HTMLInputElement>(null)

  // Searching from the bar at the top lands here with the words already in
  // the box, and from then on this search is the one you are using.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(term)
      const next: Record<string, string> = {}
      if (term.trim()) next.q = term.trim()
      if (maker.trim()) next.by = maker.trim()
      setParams(next, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [term, maker, setParams])

  // A slash puts the cursor in the box, the way search boxes work.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault()
        field.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const market = useAsync(
    () => listAssets({ kind, search: debounced, limit: 48, sort, creator: maker.trim() || undefined }),
    [kind, debounced, sort, maker],
  )
  // The official shelf leads the page when nothing has been asked for.
  const official = useAsync(
    async () => (!debounced && !maker && kind === 'all'
      ? listAssets({ creator: 'kobblon', limit: 12, sort: 'used' })
      : []),
    [debounced, maker, kind],
  )

  /*
   * Pages, not a wall.
   *
   * Staw: "now that theres multiple 'pages' then it looks better, its the
   * stuff ive been talking about since all the time". Forty-eight tiles
   * in one scroll is the thing he means by a mess; twenty and a pager is
   * the same forty-eight, read one handful at a time.
   */
  const paged = usePaged(market.data ?? [], 20)

  const filtering = !!debounced || !!maker || kind !== 'all'
  const clearAll = () => {
    setTerm('')
    setMaker('')
    setMakerDraft('')
    setKind('all')
  }

  return (
    <div className="space-y-4">
      <HubBar
        icon={faShapes}
        title="Creator Marketplace"
        action={(
          <GuestGate action="upload">
            <Button variant="yes" icon={faUpload} onClick={openUpload} disabled={!profile}>Upload</Button>
          </GuestGate>
        )}
      />

      {/* The search is the page, so it opens the page rather than sitting in
          a corner of it - in the Hub's own card now rather than a hero of
          its own, because every other page here wears this one. */}
      <section className="kob-cut-lg border-2 border-ink-line bg-ink-card p-4 sm:p-4">
        <div className="relative">
          <Glyph
            icon={faMagnifyingGlass}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
          />
          <input
            ref={field}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search by name, by what it is, or by who made it"
            aria-label="Search the marketplace"
            className="h-14 w-full kob-cut border-2 border-ink-line bg-ink-raised pl-12 pr-24 text-base font-semibold transition-colors placeholder:font-normal placeholder:text-white/30 focus:border-brand focus:outline-none"
          />
          {term ? (
            <button
              onClick={() => setTerm('')}
              aria-label="Clear the search"
              className="absolute right-4 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-white/45 transition-colors hover:bg-ink-hover hover:text-white"
            >
              <Glyph icon={faXmark} />
            </button>
          ) : (
            <kbd className="absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-lg border-2 border-ink-line px-2 py-0.5 text-mini font-bold text-white/35 sm:block">
              /
            </kbd>
          )}
        </div>

        {/* Who made it */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-mini font-extrabold uppercase tracking-wide text-muted">Made by</span>

          <Chip on={!maker} onClick={() => { setMaker(''); setMakerDraft('') }}>Anybody</Chip>
          <Chip
            on={maker.toLowerCase() === 'kobblon'}
            icon={faCircleCheck}
            onClick={() => { setMaker('kobblon'); setMakerDraft('kobblon') }}
          >
            Kobblon
          </Chip>

          <form
            onSubmit={(e) => { e.preventDefault(); setMaker(makerDraft.trim()) }}
            className="inline-flex h-9 items-center gap-1 kob-cut border-2 border-ink-line bg-ink-raised px-2.5"
          >
            <span className="text-xs text-muted">@</span>
            <input
              value={makerDraft}
              onChange={(e) => setMakerDraft(e.target.value)}
              onBlur={() => setMaker(makerDraft.trim())}
              placeholder="somebody"
              aria-label="Made by which person"
              className="w-28 bg-transparent text-xs font-semibold placeholder:text-white/30 focus:outline-none"
            />
          </form>
        </div>
      </section>

      {/* What kind of thing, and in what order */}
      {/*
        * Not sticky any more, and that is a real change rather than an
        * oversight. This row followed you down the page; a tab is
        * attached to the panel under it, so a sticky one slides off its
        * own panel the moment you scroll and the shape it promises
        * comes apart. Tabs or sticky, not both.
        */}
      <TabRow label="Which kind">
        {kinds.map((one) => (
          <Tab
            key={one}
            on={kind === one}
            icon={one === 'all' ? undefined : kindIcons[one]}
            onClick={() => setKind(one)}
          >
            {one === 'all' ? 'Everything' : kindLabels[one]}
          </Tab>
        ))}

        <div className="ml-auto flex items-center gap-2 self-center pb-1 pl-3">
          <Select
            label="Sort the marketplace"
            value={sort}
            onChange={(next) => setSort(next as AssetSort)}
            className="w-40"
            align="right"
            options={[
              { value: 'new', label: 'Newest' },
              { value: 'used', label: 'Most used' },
              { value: 'rated', label: 'Best rated' },
              { value: 'cheap', label: 'Cheapest' },
            ]}
          />
        </div>
      </TabRow>

      <TabBed className="space-y-3">
      {/* What you asked for, and a way back out of it */}
      {filtering && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">
            {market.loading
              ? 'Looking'
              : `${formatCount(market.data?.length ?? 0)} ${market.data?.length === 1 ? 'result' : 'results'}`}
          </span>
          {debounced && <Crumb onClear={() => setTerm('')}>&ldquo;{debounced}&rdquo;</Crumb>}
          {maker && <Crumb onClear={() => { setMaker(''); setMakerDraft('') }}>by @{maker}</Crumb>}
          {kind !== 'all' && <Crumb onClear={() => setKind('all')}>{kindLabels[kind]}</Crumb>}
          <button onClick={clearAll} className="text-xs font-bold text-link hover:underline">
            Clear all
          </button>
        </div>
      )}

      {/* Kobblon's own shelf, when nothing has been asked for */}
      {!filtering && !!official.data?.length && (
        <Sheet
          plain
          title="Made by Kobblon"
          icon={faShapes}
          all="See all"
          onAll={() => { setMaker('kobblon'); setMakerDraft('kobblon') }}
        >
          <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1 kob-scroll">
            {official.data.map((item) => (
              <div key={item.id} className="w-40 shrink-0 sm:w-44">
                <AssetTile item={item} />
              </div>
            ))}
          </div>
        </Sheet>
      )}

      {!filtering && (
        <Head>
          {sort === 'new' ? 'Just uploaded'
            : sort === 'used' ? 'Used the most'
              : sort === 'rated' ? 'Rated the best'
                : 'Cheapest first'}
        </Head>
      )}

      {market.loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}
        </div>
      )}

      {market.error && <ErrorState message={market.error} onRetry={market.reload} />}

      {!market.loading && !market.error && !market.data?.length && (
        <Sheet plain>
          <EmptyState
            mood="noResults"
            title={filtering ? 'Kobby could not find anything' : 'Nothing here yet'}
            body={
              filtering
                ? 'Nothing matches all of that. Try fewer words, or clear a filter.'
                : 'Be the first to upload something people can build with.'
            }
            action={filtering
              ? <Button variant="subtle" onClick={clearAll}>Clear the filters</Button>
              : undefined}
          />
        </Sheet>
      )}

      {!!market.data?.length && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {paged.slice.map((item) => <AssetTile key={item.id} item={item} />)}
          </div>
          {paged.pages > 1 && (
            <div className="flex justify-center pt-1">
              <Pages page={paged.page} pages={paged.pages} onGo={paged.go} label="Pages of the marketplace" />
            </div>
          )}
        </>
      )}
      </TabBed>
    </div>
  )
}

/** One thing you have asked for, with a way to take it back off. */
function Crumb({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-ink-hover px-2.5 text-xs font-bold">
      {children}
      <button onClick={onClear} aria-label="Remove this filter" className="text-white/45 hover:text-white">
        <Glyph icon={faXmark} />
      </button>
    </span>
  )
}

/* -------------------------------------------------------------- inventory */

export function CreateInventory() {
  useTitle('Inventory', CREATE)
  const { inventory } = useHub()
  const [kind, setKind] = useState<AssetKind | 'all'>('all')

  const shown = (inventory.data ?? []).filter((item) => kind === 'all' || item.kind === kind)
  /* In the browser: `my_inventory` hands back the lot in one query, so
     this decides which twenty-five of them are drawn. Five rows of the
     widest grid. */
  const paged = usePaged(shown, 25)

  return (
    <div className="space-y-5">
      <HubBar
        icon={faBoxOpen}
        title="Inventory"
        action={<Button variant="white" size="sm" icon={faShapes} to="/create/marketplace">Marketplace</Button>}
      />

      <TabRow label="Which kind">
        {kinds.map((one) => (
          <Tab
            key={one}
            on={kind === one}
            icon={one === 'all' ? undefined : kindIcons[one]}
            onClick={() => setKind(one)}
          >
            {one === 'all' ? 'Everything' : kindLabels[one]}
          </Tab>
        ))}
        <span className="ml-auto self-center pb-1 pl-3 text-xs font-bold text-muted">
          {formatCount(shown.length)} {shown.length === 1 ? 'thing' : 'things'}
        </span>
      </TabRow>

      <TabBed className="space-y-3">
      {inventory.loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}
        </div>
      )}

      {!inventory.loading && !shown.length && (
        <Sheet plain>
          <EmptyState
            mood="noResults"
            title="Nothing here yet!"
            body="Take something from the Marketplace and it lands right here, free or paid."
            action={<Button to="/create/marketplace">Open the marketplace</Button>}
          />
        </Sheet>
      )}

      {!!shown.length && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {paged.slice.map((item) => <AssetTile key={item.id} item={item} owned />)}
        </div>
      )}

      {paged.pages > 1 && (
        <div className="flex justify-center">
          <Pages page={paged.page} pages={paged.pages} onGo={paged.go} label="Pages of things" />
        </div>
      )}
      </TabBed>
    </div>
  )
}

/* -------------------------------------------------------------- analytics */

export function CreateAnalytics() {
  useTitle('Analytics', CREATE)
  const { profile } = useAuth()
  const { target } = useWorkingAs()
  const rows = useAsync(
    async () => (target
      ? communityAnalytics(target.id)
      : profile ? creatorAnalytics(profile.id) : []),
    [profile?.id, target?.id],
  )

  const views = (rows.data ?? []).reduce((sum, row) => sum + Number(row.views ?? 0), 0)
  const uses = (rows.data ?? []).reduce((sum, row) => sum + Number(row.uses ?? 0), 0)
  const asking = (rows.data ?? []).reduce((sum, row) => sum + Number(row.pending_requests ?? 0), 0)
  const askedOn = (rows.data ?? []).filter((row) => Number(row.pending_requests ?? 0) > 0).length

  return (
    <div className="space-y-5">
      <HubBar
        icon={faChartSimple}
        title="Analytics"
        action={<Button variant="white" size="sm" icon={faUpload} to="/create/uploads">My Uploads</Button>}
      />

      {!!rows.data?.length && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={faEye} label="Views" value={formatCount(views)} />
          <Stat icon={faHandPointer} label="Uses" value={formatCount(uses)} />
          <Stat icon={faUpload} label="Items counted" value={formatCount(rows.data.length)} />
          <Stat
            icon={faClock}
            tone={asking > 0 ? 'text-warn-bright' : undefined}
            label="Asking to use"
            value={formatCount(asking)}
            note={askedOn > 0 ? `Across ${askedOn} ${askedOn === 1 ? 'item' : 'items'}` : undefined}
          />
        </div>
      )}

      {rows.loading && <Skeleton className="h-40 rounded-2xl" />}

      {!rows.loading && !rows.data?.length && (
        <Sheet>
          <EmptyState
            mood="noResults"
            title="Nothing to measure yet!"
            body="Upload something and its numbers appear here."
          />
        </Sheet>
      )}

      {!!rows.data?.length && (
        <Sheet>
          <div className="hidden grid-cols-[1fr_6rem_6rem_7rem] gap-3 border-b-2 border-ink-line bg-ink-raised/60 px-4 py-2.5 text-mini font-extrabold uppercase tracking-wide text-muted sm:grid">
            <span>Item</span>
            <span className="text-right">Views</span>
            <span className="text-right">Uses</span>
            <span className="text-right">Asking to use</span>
          </div>
          <ul>
            {rows.data.map((row) => (
              <li
                key={row.asset_id}
                className="grid grid-cols-[1fr_auto] items-center gap-3 border-b border-ink-line px-4 py-3 transition-colors last:border-0 hover:bg-ink-hover sm:grid-cols-[1fr_6rem_6rem_7rem]"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <HubTile size="sm">
                    <Glyph icon={kindIcons[row.kind]} className="text-brand-bright" />
                  </HubTile>
                  <span className="min-w-0">
                    <Link
                      to={`/create/${contentTag(row.kind, row.content_id)}`}
                      className="block truncate text-sm font-bold hover:text-link"
                    >
                      {row.name}
                    </Link>
                    <span className="block font-mono text-mini text-muted">
                      {contentTag(row.kind, row.content_id)}
                    </span>
                  </span>
                </span>
                <span className="text-right text-sm font-bold tabular-nums">
                  {formatCount(Number(row.views))}
                </span>
                <span className="hidden text-right text-sm font-bold tabular-nums sm:block">
                  {formatCount(Number(row.uses))}
                </span>
                <span className="hidden text-right text-sm font-bold tabular-nums sm:block">
                  {/* A number, not a link. There is no requests page and no
                      function behind one, and a link to a page nobody built
                      lands on the content route below it and reads as a
                      broken asset. When requests get a screen, this becomes
                      a link again. */}
                  {Number(row.pending_requests) > 0
                    ? <span className="text-warn-bright">{formatCount(Number(row.pending_requests))}</span>
                    : <span className="text-muted">0</span>}
                </span>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  )
}
