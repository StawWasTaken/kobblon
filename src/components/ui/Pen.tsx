import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * The one shape anybody writes into on Kobblon.
 *
 * Staw drew it: the pickers are little tabs tucked behind the top edge of
 * the box, and the send arrow lives inside the box at the bottom right.
 * "i wanna completely redesign & uniformize (put it in ur design system
 * too) the post/chat ui". One shape for a chat message, a wall post, a
 * Community announcement and a comment, so somebody who has typed into one
 * of them has typed into all of them.
 *
 * What it is made of, and why:
 *
 *   * **The tabs tuck under.** The strip is drawn first and pulled down
 *     behind the box, which is painted over it. That is the whole effect -
 *     no image, no shape - and it is the same trick `Folder` uses, upside
 *     down. It says the pickers belong to this box and not to the page.
 *   * **The arrow is inside.** A send button outside the box makes the box
 *     one control in a row of three; inside, the box is the thing and the
 *     arrow is how you finish. The padding on the right is what keeps the
 *     writing off it.
 *   * **It owns no state.** Which card is open, what is typed and whether
 *     a send is allowed are the caller's; this is the shape they are
 *     arranged in.
 */
export function Pen({ tools, children, send, note, lit, className, boxClassName }: {
  /** The picker buttons, as `PenTab`s. Left out, there is no strip. */
  tools?: ReactNode
  /** The writing itself: a `WritingBox`, a textarea, whatever fits. */
  children: ReactNode
  /** The send button, drawn in the bottom right corner of the box. */
  send?: ReactNode
  /** A line under the writing and over the arrow: a count, a warning. */
  note?: ReactNode
  /** Whether the box is being written in, so it can wear the brand edge. */
  lit?: boolean
  className?: string
  boxClassName?: string
}) {
  return (
    <div className={cn('relative', className)}>
      {!!tools && (
        /* Pulled down so its bottom goes behind the box. `pb-3` is that
           hidden strip: it is what makes the tabs read as attached rather
           than as three buttons floating above a field. */
        <div className="relative z-0 -mb-2 flex items-end gap-1 pb-2 pl-3">
          {tools}
        </div>
      )}

      <div
        className={cn(
          'relative z-10 rounded-2xl border-2 bg-ink/40 transition-colors',
          lit ? 'border-brand/60' : 'border-ink-line',
          boxClassName,
        )}
      >
        {children}
        {note}
        {send && <div className="absolute bottom-2 right-2">{send}</div>}
      </div>
    </div>
  )
}

/**
 * One picker tab on the strip: stickers, GIFs, emoji.
 *
 * It presses on mousedown with the default prevented, because the box has
 * to keep the caret - opening a card must not move where the next emoji
 * lands. That is not a detail of the chat window, it is true of every
 * writing box, so it lives here rather than at each call site.
 */
export function PenTab({ on, onPress, label, children }: {
  on?: boolean
  onPress: () => void
  label: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => { e.preventDefault(); onPress() }}
      title={label}
      aria-label={label}
      aria-expanded={on}
      className={cn(
        'grid h-8 w-10 place-items-center rounded-t-xl border-2 border-b-0 pb-0.5 transition-colors',
        on
          ? 'border-ink-line bg-ink-card text-white'
          : 'border-transparent bg-ink-raised/70 text-white/60 hover:bg-ink-raised hover:text-white',
      )}
    >
      {children}
    </button>
  )
}
