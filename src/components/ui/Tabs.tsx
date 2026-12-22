import type { ReactNode } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { KobIcon } from '@/components/brand/Icon'
import { cn } from '@/lib/cn'

export type Tab<T extends string> = {
  value: T
  label: string
  icon?: IconDefinition
  /**
   * One of ours by name, where the Font Awesome stand-in means something
   * else elsewhere. `Glyph` takes both and prefers ours, which is the
   * same arrangement `NavItem` and `MenuItem` already have - a film
   * strip is a film strip everywhere, and Flicks has its own mark.
   */
  ours?: KobIcon
  /** A number beside the name, for a list whose size is worth knowing. */
  count?: number | null
  /**
   * A colour for this one tab, where the thing behind it has its own.
   *
   * Staw: "make the shop green and badges golden". A World's four tabs are
   * four different things, and money and prizes are already green and gold
   * everywhere else on Kobblon. The open tab wears it and the count chip
   * carries it, so the colour says what is in there rather than decorating
   * the row.
   */
  tone?: 'brand' | 'space' | 'gem' | 'craft' | 'danger'
  /**
   * A dot, for a tab holding something you have not seen.
   *
   * Staw: "in homepage make it so for Community tab has a blue dot
   * notification when theres new posts". A count would be a promise to
   * know how many; a dot only says there is something, which is what
   * the page can actually tell.
   */
  dot?: boolean
}

const TONES: Record<string, { open: string; shut: string; count: string }> = {
  brand: { open: 'text-brand-bright', shut: 'hover:text-brand-bright', count: 'bg-brand/20 text-brand-bright' },
  space: { open: 'text-space', shut: 'hover:text-space', count: 'bg-space/20 text-space' },
  gem: { open: 'text-gem', shut: 'hover:text-gem', count: 'bg-gem/20 text-gem' },
  craft: { open: 'text-craft', shut: 'hover:text-craft', count: 'bg-craft/20 text-craft' },
  danger: { open: 'text-danger', shut: 'hover:text-danger', count: 'bg-danger/20 text-danger' },
}

/**
 * Two or three ways of looking at the same page.
 *
 * Not the same thing as Choices: a tab changes what the page is, a choice
 * narrows what it shows. Keeping them apart keeps the site readable.
 *
 * Two shapes, for two jobs. A tray sits beside other controls, in a toolbar
 * or a card header. A line runs across the width of a page and divides what
 * is above it from what is below, which is what a profile, a Community and an
 * item page all want.
 */
export function Tabs<T extends string>({
  value, options, onChange, className, label, look = 'tray', accent,
}: {
  value: T
  options: Tab<T>[]
  onChange: (next: T) => void
  className?: string
  label?: string
  look?: 'tray' | 'line'
  /** A colour for the line under the chosen one, where a page has its own. */
  accent?: string
}) {
  if (look === 'line') {
    return (
      <div
        role="tablist"
        aria-label={label}
        className={cn('flex overflow-x-auto border-b border-ink-line kob-scroll', className)}
      >
        {options.map((option) => {
          const active = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(option.value)}
              className={cn(
                'flex-1 shrink-0 border-b-2 px-4 py-3 text-sm font-bold transition-colors sm:flex-none sm:px-10',
                active
                  ? 'border-white text-white'
                  : 'border-transparent text-white/50 hover:text-white',
              )}
              style={active && accent ? { borderColor: accent } : undefined}
            >
              {option.icon && <Glyph icon={option.icon} name={option.ours} className="mr-2 text-xs" />}
              {option.label}
              {typeof option.count === 'number' && (
                <span className="ml-2 text-xs text-white/40 tabular-nums">{option.count}</span>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('inline-flex shrink-0 gap-1 rounded-xl border-2 border-ink-line bg-ink-card p-1', className)}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold transition-colors',
              active ? 'bg-brand text-onbrand' : 'text-white/60 hover:bg-ink-hover hover:text-white',
            )}
          >
            {option.icon && <Glyph icon={option.icon} name={option.ours} className="text-xs" />}
            {option.label}
            {typeof option.count === 'number' && (
              <span
                className={cn(
                  'rounded-lg px-1.5 text-xs tabular-nums',
                  active ? 'bg-onbrand/20' : 'bg-ink-raised text-white/50',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Folder tabs: the row is the top edge of the thing below it.
 *
 * Staw sent Polytoria's and asked for one design for every set of these on
 * the platform - a World's, a Community's, a profile's. What ours were was
 * a row of words with a rule under them and the chosen one underlined,
 * which is a perfectly good tab and says nothing about what it belongs to.
 * A folder tab says it: the chosen one is cut from the same card as the
 * panel underneath, the line runs behind the others, and the two read as
 * one object rather than as a menu and some content.
 *
 * The trick is one line of CSS and worth knowing: the row carries the
 * 2px rule, and the open tab is drawn over it - its own stroke on three
 * sides, no stroke at the bottom, pulled down two pixels so its fill
 * covers the rule. That is the whole effect; there is no image and no
 * clever shape.
 *
 * Icons are optional and off by default. Staw: "you dont have to use icons
 * either". A tab is one or two words and a glyph beside every one is a row
 * of decorations competing with the word that carries the meaning.
 */
export function Folder<T extends string>({
  value, options, onChange, label, children, bare, seam, accent, aside, className, bodyClassName,
}: {
  value: T
  options: Tab<T>[]
  onChange: (next: T) => void
  label?: string
  /** A colour for the line on the open tab, where a page has its own. */
  accent?: string
  /** What is in the folder. Left out with `bare`, for a page that holds
      several things under one row rather than one panel. */
  children?: ReactNode
  /**
   * No panel under it.
   *
   * The open tab is drawn as a chip rather than a folder tab, because a
   * folder tab with nothing to be the lid of is the thing Staw called
   * ugly: "the tab doesnt have any card under so it looks ugly/weird".
   * He is right - the shape is a promise that something is attached, and
   * a tab keeping its flat bottom edge over thin air is that promise
   * broken.
   *
   * So there are two honest shapes and no third: attached, which is the
   * folder, and detached, which is a chip. Nothing floats.
   */
  bare?: boolean
  /*
   * The controls that belong to the row rather than to one tab: a filter,
   * a sort, a count. They sit at the far end of the tab row, on the same
   * baseline, the way a dropdown sits beside a card's tabs in the
   * reference. Not a second bar underneath, which is what Discover had.
   */
  aside?: ReactNode
  /**
   * Already inside a frame, so do not draw another one.
   *
   * Staw wanted the item page's facts, its description and its market
   * in **one** frame beside the picture. The tabs still have to read
   * as attached, and a `Folder` inside a card is the box-in-box that
   * was wrong last time. So in this mode the card itself is the
   * panel: the tab row carries a full-bleed rule, and the open tab
   * sits two pixels over it with a stroke on three sides and the
   * card's own fill below. Same geometry, one wall instead of two.
   */
  seam?: boolean
  className?: string
  bodyClassName?: string
}) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
      <div
        role="tablist"
        aria-label={label}
        /*
         * `items-end` so a tab that wraps to two lines still sits on the
         * rule, and the rule itself is on this row rather than on the
         * panel: the open tab has to be able to cover it.
         */
        /*
         * No rule across the row. Staw: "no line separator either" - the
         * open tab carries its own stroke on three sides and the panel
         * carries the rest, so the two still close into one shape and the
         * tabs that are not open are words rather than words on a line.
         *
         * **Nothing in this row may overflow it.** `overflow-x: auto` makes
         * the other axis `auto` too - that is the spec, not a browser being
         * odd - so the open tab hanging two pixels below the row put a
         * vertical scrollbar on a row of four words. Staw found it: "why
         * can u scroll on this". The overlap is the panel's job now.
         */
        className={cn(
          'flex min-w-0 flex-1 items-end gap-1 overflow-x-auto kob-scroll',
          /* The rule the tabs stand on, when the card around us is the
             panel. Full bleed, so it reaches both walls of the card. */
          seam && '-mx-4 border-b-2 border-ink-line px-4',
        )}
      >
        {options.map((option) => {
          const open = option.value === value
          const tone = option.tone ? TONES[option.tone] : null
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={open}
              onClick={() => onChange(option.value)}
              style={open && accent ? { borderColor: accent } : undefined}
              className={cn(
                'relative flex shrink-0 items-center gap-2 border-2 px-4 py-2 text-sm font-bold transition-colors',
                bare
                  ? 'rounded-xl'
                  : seam
                  /* Two pixels over the row's rule, with the card's own
                     fill under it, so the open tab breaks the line
                     exactly where it is attached. */
                  ? 'z-10 -mb-[2px] rounded-t-xl border-b-2'

                  /* `z-10` is what lets the panel keep a top border: the
                     panel is pulled up two pixels so its stroke runs behind
                     this tab, and the tab's own fill paints over it. */
                  : 'z-10 rounded-t-xl border-b-0',
                open
                  ? cn(
                      'border-ink-line bg-ink-card',
                      seam && '!border-b-ink-card',
                      tone ? tone.open : 'text-white',
                    )
                  : cn('border-transparent text-white/45', tone ? tone.shut : 'hover:text-white'),
              )}
            >
              {option.icon && <Glyph icon={option.icon} name={option.ours} className="text-xs" />}
              {option.label}
              {option.dot && (
                <span
                  aria-label="Something new"
                  className="h-2 w-2 shrink-0 rounded-full bg-brand-bright"
                />
              )}
              {typeof option.count === 'number' && (
                <span className={cn(
                  'rounded-md px-1.5 text-xs tabular-nums',
                  open ? (tone ? tone.count : 'bg-brand/20 text-brand-bright') : 'text-white/35',
                )}>
                  {option.count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {aside && <div className="flex shrink-0 flex-wrap items-center gap-2 pb-1">{aside}</div>}
      </div>

      {seam && <div className={cn('pt-3.5', bodyClassName)}>{children}</div>}

      {!bare && !seam && (
        <div className={cn(
          /*
           * A full stroke, including the top. Staw: "why theres no line
           * ontop tho" - the box had `border-t-0` so its edge simply
           * stopped where the tabs did, and a card missing one side is a
           * card that looks broken rather than one that looks attached.
           *
           * It is there and it runs behind the open tab instead: the panel
           * is pulled up two pixels and the tab paints over that strip.
           * Flat along the top, because a rounded corner under a tab row
           * leaves a nick where the two are supposed to meet.
           */
      /*
       * `!` on the pull, and it is not decoration.
       *
       * Every one of these panels sits in a parent with `space-y-*`,
       * which sets `margin-top` on each child through a selector with
       * more weight than a plain utility - and `cn` here is a join
       * with no tailwind-merge, so nothing drops the loser. The panel
       * kept the parent's gap, the tab floated two to twelve pixels
       * above it, and Staw: "theres clearly a space between the frame
       * & the tabs".
       */
          '!-mt-[2px] kob-cut rounded-t-none border-2 border-ink-line bg-ink-card p-3.5',
          bodyClassName,
        )}>
          {children}
        </div>
      )}
    </div>
  )
}
