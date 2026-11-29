import { Skeleton } from '@/components/ui/States'
import { Price } from '@/components/brand/Currency'
import { WornPicture } from '@/components/catalog/WornPicture'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import type { AvatarItem } from '@/types/db'
import { cn } from '@/lib/cn'

/**
 * The shop, drifting downwards.
 *
 * Things to wear are a catalogue rather than a shelf, so they come down the
 * page in a grid the way a catalogue does, slowly enough to read. The grid is
 * laid out twice and moved by exactly one copy, so the loop has no seam, and
 * the top and bottom are faded with a mask rather than a painted gradient so
 * it sits on whatever is behind it.
 *
 * It used to draw each thing on a face, because the old flat avatar was
 * made of pasted layers and a hat lying on its own told nobody what it
 * looked like worn. A Catalog item is a picture of itself - a shirt is the
 * shirt - so it is shown as it is, and the thing it goes on is three
 * dimensional now and far too heavy to draw fourteen of on a landing page.
 */
export function CatalogShelf({ items, loading }: { items: AvatarItem[]; loading: boolean }) {
  const still = useReducedMotion()

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <Skeleton key={i} className="aspect-[4/5] rounded-2xl" />
        ))}
      </div>
    )
  }

  // Enough to fill the window twice over, however few there are.
  const run = items.length >= 8 ? items : Array.from(
    { length: Math.ceil(8 / Math.max(1, items.length)) },
    () => items,
  ).flat()

  const grid = (aria?: boolean) => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-hidden={aria || undefined}>
      {run.map((item, i) => (
        <Card key={`${aria ? 'again' : 'first'}-${item.id}-${i}`} item={item} />
      ))}
    </div>
  )

  if (still) {
    return <div className="h-full overflow-y-auto pr-1 kob-scroll">{grid()}</div>
  }

  return (
    <div
      className="group relative h-full overflow-hidden"
      style={{
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent, black 5rem, black calc(100% - 5rem), transparent)',
        maskImage:
          'linear-gradient(to bottom, transparent, black 5rem, black calc(100% - 5rem), transparent)',
      }}
    >
      <div
        className={cn(
          'flex flex-col gap-4 animate-ticker will-change-transform',
          'group-hover:[animation-play-state:paused]',
        )}
        style={{ animationDuration: `${Math.max(40, run.length * 6)}s` }}
      >
        {grid()}
        {grid(true)}
      </div>
    </div>
  )
}

function Card({ item }: { item: AvatarItem }) {
  return (
    <article
      className={cn(
        'group/card relative overflow-hidden border-2 border-b-4 border-ink-line bg-ink-raised',
        'rounded-[1.4rem_0.6rem_1.4rem_0.6rem] transition-transform duration-150',
        'hover:-translate-y-1 hover:rotate-[-1deg]',
      )}
    >
      {/*
       * `WornPicture`, not the item's own file. A shirt's own file is the
       * template sheet, and this shelf was showing nine of them: flat
       * unwrapped squares with "LEFT ARM" written on them, which is both
       * not what the thing looks like and the one file a buyer is paying
       * for. `WornPicture` shows the saved 2D card, and draws the garment
       * on the mannequin in this tab when there is none.
       */}
      <div className="relative grid aspect-square place-items-center overflow-hidden bg-ink p-3">
        <WornPicture item={item} />

        {/* The price sits on the picture, on its own little tag. */}
        <span
          className="absolute bottom-1.5 right-1.5 rounded-full border-2 border-ink-line bg-gem px-2 py-0.5 text-xs font-extrabold text-on-art shadow-md"
          style={{ transform: 'rotate(-3deg)' }}
        >
          <Price amount={item.price} markClassName="h-[0.85em] w-[0.85em]" />
        </span>
      </div>

      <div className="px-2.5 pb-2.5 pt-2">
        <p className="truncate font-display text-sm font-extrabold leading-tight">{item.name}</p>
        <p className="truncate text-[0.7rem] font-bold text-muted">@{item.creator_username}</p>
      </div>
    </article>
  )
}
