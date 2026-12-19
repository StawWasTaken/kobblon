import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faStar, faSliders, faPlus, faCloudArrowUp, faPenRuler, faBookmark, faEye, faFilm, faNoteSticky,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Page } from '@/components/layout/AppShell'
import { BrowseRail, BrowseFrame } from '@/components/browse/BrowseRail'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Slab } from '@/components/ui/Slab'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, SpaceCardSkeleton } from '@/components/ui/States'
import { WorldCard } from '@/components/worlds/WorldCard'
import { MediaGallery } from '@/components/media/MediaWall'
import { formatCount } from '@/lib/format'
import { worldTag } from '@/lib/kinds'
import { cn } from '@/lib/cn'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { keptStickers, listFavouriteWorlds, myMedia, myMediaFolders, myStickers, myWorlds } from '@/lib/api'
import { Folders } from '@/components/media/Folders'
import { mediaPoster } from '@/lib/api'
import { Pages } from '@/components/ui/Pages'
import { usePaged } from '@/hooks/usePaged'
import { PublishFlick } from '@/components/flicks/PublishFlick'
import { StickerShelves } from '@/components/stickers/StickerShelves'
import { useTitle } from '@/hooks/useTitle'
import { overlayButton } from '@/lib/overlay'

type Shelf = 'Published' | 'Drafts' | 'Saved' | 'Media' | 'Stickers'

/**
 * The three shelves, each said in its own words.
 *
 * The page used to carry three number tiles that were also the switch, which
 * is two jobs in one control: a count that is pressable reads as a filter
 * and a filter that counts reads as a statistic, and neither one wins. The
 * rail counts and switches the way it does on the Catalog, Discover, People
 * and Settings, and the numbers worth standing alone - what the published
 * ones have come to - stand alone above it.
 */
const SHELVES: { name: Shelf; note: string; empty: { title: string; body: string } }[] = [
  {
    name: 'Published',
    note: 'Out there, live, and anybody can play them!',
    empty: {
      title: 'Nothing published yet!',
      body: 'Build one in Workspace and hit publish. It turns up here, open to everybody!',
    },
  },
  {
    name: 'Drafts',
    note: 'Yours and yours alone, until you say otherwise.',
    empty: {
      title: 'No drafts in here!',
      body: 'Anything you have started but not published waits here. Nobody else can get at it!',
    },
  },
  {
    name: 'Saved',
    note: 'Built by somebody else. Kept by you!',
    empty: {
      title: 'Nothing saved yet!',
      body: 'Hit the star on any World you like and it lands here, ready for next time.',
    },
  },
  {
    /*
     * Stickers were a shelf on the rail and not a row in here, so
     * `SHELVES.find(...)!` handed back undefined and the page threw
     * "can't access property note" the moment somebody pressed it.
     * Staw: "the stickers page doesnt open". A `!` on a `find` is a
     * promise that the two lists stay in step, and nothing was keeping
     * them in step.
     */
    name: 'Stickers',
    note: 'The ones you drew, and the ones you kept!',
    empty: {
      title: 'No stickers yet!',
      body: 'Draw one, or tap any sticker somebody sends you to keep it.',
    },
  },
  {
    name: 'Media',
    note: 'Every clip and screenshot you have ever kept, published or not.',
    empty: {
      title: 'Nothing kept yet!',
      body: 'Grab a clip or a screenshot in any World and it lands here. Tied to your account, so it follows you anywhere!',
    },
  },
]

/** A number with its name under it, for the two facts the page is about. */
function Fact({ icon, value, label }: { icon: typeof faEye; value: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <Glyph icon={icon} className="text-sm text-brand-bright" />
      <span>
        <span className="block font-display text-lg font-extrabold leading-none tabular-nums">
          {value}
        </span>
        <span className="block text-xs text-muted">{label}</span>
      </span>
    </div>
  )
}

export default function Library() {
  useTitle('Library')
  const { profile } = useAuth()
  const [shelf, setShelf] = useState<Shelf>('Published')

  const mine = useAsync(async () => (profile ? myWorlds() : []), [profile?.id])
  const saved = useAsync(
    async () => (profile ? listFavouriteWorlds(profile.id) : []),
    [profile?.id],
  )
  /*
   * Media is the one shelf here that is not a World, and the only list on
   * the platform that shows something nobody else can see - a picture is
   * private until its owner publishes it, so this is where the unpublished
   * ones live. Clips are in the same list, because to the person who kept
   * them they are the same thing: what the Launcher took out of a World.
   *
   * It is read by account, which is the whole of Staw's "even if u change
   * devices ... your clips ALWAYS stay with ur account": nothing here asks
   * the machine anything.
   */
  const shots = useAsync(async () => (profile ? myMedia(96) : []), [profile?.id])
  /*
   * Folders. Staw: "make it so u can create & edit & delete folders
   * (except the ones automatically created like brixbacks)". The
   * chosen one filters the list in the browser, because the list is
   * already in hand - 96 rows arrived in one query, so filtering is a
   * decision about what to draw rather than another ask.
   */
  const folders = useAsync(async () => (profile ? myMediaFolders() : []), [profile?.id])
  const [folder, setFolder] = useState<string | null>(null)
  const inFolder = (shots.data ?? []).filter((one) => !folder || one.folder_id === folder)

  const drafts = (mine.data ?? []).filter((one) => !one.is_published)
  const published = (mine.data ?? []).filter((one) => one.is_published)
  const visits = published.reduce((sum, one) => sum + (one.visit_count ?? 0), 0)

  const shelves: Record<'Published' | 'Drafts' | 'Saved', typeof published> = {
    Published: published,
    Drafts: drafts,
    Saved: saved.data ?? [],
  }
  /*
   * Both shelves page in the browser, because both lists are already in
   * hand: 96 pictures or every World you have built arrived in one query,
   * so paging is a decision about what to draw rather than another ask.
   * Twenty-four is four rows of the Media grid and six of the Worlds one.
   */
  const pictures = shelf === 'Media'
  const stuck = shelf === 'Stickers'
  const shown = pictures || stuck ? [] : shelves[shelf]
  /* Two of them rather than one over a union: a picture and a World are
     different rows and a single hook would hand back `Media[] | World[]`
     for both grids to narrow again. */
  /* Yours and the ones you kept. Both, because a picker that offers
     them together is a page that should show them together. */
  const stickers = useAsync(
    async () => (profile ? Promise.all([myStickers(200), keptStickers(200)]) : [[], []]),
    [profile?.id],
  )

  /* Publishing something to the feed. Staw: "people could also choose
     to publish their screenshots & clips (taken on kobblon, through
     library) to kobblon to that sort of feed thing". */
  const [posting, setPosting] = useState(false)
  const pagedShots = usePaged(inFolder, 24)
  const pagedWorlds = usePaged(shown, 24)
  const paged = pictures ? pagedShots : pagedWorlds
  /* No `!`: a shelf with no row in `SHELVES` falls back to the first
     one rather than taking the page down. */
  const here = SHELVES.find((one) => one.name === shelf) ?? SHELVES[0]
  /* Whichever list this shelf is actually waiting on. */
  const asking = (which: Shelf) => (
    which === 'Media' ? shots
      : which === 'Stickers' ? stickers
        : which === 'Saved' ? saved : mine
  )
  const loading = asking(shelf).loading
  /* How many are on the shelf you are looking at. The sticker shelf
     counts both its piles, or an empty state printed itself over a
     page that had stickers on it. */
  const held = pictures
    ? (shots.data ?? []).length
    : stuck
      ? ((stickers.data?.[0]?.length ?? 0) + (stickers.data?.[1]?.length ?? 0))
      : shown.length
  /* A count is a lie while the list is still arriving, so the rail shows a
     dash until it knows - the same rule the stat tiles were written with. */
  const count = (which: Shelf) => (
    asking(which).loading
      ? null
      : which === 'Media' ? (shots.data ?? []).length
        : which === 'Stickers'
          ? ((stickers.data?.[0]?.length ?? 0) + (stickers.data?.[1]?.length ?? 0))
          : shelves[which].length
  )

  return (
    <Page className="space-y-4">
      {/*
        * One row, not a band. Staw on Polytoria: "its compact, its
        * perfect" - and a page you open every day does not need a block
        * announcing which page you are on to somebody who pressed the link
        * to get here.
        */}
      <PageHeader
        tone="line"
        icon={faBookmark}
        title="Library"
        lead="Everything you have built, and everything you could not bear to let go of!"
        aside={
          <div className="flex items-center gap-5">
            <Fact icon={faCloudArrowUp} value={formatCount(published.length)} label="published" />
            <Fact icon={faEye} value={formatCount(visits)} label="visits" />
          </div>
        }
        /* On the Media shelf only. Flicks are pictures and clips out of
           a World, so the button belongs where they are and nowhere
           else - a Worlds shelf with "Put it in Flicks" on it is a
           control that would turn you away. */
        actions={pictures && !!shots.data?.length ? (
          <Button icon={faFilm} iconName="flicks" onClick={() => setPosting(true)}>
            Put it in Flicks
          </Button>
        ) : undefined}
      />

      <BrowseFrame
        rail={
          /*
            * Three rails, not one column of five.
            *
            * Staw: "id like the stuff about the worlds together & media
            * together & stickers together too". Published, Drafts and
            * Saved are all Worlds and read as one question; media and
            * stickers are two other things entirely, and an unbroken
            * column said they were all the same kind of thing.
            */
          <div className="space-y-4 lg:space-y-5">
            <BrowseRail
              label="Your Worlds"
              heading="Worlds"
              items={[
                { value: 'Published' as const, label: 'Published', icon: faCloudArrowUp, count: count('Published') },
                { value: 'Drafts' as const, label: 'Drafts', icon: faPenRuler, count: count('Drafts') },
                { value: 'Saved' as const, label: 'Saved', icon: faBookmark, count: count('Saved') },
              ]}
              value={shelf}
              onChange={setShelf}
              foot={
                /* Where a World comes from, under the Worlds rail - but
                   not while the shelf is empty, because the empty state
                   is already saying it louder and two Get Workspace
                   buttons on one screen is a page arguing with itself. */
                pictures || stuck || !shown.length ? null : (
                  <Card className="mt-3 p-4">
                    <p className="text-sm font-bold">Worlds are built in Workspace</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Build it on your machine, publish it, and it appears here.
                    </p>
                    <Button size="sm" variant="subtle" to="/download" icon={faPlus} className="mt-3">
                      Get Workspace
                    </Button>
                  </Card>
                )
              }
            />

            <BrowseRail
              label="Your media"
              heading="Media"
              items={[
                { value: 'Media' as const, label: 'Clips and pictures', icon: faFilm, count: count('Media') },
              ]}
              value={shelf}
              onChange={setShelf}
            />

            <BrowseRail
              label="Your stickers"
              heading="Stickers"
              /* Staw: "u can add to the library all of the stickers
                 youve saved". Yours and the ones you kept, which is
                 what the picker's two rails hold - this is the same
                 two, somewhere you can manage them. */
              items={[
                { value: 'Stickers' as const, label: 'Yours and kept', icon: faNoteSticky, count: count('Stickers') },
              ]}
              value={shelf}
              onChange={setShelf}
            />
          </div>
        }
      >
        {/*
          * The shelf's name is the box's own strip rather than a heading
          * floating in the gap above it. A heading in a gap needs the gap
          * to read as a heading, so every one costs a block of air; this
          * costs twenty-eight pixels and reads harder.
          */}
        <Slab
          title={shelf}
          icon={faBookmark}
          aside={
            <span className="text-tiny font-bold text-muted">
              {loading ? 'Looking…' : `${formatCount(held)} · ${here.note}`}
            </span>
          }
        >
        {mine.error && !pictures && <ErrorState message={mine.error} onRetry={mine.reload} />}
        {saved.error && shelf === 'Saved' && (
          <ErrorState message={saved.error} onRetry={saved.reload} />
        )}
        {shots.error && pictures && <ErrorState message={shots.error} onRetry={shots.reload} />}

        {loading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2].map((i) => <SpaceCardSkeleton key={i} />)}
          </div>
        )}

        {!loading && !held && !asking(shelf).error && (
          <Card>
            <EmptyState
              mood="noResults"
              title={here.empty.title}
              body={here.empty.body}
              /* No button on the sticker shelf: stickers are drawn in
                 the composer, not on a page here, and Get Workspace
                 under "No stickers yet!" sends people somewhere that
                 cannot help them. */
              action={
                shelf === 'Saved'
                  ? <Button variant="subtle" to="/discover" icon={faStar}>Go find some</Button>
                  : stuck
                    ? undefined
                    : pictures
                      ? <Button variant="subtle" to="/download" icon={faPlus}>Get the Launcher</Button>
                      : <Button to="/download" icon={faPlus}>Get Workspace</Button>
              }
            />
          </Card>
        )}

        {stuck && !loading && !!held && (
          <StickerShelves
            mine={stickers.data?.[0] ?? []}
            kept={stickers.data?.[1] ?? []}
            onChanged={stickers.reload}
          />
        )}

        {pictures && !loading && !!shots.data?.length && (
          <div className="space-y-4">
            <Folders
              folders={folders.data ?? []}
              at={folder}
              coverOf={(id) => {
                /* The newest thing in it. The list is already sorted
                   newest first, so the first match is the newest. */
                const one = (shots.data ?? []).find((m) => m.folder_id === id)
                return one ? mediaPoster(one) : null
              }}
              onPick={setFolder}
              onChanged={() => { folders.reload(); shots.reload() }}
            />
            {!folder && !!(folders.data ?? []).length && (
              <p className="pt-1 font-display text-tiny font-extrabold uppercase tracking-[0.18em] text-muted">
                Everything
              </p>
            )}
            {inFolder.length ? (
              <MediaGallery
                items={pagedShots.slice}
                mine
                folders={folders.data ?? []}
                onChanged={() => { shots.reload(); folders.reload() }}
              />
            ) : (
              <p className="rounded-2xl border-2 border-dashed border-ink-line px-4 py-8 text-center text-sm text-muted">
                Nothing in this folder yet. Put something in it!
              </p>
            )}
          </div>
        )}

        {!pictures && !!shown.length && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
            {/* Four across where there is room. Two columns of very large
                tiles is a shelf you scroll rather than a shelf you see. */}
            {pagedWorlds.slice.map((world) => (
              <div key={world.id} className="group/tile relative">
                <WorldCard world={world} />

                {shelf !== 'Saved' && (
                  <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover/tile:opacity-100">
                    <Link
                      to={`/create/worlds/${worldTag(world.content_id) || world.id}`}
                      aria-label={`Configure ${world.name}`}
                      title="Configure"
                      className={cn('grid h-8 w-8 place-items-center', overlayButton)}
                    >
                      <Glyph icon={faSliders} />
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {/* Under whichever grid is drawn, and only when there is more
            than one page of it: `Pages` draws nothing for a single page. */}
        {!loading && paged.pages > 1 && (
          <div className="mt-4 flex justify-center">
            <Pages
              page={paged.page}
              pages={paged.pages}
              onGo={paged.go}
              label={pictures ? 'Pages of pictures' : 'Pages of Worlds'}
            />
          </div>
        )}
        </Slab>
      </BrowseFrame>

      <PublishFlick
        open={posting}
        onClose={() => setPosting(false)}
        onPublished={() => { /* The feed is a page away; nothing to reload here. */ }}
      />
    </Page>
  )
}
