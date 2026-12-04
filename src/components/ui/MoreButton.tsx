import { Glyph } from '@/components/brand/Glyph'
import { faEllipsis } from '@fortawesome/free-solid-svg-icons'
import { buttonLook } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

/**
 * The "..." more button, one element the whole site shares.
 *
 * Staw: "our design system has elements that we reuse instead of making
 * variants, like the more button (we want to use the one we use on the
 * profile page)". Every page had hand-rolled its own "..." trigger - a
 * bordered h-8 here, an h-9 there, a borderless h-6 in a chat row - so a
 * dozen nearly-identical buttons all meant the same thing and none of them
 * could be changed in one place.
 *
 * This is that button, once, and its default is the profile page's:
 * `buttonLook('subtle')`, the same look as the Follow button beside it. The
 * two things that genuinely differ between where it is used - how big it is,
 * and whether it is the bordered one or the quiet borderless one in a dense
 * list - are props, not new copies.
 *
 * It is a `<span>`, not a `<button>`, because `Menu` draws its own `<button>`
 * round whatever trigger it is given, and a button inside a button is not
 * valid HTML. It goes straight into `trigger={<MoreButton />}`.
 */
export function MoreButton({ variant = 'subtle', size = 'md', className }: {
  /** `subtle` is the bordered one from the profile; `ghost` the quiet one. */
  variant?: 'subtle' | 'ghost'
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <span
      className={cn(
        buttonLook(variant, size),
        // Square: an icon on its own needs no side padding, and width equal
        // to height is what makes it read as a button rather than a pill.
        /*
         * `!px-0`, not `px-0`.
         *
         * `cn` is a plain join - no tailwind-merge - so a later class does
         * not beat an earlier one; the stylesheet's own order decides, and
         * Tailwind writes `px-0` before `px-3`. So `buttonLook`'s `px-3`
         * won and this "square" button had twenty-four pixels of padding
         * inside thirty-two, leaving four for the mark. Font Awesome's
         * glyphs paint outside their box so nobody noticed; one of Staw's,
         * drawn as a mask, is clipped to it - which is how it turned up, as
         * a star the size of a full stop.
         */
        size === 'sm' ? 'w-8 !px-0' : 'w-10 !px-0',
        className,
      )}
    >
      <Glyph icon={faEllipsis} />
    </span>
  )
}
