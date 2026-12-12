import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faPlay } from '@fortawesome/free-solid-svg-icons'
import { Icon } from '@/components/brand/Icon'
import { Button } from '@/components/ui/Button'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { flickFeed, flickItemPoster, flicksBy, type Flick } from '@/lib/api'
import { flickTag } from '@/lib/kinds'
import { cn } from '@/lib/cn'

/**
 * Somebody's flicks, as a grid of stills.
 *
 * Staw: "we should add a 'flicks!' tab onto the homepage next to
 * community and on the people's profile too (and u see all of their
 * flicks and when u click on it it leads to the flicks page to see that
 * flick)".
 *
 * So each tile is a link to `/flicks/FLK-12` and nothing opens in place.
 * The column is where a flick is watched - with its sound, its comments
 * and the next one underneath - and a second, smaller way of watching
 * one on a profile would be two things to build and two to keep right.
 */
export function FlickShelf({ ownerId, mine, className }: {
  /**
   * Whose flicks. Left out, it is the feed - what is going around
   * rather than what one person has put up.
   *
   * Staw: "on somebody's flicks tab on their profile then it should
   * only show their flicks on that tab, and for the homepage tab it
   * should be ur feed recommended flicks, not only yours". A card on
   * the homepage showing you your own work is a card with nothing in
   * it to find, which is the same argument the feed itself makes by
   * leaving your own out.
   */
  ownerId?: string
  /** Yours, so the empty state offers the thing to do about it. */
  mine?: boolean
  className?: string
}) {
  const [rows, setRows] = useState<Flick[] | null>(null)

  useEffect(() => {
    let live = true
    setRows(null)
    const asking = ownerId ? flicksBy(ownerId, 60) : flickFeed([], 24)
    void asking.then((all) => { if (live) setRows(all) })
    return () => { live = false }
  }, [ownerId])

  if (!rows) {
    return (
      <div className={cn('grid grid-cols-3 gap-2 sm:grid-cols-4', className)}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}
      </div>
    )
  }

  if (!rows.length) {
    return (
      <EmptyState
        mood={mine || !ownerId ? 'letsgo' : 'noResults'}
        title={!ownerId ? 'Nothing going round yet!'
          : mine ? 'No flicks yet!'
            : 'Nothing here yet!'}
        body={ownerId && !mine
          ? 'They have not posted one yet.'
          : 'Take a picture in a World and put it up. It only takes a second.'}
        action={ownerId && !mine ? undefined : <Button to="/flicks">Open Flicks</Button>}
        className={className}
      />
    )
  }

  return (
    <div className={cn('grid grid-cols-3 gap-2 sm:grid-cols-4', className)}>
      {rows.map((one) => {
        const first = one.items[0]
        const still = first ? flickItemPoster(first) : null
        return (
          <Link
            key={one.id}
            to={`/flicks/${flickTag(one.content_id)}`}
            title={one.caption ?? flickTag(one.content_id)}
            className="group relative block aspect-[4/5] overflow-hidden rounded-xl border-2 border-ink-line bg-ink transition-colors hover:border-brand"
          >
            {still && (
              <img
                src={still}
                alt={one.caption ?? 'A flick'}
                loading="lazy"
                draggable={false}
                /* The same deterrent the feed uses. It is not protection
                   and `FlickScreen` says why. */
                onContextMenu={(e) => e.preventDefault()}
                className="h-full w-full select-none object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            )}

            {first?.kind === 'clip' && (
              <span className="pointer-events-none absolute inset-0 grid place-items-center">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white/90">
                  <Glyph icon={faPlay} />
                </span>
              </span>
            )}

            {one.items.length > 1 && (
              <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[0.65rem] font-black">
                {one.items.length}
              </span>
            )}

            {!!one.caption && (
              <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-ink/90 to-transparent px-2 pb-1.5 pt-6 text-[0.7rem] font-bold">
                {one.caption}
              </span>
            )}

            {!still && (
              <span className="grid h-full place-items-center">
                <Icon name="flicks" className="h-6 w-6 opacity-40" />
              </span>
            )}
          </Link>
        )
      })}
    </div>
  )
}
