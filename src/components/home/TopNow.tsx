import type { ReactNode } from 'react'
import { Picture } from '@/components/brand/Picture'
import { Link } from 'react-router-dom'
import { faCompass, faFire } from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Glyph } from '@/components/brand/Glyph'
import { Slab } from '@/components/ui/Slab'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { worldLink } from '@/lib/links'
import { WorldStats } from '@/components/worlds/WorldStats'
import { cn } from '@/lib/cn'
import { worldEmblem, worldThumbnail } from '@/lib/worldart'
import { WorldArt } from '@/components/worlds/WorldArt'
import type { World } from '@/types/db'

/**
 * What is being played, as a board rather than a fourth sliding shelf.
 *
 * Home had three rails of the same trending call sliced into eights, under
 * the headings "Being played right now", "More to look at" and "Still
 * more". The second two are not categories; they are what is left when you
 * cut a list of twenty-four into pieces and have to name the pieces. A
 * page that does that three times reads as one shelf repeated, and the one
 * thing the top of Home has that a shelf does not is room.
 *
 * So the busiest World gets the room - a cover big enough to look at - and
 * the four behind it sit beside it as a ranked list, which is the shape
 * "right now" actually has. Everything further down the ranking goes to
 * Discover, where looking through Worlds is the whole job.
 */


function Cover({ world, className }: { world: World; className?: string }) {
  // Its first picture may be a video, and then it plays muted here too.
  if (world.cover_is_video && world.cover_url) {
    return <WorldArt world={world} alt={world.name} />
  }
  return (
    <Picture
      src={worldThumbnail(world)}
      alt={world.name}
      className="h-full w-full"
      pictureClassName={cn('transition-transform duration-500', className)}
    />
  )
}

/** How it was rated, and how many are in it now. */
function Stats({ world, light }: { world: World; light?: boolean }) {
  return <WorldStats world={world} size="md" className={light ? 'text-[#fff]/75' : undefined} />
}

/*
 * With nothing behind it the lead keeps roughly the width it would have
 * had beside the list. Letting it take the whole page makes one World fill
 * the screen, which reads as a billboard for the only thing here rather
 * than as the top of a ranking.
 */

/**
 * The busiest World, with the room to be looked at - and no more room than
 * that.
 *
 * Staw, on the wide ones: a rectangle is never bigger than the one on
 * Discover. That one is `22rem` across, so this is too, rather than the
 * 1.6fr of a wide page it used to take, which on a desktop was twice the
 * size of every other rectangle on the site.
 */
function Lead({ world }: { world: World }) {
  return (
    <Link
      to={worldLink(world)}
      className="group relative block aspect-[16/10] w-full max-w-[22rem] overflow-hidden rounded-2xl border-2 border-ink-line bg-media transition-colors hover:border-brand sm:aspect-[16/9]"
    >
      <Cover world={world} className="group-hover:scale-[1.03]" />

      <span className="absolute inset-x-0 bottom-0 flex items-end gap-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-16">
        <Picture
          src={worldEmblem(world)}
          alt={world.name}
          className="h-12 w-12 shrink-0 rounded-xl border-2 border-white/20"
        />
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-extrabold text-[#fff] sm:text-xl">
            {world.name}
          </span>
          <Stats world={world} light />
        </span>
      </span>
    </Link>
  )
}

/** One of the four behind it: the place, the mark, the name, the numbers. */
function Runner({ world, place }: { world: World; place: number }) {
  return (
    <Link
      to={worldLink(world)}
      className="group flex items-center gap-3 rounded-xl border-2 border-ink-line bg-ink-card p-2 transition-colors hover:border-brand/60 hover:bg-ink-hover"
    >
      <span className="w-4 shrink-0 text-center font-display text-sm font-extrabold text-muted">
        {place}
      </span>
      {/* The square slot takes the square picture. It was handed the wide
          one, so a 16/9 thumbnail was cropped to a 48px box and every
          runner showed the middle third of a cover. */}
      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 border-ink-line bg-media">
        <Picture
          src={worldEmblem(world)}
          alt=""
          className="h-full w-full"
          pictureClassName="transition-transform duration-500 group-hover:scale-[1.06]"
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{world.name}</span>
        <Stats world={world} />
      </span>
    </Link>
  )
}

export function TopNow({ worlds, loading, inside, className }: {
  worlds: World[]
  loading?: boolean
  className?: string
  /** One section of the home page's single card, not a card of its own. */
  inside?: boolean
}) {
  if (loading) {
    return (
      <Box inside={inside} className={className} aside={null}>
        <div className="grid max-w-4xl gap-4 sm:grid-cols-[22rem_minmax(0,1fr)]">
          <Skeleton className="aspect-[16/10] w-full max-w-[22rem] rounded-2xl sm:aspect-[16/9]" />
          <div className="hidden flex-col gap-2 sm:flex">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
          </div>
        </div>
      </Box>
    )
  }

  const [lead, ...behind] = worlds

  return (
    /* A named box, like every other block on this page. It was a kicker, a
       big heading and a link floating over the cards, which is the one
       shape `docs/compact.md` rule one exists to get rid of. */
    <Box
      inside={inside}
      className={className}
      aside={!!lead && (
        <Link to="/discover" className="text-xs font-bold text-link hover:underline">
          Discover more
        </Link>
      )}
    >

      {!lead ? (
        <Card>
          <EmptyState
            mood="construction"
            title="Nothing to suggest yet"
            body="When people publish Worlds, the ones being played land here."
            action={<Button to="/discover" icon={faCompass}>See what there is</Button>}
          />
        </Card>
      ) : (
        <div className={cn('grid gap-4', behind.length > 0 ? 'max-w-4xl sm:grid-cols-[22rem_minmax(0,1fr)]' : 'sm:max-w-[22rem]')}>
          <Lead world={lead} />
          {behind.length > 0 && (
            <div className="flex flex-col gap-2">
              {behind.slice(0, 4).map((world, i) => (
                <Runner key={world.id} world={world} place={i + 2} />
              ))}
            </div>
          )}
        </div>
      )}
    </Box>
  )
}

/**
 * The block this sits in: a card of its own, or one section of the home
 * page's single card. Same name on it either way.
 */
function Box({ inside, aside, className, children }: {
  inside?: boolean
  aside?: ReactNode
  className?: string
  children: ReactNode
}) {
  if (!inside) {
    return (
      <Slab
        className={cn('mb-4', className)}
        title="Being played right now"
        icon={faFire}
        aside={aside}
      >
        {children}
      </Slab>
    )
  }

  return (
    <section className={cn('border-b-2 border-ink-line/70 px-3 py-3 last:border-b-0', className)}>
      <div className="mb-2 flex items-center gap-2.5">
        <h2 className="flex min-w-0 items-center gap-2 font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
          <Glyph icon={faFire} className="text-mini text-white/40" />
          Being played right now
        </h2>
        {aside && <div className="ml-auto shrink-0">{aside}</div>}
      </div>
      {children}
    </section>
  )
}
