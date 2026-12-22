import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { cn } from '@/lib/cn'

/*
 * The shapes every page of the Creator Hub is drawn from.
 *
 * Staw: "i want to redesign the creator hub - it needs to be more friendly,
 * playful, polished, similar to the polytoria references & mainly red
 * themed (with kobblon blue too. and green buttons/icons)".
 *
 * So the Hub stopped borrowing the site's plain grey `Slab` and got its own
 * furniture, because a recolour is not a redesign and the Hub is a room of
 * its own now: the Workspace and the Creator Hub were rebranded red, and
 * this is the half of the website that red belongs to.
 *
 * The three colours have one job each and never swap:
 *
 *  - **Forge red** says where you are. The band at the top of a page, the
 *    name strip on a box, the chosen room in the rail, the chosen filter.
 *  - **Kobblon blue** says what a thing is. The mark beside a box's name,
 *    an asset's kind, a count that is only a count.
 *  - **Space green** says go. The one button a screen is for, and the marks
 *    that mean a thing is alive, published, approved.
 *
 * If two things on a screen are green, one of them is wrong.
 */

/* ------------------------------------------------------------------- top */

/**
 * The band at the top of a Hub page: where you are, in red, with the one
 * thing to do on the end of it.
 *
 * It used to be a line of text with a glyph in front of it, which is a
 * heading rather than a place. This is a place: the page's mark sits in a
 * tile cut out of the red, the name is beside it, and the band runs the
 * width of the page so every room of the Hub opens the same way.
 */
export function HubTop({ icon, art, title, lead, action }: {
  icon: IconDefinition
  /*
   * Kobblon's own drawing of it, where there is one.
   *
   * Staw: "if fontawesome has an overview icon but we also do then
   * prioritze ours, if we need a search icon but we dont have a
   * magnifying glass for it then choose the one from fontawesome". So
   * the glyph is the fallback rather than the default, and a page with a
   * drawing of its own says so here.
   */
  art?: KobIcon
  title: string
  lead: string
  action?: ReactNode
}) {
  return (
    <header className="relative mb-4 overflow-hidden kob-cut-lg border-2 border-forge-deep bg-forge">
      {/* The burst behind the mark on the Workspace icon, flattened. It is
          two soft lights rather than a drawn sunburst: a repeating ray
          pattern at this size turns into moire the moment the page
          scrolls, and this reads as the same thing without the noise. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(120% 140% at 0% 0%, rgb(232 27 38 / 0.85), transparent 60%),'
            + ' radial-gradient(90% 120% at 100% 100%, rgb(127 10 23 / 0.9), transparent 55%)',
        }}
      />

      <div className="relative flex flex-wrap items-center gap-x-3.5 gap-y-3 px-4 py-3.5">
        <span className="grid h-12 w-12 shrink-0 place-items-center kob-cut border-2 border-white/25 bg-white/15 text-xl text-white shadow-lift">
          {art ? <Icon name={art} className="w-6" /> : <Glyph icon={icon} />}
        </span>

        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl font-extrabold leading-none text-white sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 line-clamp-2 text-sm font-bold text-white/70">{lead}</p>
        </div>

        {action && <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
      </div>
    </header>
  )
}

/* ----------------------------------------------------------------- boxes */

/**
 * One box per section, with its name on a strip and its mark in a chip.
 *
 * The site's `Slab` puts a quiet grey strip and a faded glyph on a box.
 * That is right everywhere else and wrong here: it is the shape Staw was
 * looking at when he asked for friendlier and more playful. So a Hub box
 * wears a blue chip with its mark in it and its name in full white, which
 * is the Polytoria reference's "Create World" bar, built out of the
 * pieces this site already has.
 */
export function Sheet({ title, icon, ours, all, to, onAll, aside, flush, plain, children, className, bodyClassName }: {
  title?: ReactNode
  icon?: IconDefinition
  /** One of Staw's drawings, where there is one for what this box holds. */
  ours?: KobIcon
  /** The words on the way out of this box, where there is more of it. */
  all?: string
  to?: string
  onAll?: () => void
  /** Anything else that belongs on the strip, before the way out. */
  aside?: ReactNode
  /** No padding, for a box that is a list of rows. */
  flush?: boolean
  /**
   * No walls: the strip and the contents, with nothing drawn round
   * them.
   *
   * For a Sheet that sits straight inside a `TabBed`. The tab's panel
   * is already a cut corner with a two pixel edge, so a Sheet inside
   * it drew a second edge fourteen pixels in from the first. Staw:
   * "uhm fix that its broken". A box in a box is the thing itself
   * looking broken rather than any one of its parts being wrong.
   */
  plain?: boolean
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  const out = all && (to
    ? <Link to={to} className="shrink-0 text-xs font-extrabold text-link hover:underline">{all}</Link>
    : <button type="button" onClick={onAll} className="shrink-0 text-xs font-extrabold text-link hover:underline">{all}</button>
  )

  return (
    <section className={cn(
      !plain && 'overflow-hidden kob-cut border-2 border-ink-line bg-ink-card',
      className,
    )}>
      {(title || aside || out) && (
        <header className={cn(
          'flex items-center gap-2.5',
          plain
            ? 'mb-2.5'
            : 'border-b-2 border-ink-line bg-ink-raised/70 px-3 py-2',
        )}>
          {title && (
            <h2 className="flex min-w-0 items-center gap-2.5 font-display text-sm font-extrabold">
              {(icon || ours) && (
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-brand-deep bg-brand/20 text-mini text-brand-bright">
                  {ours && !icon ? <Icon name={ours} className="w-3.5" /> : icon && <Glyph icon={icon} name={ours} />}
                </span>
              )}
              <span className="truncate">{title}</span>
            </h2>
          )}
          {aside}
          {out && <div className="ml-auto">{out}</div>}
        </header>
      )}

      <div className={cn(!flush && !plain && 'p-3.5', bodyClassName)}>{children}</div>
    </section>
  )
}

/** A rule-separated row inside a Sheet. */
export function HubRow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn(
      'flex items-center gap-3 border-b-2 border-ink-line/60 px-3.5 py-3 last:border-0',
      'transition-colors duration-150 hover:bg-ink-hover',
      className,
    )}>
      {children}
    </div>
  )
}

/**
 * A few words over the rows they belong to, a rule, and a way to the rest.
 *
 * Kept for the handful of places inside a box that need a second level,
 * and given the red tick in front of it so it reads as the Hub's rather
 * than as a generic small-caps heading.
 */
export function Head({ children, all, to, onAll }: {
  children: ReactNode
  all?: string
  to?: string
  onAll?: () => void
}) {
  return (
    <div className="flex items-center gap-2.5 pb-2">
      <span aria-hidden="true" className="h-3.5 w-1 shrink-0 rounded-full bg-forge-bright" />
      <h2 className="shrink-0 font-display text-tiny font-extrabold uppercase tracking-[0.16em] text-muted">
        {children}
      </h2>
      <span className="h-px flex-1 bg-ink-line" />
      {all && to && (
        <Link to={to} className="shrink-0 text-xs font-extrabold text-link hover:underline">{all}</Link>
      )}
      {all && !to && (
        <button type="button" onClick={onAll} className="shrink-0 text-xs font-extrabold text-link hover:underline">
          {all}
        </button>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- pieces */

/**
 * One number, with its mark in a chip and the lip under the box.
 *
 * `mark` is for the places where the mark is one of Staw's drawings rather
 * than a glyph - a pressed thumb, somebody playing - because those carry
 * their own colours and `Glyph` only reaches for them when the call site
 * says which state it is in.
 */
export function Stat({ icon, mark, label, value, tone, note, big }: {
  icon?: IconDefinition
  mark?: ReactNode
  label: string
  value: string
  tone?: string
  note?: string
  /** The number in Kobblon's green, for a count of people in there now. */
  big?: boolean
}) {
  return (
    <div className={cn(
      'group/stat flex items-center gap-3 kob-cut border-2 border-ink-line border-b-[3px] bg-ink-card px-3 py-2.5',
      /* No lift. Nothing else on Kobblon lifts. */
      'transition-colors hover:border-forge/40',
    )}>
      {(mark || icon) && (
        <span className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2',
          big
            ? 'border-space-deep bg-space/20 text-space-bright'
            : 'border-brand-deep bg-brand/20 text-brand-bright',
          tone,
        )}>
          {mark ?? (icon && <Glyph icon={icon} />)}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-mini font-extrabold uppercase tracking-wide text-muted">
          {label}
        </span>
        <span className={cn(
          'block font-display text-xl font-extrabold leading-none tabular-nums',
          big && 'text-space-bright',
        )}>
          {value}
        </span>
        {note && <span className="mt-0.5 block truncate text-mini leading-snug text-muted">{note}</span>}
      </span>
    </div>
  )
}

/**
 * A filter, with the lip; the chosen one in the Hub's red.
 *
 * **This stays a pill, and the distinction matters.** Staw asked for
 * the *switchers* to become tabs - which shelf, which kind - and those
 * are `Tab` below. A filter is a different act: it narrows what is
 * already on screen rather than changing which screen you are on, and
 * "Made by: Anybody / Kobblon" sitting inline after a label is not a
 * row of tabs. Turning every one of these into a tab would have left
 * that row as two words floating beside a heading with nothing to
 * press.
 */
export function Chip({ on, icon, children, onClick, title }: {
  on: boolean
  icon?: IconDefinition
  children: ReactNode
  onClick: () => void
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={title}
      className={cn(
        'kob-press inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border-2 border-b-4 px-3 text-xs font-extrabold transition-colors',
        on
          ? 'border-forge-deep bg-forge text-on-art'
          : 'border-ink-line bg-ink-card text-white/70 hover:border-forge/50 hover:text-white',
      )}
    >
      {icon && <Glyph icon={icon} className="text-tiny" />}
      {children}
    </button>
  )
}

/**
 * One tab in a row of them: which shelf, which kind.
 *
 * Staw pointed at five switcher rows and the Worlds tab row beside
 * them: "soo all of these things - i want them to be like in the last
 * screenshot basically." They were red pills with a four pixel lip.
 *
 * This is `Folder`'s tab and nothing else: a stroke on three sides, no
 * stroke on the side facing the panel, the panel's own fill, and
 * `z-10` so the panel's edge runs behind the open one and this paints
 * over it. The two close into one shape.
 *
 * **It needs a `TabBed` under it.** A tab with nothing attached is the
 * thing Staw called ugly long ago - the shape promises something is
 * joined on, and a flat bottom edge over thin air breaks that promise.
 */
export function Tab({ on, icon, children, onClick, title, count }: {
  on: boolean
  icon?: IconDefinition
  children: ReactNode
  onClick: () => void
  title?: string
  count?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="tab"
      aria-selected={on}
      title={title}
      className={cn(
        'relative z-10 inline-flex shrink-0 items-center gap-2 rounded-t-xl border-2 border-b-0 px-4 py-2',
        'text-sm font-bold transition-colors',
        on
          ? 'border-ink-line bg-ink-card text-white'
          : 'border-transparent text-white/45 hover:text-white',
      )}
    >
      {icon && <Glyph icon={icon} className="text-xs" />}
      {children}
      {typeof count === 'number' && (
        <span className={cn(
          'rounded-md px-1.5 text-xs tabular-nums',
          on ? 'bg-brand/20 text-brand-bright' : 'text-white/35',
        )}>
          {count}
        </span>
      )}
    </button>
  )
}

/** The row the tabs sit on. Scrolls rather than wrapping away from the panel. */
export function TabRow({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <nav aria-label={label} className="flex items-end gap-1 overflow-x-auto kob-scroll">
      {children}
    </nav>
  )
}

/**
 * What the tabs are the lid of.
 *
 * `-mt-[2px]` and the flat top are the whole trick: the panel keeps a
 * complete stroke and the open tab sits over the two pixels of it that
 * would otherwise cut across, hiding them with its own fill.
 */
export function TabBed({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn(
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
      className,
    )}>
      {children}
    </div>
  )
}

/**
 * A short word about where something stands: live, in review, showing.
 *
 * Not a Chip - nothing is pressed here. `tone` carries both colours
 * because a flag over a picture needs a solid backing and one in a row
 * does not.
 */
export function Flag({ tone, icon, children }: {
  tone: string
  icon: IconDefinition
  children: ReactNode
}) {
  return (
    <span className={cn(
      'inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-0.5 text-mini font-extrabold uppercase tracking-wide',
      tone,
    )}>
      <Glyph icon={icon} className="text-tiny" />
      {children}
    </span>
  )
}

/** Out in the world, said in the colour Kobblon says alive in. */
export function LiveFlag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-space/15 px-2 py-0.5 text-mini font-extrabold uppercase tracking-wide text-space-bright">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-space-bright" />
      Live
    </span>
  )
}

/** A square of art at a size that fits a row: a World's emblem, a kind mark. */
export function HubTile({ src, size = 'md', children }: {
  src?: string | null
  size?: 'sm' | 'md'
  children?: ReactNode
}) {
  return (
    <span className={cn(
      'grid shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-ink-line bg-brand-ink',
      size === 'sm' ? 'h-10 w-10' : 'h-14 w-14',
    )}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : children}
    </span>
  )
}
