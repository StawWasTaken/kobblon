import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'

/**
 * The little arrow that says which button a panel came out of.
 *
 * Staw, 25 October: "add an arrow pointer onto the notification card & same
 * thing for when u click settings & the brix". Three panels open out of the
 * same strip of buttons in the top bar and all three landed somewhere near
 * the right-hand end, so which one you had pressed was a thing to work out
 * rather than a thing to see.
 *
 * **It is part of the card, not a thing stuck to it.** Staw: "they must
 * look like the pointer + card = final card not that weve added a pointer
 * to a card". Two things were making it look stuck on:
 *
 * - The arrow drew a one-pixel border while every card on this site draws
 *   two. At the join the line changed weight, which is the whole tell.
 * - It sat clear of the card, so the card's own border ran straight across
 *   the base of the arrow - a triangle resting on a closed box.
 *
 * So it is `border-2` like the card, and it is positioned to straddle the
 * card's edge: the half of the square inside the card paints over that
 * edge, and the two sides that are left are the arrow's. The outline then
 * runs along the card, up one side of the point, down the other, and on
 * along the card - one shape with a bump in it.
 *
 * It must be drawn after the card, or inside it, so its background covers
 * the card's border rather than the other way round.
 *
 * `bg` is asked for rather than assumed: the notification card's arrow sits
 * against its raised header and the menus' against the plain card, and an
 * arrow a shade off the thing it is attached to is worse than no arrow.
 *
 * Whoever draws one is expected to have measured the button rather than
 * guessed: an arrow pointing between two buttons points at neither.
 */
export function Pointer({
  side = 'top', bg = 'bg-ink-card', style, className,
}: {
  /**
   * Which edge of the panel it grows out of. `top` is a panel below its
   * button, so the arrow points up; `bottom` is a panel above one.
   */
  side?: 'top' | 'bottom'
  bg?: string
  style?: CSSProperties
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={cn(
        'pointer-events-none absolute h-3 w-3 rotate-45 border-2 border-ink-line',
        /*
         * Two sides of a square, which after the turn are the two that
         * face away from the card. The other two are inside it and carry
         * no border, so there is nothing to see where the arrow meets
         * what it came out of.
         *
         * No offset of its own. Where it sits is the caller's, and the
         * rule is the same everywhere: centre the square on the card's
         * outer edge. Then the widest part of the turned square is level
         * with that edge, its fill covers the two pixels of border across
         * the base, and the point still stands proud. A default here
         * would be a second `top` class fighting the one the caller
         * already wrote, and which of them won would be whatever order
         * the stylesheet happened to be in.
         */
        side === 'top' ? 'border-b-0 border-r-0' : 'border-l-0 border-t-0',
        bg,
        className,
      )}
    />
  )
}
