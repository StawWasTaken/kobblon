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
export function Pen({ tools, card, children, send, note, lit, className, boxClassName }: {
  /** The pickers, as `PenTab`s. Left out, there is no lid. */
  tools?: ReactNode
  /**
   * The open picker, floating over the page above the lid.
   *
   * Staw: "i rEALlY REALLY REALLYY dont like how the emoji & sticker
   * pickers appear for posts". They were a block that opened underneath
   * and shoved the wall down the page, so choosing a sticker moved the
   * thing you were about to post. This leaves the page where it is: the
   * card lifts out of the tab it belongs to, with a notch pointing back
   * at it, and lands over whatever is above.
   */
  card?: ReactNode
  /** The writing itself: a `WritingBox`, a textarea, whatever fits. */
  children: ReactNode
  /** The send button, drawn at the right end of the field. */
  send?: ReactNode
  /** A line over the field: a count, a warning. */
  note?: ReactNode
  /** Whether it is being written in, so it can wear the brand edge. */
  lit?: boolean
  className?: string
  boxClassName?: string
}) {
  return (
    <div className={cn('relative', className)}>
      {card && (
        <div className="absolute bottom-full left-0 z-30 mb-2.5 w-full max-w-md">
          <div className="animate-pop-in origin-bottom-left overflow-hidden kob-cut border-2 border-ink-line bg-ink-card shadow-[0_18px_44px_rgba(0,0,0,0.6)]">
            {card}
          </div>
          {/* The notch: a square of the card's own fill and stroke, turned
              forty five degrees and half buried, so the card reads as
              coming out of the tab rather than hovering near it. */}
          <span
            aria-hidden
            className="absolute -bottom-[7px] left-6 h-3 w-3 rotate-45 border-b-2 border-r-2 border-ink-line bg-ink-card"
          />
        </div>
      )}

      {!!tools && (
        /*
          * The lid: the pickers, directly against the top left corner,
          * with nothing behind each one. Its stroke runs on three sides
          * and the field's runs behind it, which is the same folder tab
          * the rest of Kobblon is built from - Staw: "it doesnt even look
          * like other UIs on kobblon". One idiom, not a second one
          * invented for the chat window.
          */
        <div className={cn(
          /*
            * Behind the box, with no bottom edge of its own, and tall
            * enough that the box covers a good chunk of it rather than
            * meeting it exactly. Two pixels of overlap left a notch at
            * the corner where the box's curve pulls away; a dozen cannot.
            * Staw: "just make it longer in height again to fix the
            * issue". Drawn in front instead, it left a stub of stroke
            * hanging past the box's rounded corner.
            *
            * Filled with the stroke's own colour, so it reads as a solid
            * tab rather than an outline with a hole in it.
            */
          'relative z-0 -mb-3 flex w-fit items-center gap-3.5 rounded-t-xl border-2 border-b-0 bg-ink-line px-3 pb-5 pt-1.5',
          lit ? 'border-brand' : 'border-ink-line',
        )}>
          {tools}
        </div>
      )}

      <div
        className={cn(
          /*
            * A stroke, not a slab. It is the same two pixels every other
            * field on this site wears; the thick grey frame I drew first
            * was me reading a mock-up's fill as a border.
            */
          /*
            * The box's left edge is the lid's left edge - one straight
            * line down the side, which is what Staw's mock-up shows once
            * he colours the lid in to point at it.
            *
            * Which is also why the top left corner is square and the
            * other three are round: a curve there pulls away from the
            * lid's straight left edge and leaves a notch between them,
            * and no amount of overlap closes it, because the gap is
            * beside the lid rather than under it.
            */
          /*
            * `ink-raised` rather than the `ink/40` this had: the same
            * colour to look at, since that was 40% of `ink` over a card,
            * and solid, which the deep overlap with the lid needs.
            */
          'relative z-10 flex items-center gap-2 rounded-xl border-2 bg-ink-raised px-3.5 py-2 transition-colors',
          !!tools && 'rounded-tl-none',
          lit ? 'border-brand' : 'border-ink-line',
          boxClassName,
        )}
      >
        <div className="min-w-0 flex-1 text-note">
          {children}
          {note}
        </div>
        {send}
      </div>
    </div>
  )
}

/**
 * One picker on the lid: stickers, GIFs, emoji.
 *
 * Nothing behind it. It presses on mousedown with the default prevented,
 * because the box has to keep the caret - opening a card must not move
 * where the next emoji lands. That is true of every writing box, so it
 * lives here rather than at each call site.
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
        'grid h-5 w-5 shrink-0 place-items-center transition-opacity',
        on ? 'opacity-100' : 'opacity-60 hover:opacity-100',
      )}
    >
      {children}
    </button>
  )
}
