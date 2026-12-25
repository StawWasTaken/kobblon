/**
 * The staff console's own furniture.
 *
 * Staw: the console "is just awful", and "we need to completely
 * redesign it". The board before this was five slabs of thin grey rows
 * with a small mark on each, which reads as a settings page: correct,
 * dense, and nothing you would want to open.
 *
 * What he asked for, in his words from earlier in the same batch: "i
 * want something less like a product, i want it to be a friendly
 * design, like the builders club thing of roblox". So: chunky tiles
 * with a colour each, a mark big enough to aim at, and the number
 * waiting shown as a thing rather than hidden in a corner.
 *
 * Everything here takes plain props and nothing else. No auth, no
 * router, no Supabase, no page around it. `tools/site/staff-preview`
 * mounts the lot with made-up numbers, which is the only way this
 * could be looked at at all: the console needs a superadmin to render
 * and a session cannot be faked from here.
 */
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { faArrowRight, faChevronLeft } from '@fortawesome/free-solid-svg-icons'
import { Icon, type KobIcon } from '@/components/brand/Icon'
import { cn } from '@/lib/cn'

export type StaffTone = 'gem' | 'brand' | 'space' | 'craft' | 'forge'

/**
 * A tone is a whole look, not a text colour.
 *
 * The old board gave a band one `text-*` class and left every tile the
 * same grey. A colour that only reaches the lettering is not a colour
 * anybody sees.
 */
const TONES: Record<StaffTone, { face: string; mark: string; glow: string }> = {
  gem: {
    face: 'border-gem/55 bg-gem/15 hover:bg-gem/25',
    mark: 'border-gem/55 bg-gem/25 text-gem-bright',
    glow: 'text-gem-bright',
  },
  brand: {
    face: 'border-brand/55 bg-brand/15 hover:bg-brand/25',
    mark: 'border-brand/55 bg-brand/25 text-brand-bright',
    glow: 'text-brand-bright',
  },
  space: {
    face: 'border-space/55 bg-space/15 hover:bg-space/25',
    mark: 'border-space/55 bg-space/25 text-space-bright',
    glow: 'text-space-bright',
  },
  craft: {
    face: 'border-craft/55 bg-craft/15 hover:bg-craft/25',
    mark: 'border-craft/55 bg-craft/25 text-craft-bright',
    glow: 'text-craft-bright',
  },
  forge: {
    face: 'border-forge/55 bg-forge/15 hover:bg-forge/25',
    mark: 'border-forge/55 bg-forge/25 text-forge-bright',
    glow: 'text-forge-bright',
  },
}

/**
 * One panel, as a tile you want to press.
 *
 * The count is the loud part when there is one. A queue with eleven
 * things in it should not look like a queue with none, and on the old
 * board the only difference was a small number at the right edge.
 */
export function PanelTile({
  name, blurb, icon, art, tone, count = 0, needs, onGo,
}: {
  name: string
  blurb: string
  icon: IconDefinition
  art?: KobIcon
  tone: StaffTone
  count?: number
  needs?: 'moderator' | 'admin' | 'superadmin'
  onGo: () => void
}) {
  const look = TONES[tone]
  const heavy = count > 10
  return (
    <button
      type="button"
      onClick={onGo}
      className={cn(
        'kob-press kob-cut group flex w-full items-center gap-3 border-2 border-b-4 p-3 text-left transition-colors',
        heavy ? 'border-danger/60 bg-danger-soft hover:bg-danger/25' : look.face,
      )}
    >
      <span className={cn(
        'kob-face grid size-12 shrink-0 place-items-center kob-cut border-2',
        heavy ? 'border-danger/60 bg-danger/25 text-danger-bright' : look.mark,
      )}>
        {art ? <Icon name={art} className="w-6" /> : <FontAwesomeIcon icon={icon} className="text-lg" />}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-display text-base font-extrabold leading-tight">{name}</span>
          {needs && needs !== 'moderator' && (
            <span className="shrink-0 kob-cut border-2 border-ink-line px-1 text-mark font-extrabold uppercase tracking-wide text-muted">
              {needs === 'superadmin' ? 'Super' : 'Admin'}
            </span>
          )}
        </span>
        <span className="mt-0.5 block truncate text-mini text-muted">{blurb}</span>
      </span>

      {count > 0 && (
        <span className={cn(
          'kob-cut shrink-0 border-2 px-2 py-0.5 font-display text-xl font-extrabold leading-none tabular-nums',
          heavy
            ? 'border-danger/60 bg-danger/25 text-danger-bright'
            : cn('border-current/40', look.glow),
        )}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  )
}

/** A named group of tiles. The frame is the band's, not each tile's. */
export function StaffBand({
  name, count, children,
}: { name: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 px-0.5">
        <span className="font-display text-sm font-extrabold uppercase tracking-wide text-muted">
          {name}
        </span>
        <span className="h-0.5 flex-1 bg-ink-line" aria-hidden="true" />
        <span className="text-tiny font-bold text-muted">{count}</span>
      </h2>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  )
}

/**
 * Who you are, what is waiting, and the way out.
 *
 * One strip rather than a card: the old header was a bordered box
 * holding three bordered boxes, which is the look Staw means by a
 * product.
 */
export function StaffHeader({
  rankWord, rankLook, panels, waiting, onBoard, onWaiting, backTo,
}: {
  rankWord: string
  rankLook: string
  panels: number
  waiting: number
  onBoard: () => void
  onWaiting: () => void
  backTo: React.ReactNode
}) {
  return (
    <header className="mb-5 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onBoard}
        className="flex items-center gap-3 text-left"
        aria-label="Back to the board"
      >
        <span className="kob-face grid size-12 shrink-0 place-items-center kob-cut border-2 border-brand-deep bg-brand text-on-art">
          <Icon name="admin" tone="rgb(var(--on-art))" className="w-6" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-xl font-extrabold leading-tight">
            Staff centre
          </span>
          <span className="flex items-center gap-1.5 text-mini text-muted">
            <span className={cn(
              'kob-cut border-2 px-1.5 text-mark font-extrabold uppercase tracking-wide',
              rankLook,
            )}>
              {rankWord}
            </span>
            {panels} panels
          </span>
        </span>
      </button>

      {waiting > 0 && (
        <button
          type="button"
          onClick={onWaiting}
          className="kob-press kob-face kob-cut inline-flex items-center gap-2 border-2 border-b-4 border-gem/55 bg-gem/20 px-3 py-2 font-display text-base font-extrabold text-gem-bright transition-colors hover:bg-gem/30"
        >
          <span className="text-xl tabular-nums leading-none">{waiting}</span>
          waiting
        </button>
      )}

      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-xs text-muted sm:inline">
          <kbd className="kob-cut border-2 border-b-[3px] border-ink-line bg-ink-raised px-1 py-0.5 text-tiny font-bold">
            Ctrl K
          </kbd>{' '}
          to jump
        </span>
        {backTo}
      </div>
    </header>
  )
}

/** The strip above one open panel: back, and a way to another. */
export function PanelFrame({
  onBack, jump, children,
}: { onBack: () => void; jump?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        className="kob-press kob-cut inline-flex items-center gap-2 border-2 border-b-4 border-ink-line bg-ink-card px-3 py-2 text-sm font-extrabold transition-colors hover:bg-ink-hover"
      >
        <FontAwesomeIcon icon={faChevronLeft} className="text-xs" />
        The board
      </button>
      {children}
      {jump && <div className="ml-auto w-[11rem]">{jump}</div>}
    </div>
  )
}

export { faArrowRight }
