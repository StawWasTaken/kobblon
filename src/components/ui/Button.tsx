import { forwardRef } from 'react'
import type { ButtonHTMLAttributes } from 'react'
import { Hop } from '@/components/ui/Hop'
import { Glyph } from '@/components/brand/Glyph'
import type { KobIcon } from '@/components/brand/Icon'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { faSpinner } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'

/*
 * Green is a minority, on purpose.
 *
 * Staw's number is about thirty percent green, the rest blue, red only for
 * deleting, reporting, blocking and warning. The first attempt at "more
 * green" made `primary` green - and `primary` is the default, so every
 * button nobody thought about went green and the ratio came out the other
 * way round. Loud everywhere is the same as quiet everywhere.
 *
 * So: `primary` is blue again and stays the workhorse. `yes` is green and is
 * said on purpose - the one action a screen is for. Save, publish, upload,
 * accept, play. One per screen, usually; if two buttons on a screen are both
 * green, one of them is wrong.
 *
 * Blue is what you are standing inside, green is the answer that means yes,
 * red is danger and nothing else.
 */
type Variant = 'primary' | 'yes' | 'enter' | 'brand' | 'gem' | 'forge' | 'ghost' | 'subtle' | 'danger' | 'white' | 'shine'
type Size = 'sm' | 'md' | 'lg'

/*
 * The solid variants carry `text-on-art`, not `text-white`.
 *
 * `white` is the theme's foreground, so in daylight it is near-black - and
 * a label is only white here because brand blue, Space green and the red
 * are fixed colours that do not flip with the theme. They were all reading
 * as dark text on a bright button the moment somebody turned the lights on.
 *
 * `ghost` and `subtle` keep `text-white` on purpose: they sit on a theme
 * surface, so their label is supposed to flip with it.
 */
/*
 * The lip under a solid button is that button's own colour turned down,
 * never black.
 *
 * Blue was the one that broke the rule: green has always worn `space-deep`
 * and blue wore `brand-ink` (#0d1349), which against the face reads as a
 * black edge rather than as the same blue in shadow. On a dark page nobody
 * could tell; the applications put a blue button on a white sign-in card
 * and Staw saw it at once - "the 3d shadow is not black but a darker brand
 * blue". It is `brand-deep` now, which is the same hue turned down, and it
 * matches how green and red were already built.
 */
/*
 * Green behaves exactly like blue: it lightens under the pointer.
 *
 * It spent one round darkening instead, because white on `space-bright` is
 * 2.86 and a green button that brightens spends its hover under AA. Staw
 * looked at it: "i dont like how the green buttons behave - make them
 * behave like the blue buttons again (keep the green colour)". A button
 * that goes the other way from every other button on the site reads as
 * broken, and that is a worse thing to be than dim for the half second a
 * pointer is on it - the label is still there, it is the contrast ratio
 * that drops, and nothing is decided during a hover.
 *
 * So all four solid variants are one rule now: resting fill, lighter on
 * hover, and the lip disappears under the press.
 *
 * Green is the one that keeps the hover colour while it is held, and that
 * is not an inconsistency - it is the same intent as the others. Blue goes
 * from `#3A50FF` back to `#1B34E8`, which is a small step down. Green's
 * resting fill sits a long way under its hover, because the scale moved
 * down a step to clear AA, so the same "back to the resting fill" read as
 * the button draining rather than being pressed. Staw: "green buttons
 * still feel weird when you press them they get transparent". Held, it
 * stays lit; the movement and the lip disappearing are what say pressed,
 * which is what they say on every other button too.
 */
/*
 * A solid button wears the same stroke as a quiet one, in its own colour.
 *
 * `subtle` was `border-2` all the way round plus a thicker bottom, and the
 * solid variants were a bottom lip and nothing else. Side by side that is
 * two different shapes: the grey one is a block with an edge drawn round
 * it, the blue one is a face floating over a shadow. Staw, looking at Chat
 * beside Follow: the regular buttons "have a stroke of the same colour too
 * but the other buttons dont".
 *
 * So every solid variant is `border-2` in its own `deep` colour with a
 * `border-b-[5px]` bottom - 2px of stroke plus the same 3px of lip it had
 * before, so the press travels exactly as far as it always did. The stroke
 * is never a neutral and never black: blue is edged in `brand-deep`, green
 * in `space-deep`, red in `danger-deep`, which is the rule the lip was
 * already following.
 */
const variants: Record<Variant, string> = {
  primary:
    'bg-brand text-on-art hover:bg-brand-bright active:bg-brand border-2 border-brand-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  /** The one thing this screen is for. Said on purpose, not by default. */
  /*
   * Green rests on `bright` and lifts to `lift`.
   *
   * Staw, twice: the green buttons "look semi transparent" at rest and stop
   * looking that way under the pointer. They were resting on `space`, which
   * is dark and low in chroma, and hovering to `space-bright`, which is not
   * - so the hover was the only state that looked like paint and the
   * resting state read as a tint of the card.
   *
   * Said plainly, because it is a real cost: white on `#1CAE71` is 2.86,
   * under AA. The scale was moved down a round precisely to fix that, and
   * Staw turned it down twice - the look is his call and he has made it. It
   * is a white label on a mid-green, which is what every buy button on this
   * platform has always been.
   */
  yes:
    'bg-space-bright text-on-art hover:bg-space-lift active:bg-space-lift border-2 border-space-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  /** Going into a World, which is the loudest yes Kobblon has. */
  enter:
    'bg-space-bright text-on-art hover:bg-space-lift active:bg-space-lift border-2 border-space-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  /** The same blue as primary, kept for callers that name the platform. */
  brand:
    'bg-brand text-on-art hover:bg-brand-bright active:bg-brand border-2 border-brand-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  /*
   * Gold, and only where a thing is bought from its holders rather than from
   * Kobblon. A closed limited has no price of the house's any more - the one
   * way to get it is a reseller - and Staw: "the buy button turns golden
   * instead of green ... only when theres resellers and you buy directly
   * from the resellers". So the gold says "this is the market, not the shop".
   * Built like the solid variants: a lit fill, the deep gold as its lip, and
   * dark ink for a label because the gold is too bright to carry white.
   */
  gem:
    'bg-gem text-gem-ink hover:bg-gem-bright active:bg-gem border-2 border-gem-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  /*
   * The Workspace red, and only inside the Creator Hub.
   *
   * Built exactly like the others: a fill, its own `deep` as the stroke and
   * the lip, lighter under the pointer. It is the Hub's own colour, not a
   * danger button, so it is what the Hub reaches for when a button belongs
   * to the room rather than to the one thing the screen is for. That one
   * thing is still green.
   */
  forge:
    'bg-forge text-on-art hover:bg-forge-bright active:bg-forge border-2 border-forge-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  ghost:
    'bg-transparent text-white/80 hover:bg-white/10 hover:text-white border-2 border-transparent',
  /*
   * A block too, and this is the one that changed the page most.
   *
   * `subtle` is the second button in nearly every pair on Kobblon - Cancel
   * beside Save, Follow beside Message - and it was a 1px outline standing
   * next to a solid button with a 3px lip. The pair read as "a button, and
   * some text that happens to be in a box", which is not what a choice
   * between two things should look like.
   *
   * Same stroke and the same side face as everything else now, and it
   * presses the same way: the lip disappears and the button moves down into
   * it. The fill is what says it is the quieter one, not the weight.
   *
   * The lip is the stroke, thicker - not `ink-edge`. A near-black bottom
   * edge under a pale grey outline is the one place on the site where the
   * two strokes round a single shape were different colours, and Staw: "i
   * dont like the black shadow it feels weird with the stroke around it".
   * He is describing the mismatch rather than the depth: a card does this
   * with one colour at two widths and reads as a block, and a button that
   * draws its own shadow in a different colour reads as a button with
   * something underneath it. Every solid variant already follows this rule
   * - the lip is that button's own colour turned down - and this is the
   * last one that was not.
   */
  subtle:
    'bg-ink-hover text-white hover:bg-ink-line border-2 border-ink-line '
    + 'border-b-[3px] active:border-b-2 active:mt-[1px]',
  /*
   * Built exactly like primary and yes, in red. Staw: a red button should be
   * just like a blue or a green one, only red.
   *
   * It was the one tinted outline button on the site, so "Remove it" - the
   * press that most needs to look like a decision somebody made - read as
   * fainter than "Keep it" beside it. Same weight now; the colour is what
   * says it is different, which is the whole job of having one red.
   *
   * The lip is `danger-deep` now, not `danger-ink`. Blue moved off `ink`
   * last round and red was the last one left on it, which made the one
   * button that deletes things press with a heavier edge than every other
   * button on the site. Staw: match it.
   */
  danger:
    'bg-danger text-on-art hover:bg-danger-bright active:bg-danger border-2 border-danger-deep border-b-[5px] active:border-b-2 active:mt-[3px]',
  /*
   * **Nothing uses this one.** It is here to be found later.
   *
   * Staw: "add to the design system this sorta button and make sure
   * you know we dont use it yet but its like there as in a storage,
   * and make sure the button is actually a real 3d button like we made
   * our own". So the 3D is ours and not the reference's: the reference
   * faked its edge with an inset shadow, this has the same real bottom
   * border every other button here has, and it loses three pixels of
   * it and drops three while it is held.
   *
   * The light round the outside is `.kob-shine` in `index.css`.
   * Fixed colours, like brand and Space: a white button that went
   * near-black in daylight would be a different button.
   */
  /*
   * A white button, and only a white button.
   *
   * Staw: "never use these buttons for other stuff than the brixback cuz
   * the rotating special effects are the colours and effects of the
   * brixback ONLY, so if u want to use white buttons just use white
   * buttons duh". `shine` below is the Brixback's, and the light that
   * turns round its edge is the Brixback saying so. This is the same
   * white face and the same grey lip without it, for the places a button
   * sits on a colour and a grey one would read as switched off.
   */
  white:
    'bg-shine text-shine-ink hover:bg-shine active:bg-shine border-2 border-shine-edge border-b-[5px] active:border-b-2 active:border-b-shine-edge-pressed active:mt-[3px]',
  shine:
    'kob-shine bg-shine text-shine-ink hover:bg-shine active:bg-shine border-2 border-shine-edge border-b-[5px] active:border-b-2 active:border-b-shine-edge-pressed active:mt-[3px]',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-note gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-4 text-base gap-2.5 rounded-xl',
}

/**
 * The look of a button, for the few things that cannot be one.
 *
 * A `Menu` draws its own `<button>` round whatever it is given, so the
 * "..." beside Follow cannot be a `Button` - a button inside a button is
 * not valid HTML and behaves oddly. It still has to *be* one to look at,
 * and Staw: "make it so the more button be similar to the follow button
 * and other types of these buttons". So the classes are exported rather
 * than copied, and the two cannot drift apart.
 */
export function buttonLook(variant: Variant = 'subtle', size: Size = 'md') {
  return [base, variants[variant], sizes[size]].join(' ')
}

const base =
  // `font-bold`, not semibold: a control on a gamified page is a thing you
  // press, and it should look like it carries its own weight.
  'inline-flex items-center justify-center font-bold transition-[background-color,transform,box-shadow] duration-150 ' +
  'active:translate-y-px disabled:opacity-50 disabled:pointer-events-none select-none whitespace-nowrap'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  icon?: IconDefinition
  /**
   * Whether what this button toggles is on, for the icons Staw drew twice
   * - a star, a heart, a thumb. Left out, those stay Font Awesome's,
   * because the filled drawing means "you pressed it" and showing it to
   * somebody who has not is a lie the page tells about them.
   */
  iconOn?: boolean
  /**
   * One of ours by name, where the Font Awesome stand-in means something
   * else elsewhere - a clock that is "waiting to be friended" rather than
   * a clock, a heart that is "best friend" rather than a like.
   */
  iconName?: KobIcon
  iconRight?: IconDefinition
  loading?: boolean
  to?: string
  block?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, iconOn, iconName, iconRight, loading, to, block, className, children, ...props },
  ref,
) {
  const classes = cn(base, variants[variant], sizes[size], block && 'w-full', className)
  const inner = (
    <>
      {loading ? (
        <Glyph icon={faSpinner} className="animate-spin" />
      ) : (
        icon && <Glyph icon={icon} name={iconName} on={iconOn} />
      )}
      {children}
      {iconRight && !loading && <Glyph icon={iconRight} />}
    </>
  )

  if (to) {
    return (
      <Hop to={to} className={classes}>
        {inner}
      </Hop>
    )
  }

  return (
    <button ref={ref} className={classes} disabled={loading || props.disabled} {...props}>
      {inner}
    </button>
  )
})
