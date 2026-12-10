import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * The categories down the side of a picker card, as pictures.
 *
 * Staw: "i dont want a horizontal scrOlLING bar with TEXT i want a vertical
 * ICON categories", and then: "i want the same category thing design for
 * gifs & stickers". So one rail, three cards - emoji, GIFs, stickers - and
 * a fourth picker added later cannot invent a fourth way of saying the same
 * thing.
 *
 * A row of words above a grid is a second thing to read before you reach
 * the first, and it scrolled sideways, which is the one gesture nobody
 * makes on purpose.
 */
export function PickerRail({ items, value, onPick }: {
  items: { id: string; label: string; face: ReactNode }[]
  value: string | null
  onPick: (id: string) => void
}) {
  if (items.length < 2) return null

  return (
    <div className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-ink-line py-2 kob-scroll">
      {items.map((one) => (
        <button
          key={one.id}
          type="button"
          /* Mousedown with the default prevented, like every control on
             these cards: the writing box has to keep the caret. */
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(one.id)}
          title={one.label}
          aria-label={one.label}
          aria-current={value === one.id}
          className={cn(
            'grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg text-lg leading-none transition-colors',
            value === one.id ? 'bg-brand/25' : 'opacity-60 hover:bg-white/10 hover:opacity-100',
          )}
        >
          {one.face}
        </button>
      ))}
    </div>
  )
}
