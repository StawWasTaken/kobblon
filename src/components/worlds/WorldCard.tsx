import { Glyph } from '@/components/brand/Glyph'
import { Picture } from '@/components/brand/Picture'
import { faPlay } from '@fortawesome/free-solid-svg-icons'
import { play } from '@/lib/app'
import { buttonLook } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { Link } from 'react-router-dom'
import { worldLink } from '@/lib/links'
import { WorldStats } from '@/components/worlds/WorldStats'
import { cn } from '@/lib/cn'
import { worldEmblem } from '@/lib/worldart'
import { WorldBy } from '@/components/worlds/WorldBy'
import type { World } from '@/types/db'

/**
 * A World, the one way a World is drawn: the square emblem, the name under
 * it, and the numbers under that.
 *
 * Staw, on the panel this replaces: "most liked, just published and being
 * played doesnt use a correct way to display worlds. this one isnt valid".
 * What was there was a bordered card with the picture let into the top of
 * it and two clamped lines of description under the name - the shape every
 * platform's browse grid has, and the shape a shelf of them does not read
 * as. Beside `WorldTile` on the same page it was plainly a second way of
 * drawing the same thing, which round 339 says there is not.
 *
 * So there is one drawing now and this is it, at whatever width it is given:
 * a grid cell, or the fixed width `WorldTile` hands it on a shelf. No card
 * around it, no description, no genre tag - the emblem is the thing being
 * looked at, and a border drawn round the whole card fights the border on
 * the emblem.
 */
export function WorldCard({
  world, creator = true, className,
}: {
  world: World
  /** "By somebody" under the name. Off on a shelf, where it is noise. */
  creator?: boolean
  className?: string
}) {
  /*
   * Only ever on your own Worlds: `worlds_read` lets nobody else see an
   * unpublished row, so this cannot appear on somebody else's profile.
   * Drawn because without it the Creator Hub and your own profile show
   * drafts beside published Worlds with nothing saying which is which.
   */
  const draft = world.is_published === false

  /* Safe with no provider: the context's own default is a no-op, so this
     mounts in the Launcher's window the same as it does on a page. */
  const say = useToast()

  return (
    <article
      className={cn(
        /*
         * Hovering lifts it into a card of its own.
         *
         * Staw, with two Roblox screenshots: "when you hover a world then
         * it does this ... so theres, like on youtube, a stroke or
         * whatever coming out from it getting around it and it gets
         * slightly bigger with the play button".
         *
         * `z-20` because the panel below grows past the card's own box
         * and must come over the cards beside it, not under them.
         */
        'group relative min-w-0 transition-transform duration-200',
        'hover:z-20 hover:scale-[1.03]',
        className,
      )}
    >
      {/*
        * The panel that grows out from behind.
        *
        * Drawn as a thing of its own rather than a border on the card,
        * because it has to reach past the card on all four sides and
        * leave room under it for the Play. Behind everything and takes no
        * presses.
        *
        * It is clipped by whatever holds the card, so a horizontal shelf
        * has to reserve the room: `Shelf` carries the padding for it.
        */}
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-x-2 -bottom-12 -top-2 -z-10 kob-cut-lg border-2 border-brand bg-ink-raised opacity-0 shadow-lift transition-opacity duration-200 group-hover:opacity-100"
      />

      <Link
        to={worldLink(world)}
        className="relative block aspect-square overflow-hidden kob-cut border-2 border-ink-line bg-media transition-colors group-hover:border-brand"
      >
        <Picture
          src={worldEmblem(world)}
          alt={world.name}
          className="h-full w-full"
          pictureClassName="transition-transform duration-300 group-hover:scale-[1.04]"
        />
        {draft && (
          <span className="absolute left-1.5 top-1.5 rounded-lg bg-ink/85 px-1.5 py-0.5 text-mini font-extrabold uppercase tracking-wide text-white/80">
            Draft
          </span>
        )}
      </Link>

      <Link
        to={worldLink(world)}
        className="mt-1.5 block line-clamp-2 text-sm font-bold leading-tight hover:text-link"
      >
        {world.name}
      </Link>

      {/*
        * Each on its own line, in a block of its own.
        *
        * Both of these render inline, so side by side in the same flow
        * they sat on one line and the rating ran off the end of the card.
        * Staw: "the rates must be under". A `flex` class on them would not
        * have done it - `cn` joins, so it would have landed beside their
        * own `inline-flex` and the stylesheet would have picked.
        */}
      {creator && (
        <div className="min-w-0">
          <WorldBy world={world} className="text-xs text-muted" />
        </div>
      )}

      <div className="mt-0.5">
        <WorldStats world={world} />
      </div>

      {/*
        * Play, in the room the panel made.
        *
        * It has to *do* something, which is why this is here rather than
        * drawn over the card from outside: the whole card is a link, so
        * anything on top of it opens the World's page instead. This is a
        * real button and it launches.
        *
        * `play(world.id)` and nothing else. It builds a `kobblon://play`
        * link, which the Launcher answers itself - so the same button
        * works on the website and inside the Launcher's own window with
        * no prop and no branch. Their round 117 asked for exactly that.
        */}
      <div className="pointer-events-none absolute inset-x-0 top-full flex justify-center pt-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void play(world.id, () => {
              say('Kobblon is not installed on this machine. The download page has it.', 'info')
            })
          }}
          /* `enter` is the system's own "going into a World", which is
             what this is. Hand-rolled classes here would be a second
             way of drawing the loudest button Kobblon has. */
          className={cn(buttonLook('enter', 'sm'), 'pointer-events-auto gap-1.5')}
        >
          <Glyph icon={faPlay} className="text-xs" />
          Play
        </button>
      </div>
    </article>
  )
}
