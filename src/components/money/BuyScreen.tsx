import type { ReactNode } from 'react'
import { useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faGift, faUser } from '@fortawesome/free-solid-svg-icons'
import { Avatar } from '@/components/ui/Avatar'
import { BackLink } from '@/components/ui/BackLink'
import { useAuth } from '@/hooks/useAuth'
import { avatarOf } from '@/lib/avatars'
import { cn } from '@/lib/cn'

/**
 * The one screen anybody buys anything on.
 *
 * Staw sent the shape and asked for it for both: "and the buy page (for
 * klub & brix too) could be something like that". You on the left, what
 * you picked on the right, what you get spelled out, the total at the
 * bottom, one button under it.
 *
 * Gifting is drawn and switched off, which is the honest state: nothing
 * behind it sends anybody anything yet. A tab that looks pressable and
 * does nothing is the fake functionality `docs/neoclassic.md` forbids, so
 * it says so rather than pretending.
 */
export function BuyScreen({
  back, backLabel, title, lines, total, foot, children,
}: {
  back: string
  backLabel: string
  title: string
  /** What you get, spelled out: a label on the left, the thing on the right. */
  lines: { label: string; value: ReactNode }[]
  /** The money, at the bottom, over the button. */
  total: ReactNode
  /** The button, or the row of ways to pay. */
  foot: ReactNode
  /** Anything extra under the lines: a warning, a note about renewals. */
  children?: ReactNode
}) {
  const { profile } = useAuth()
  const [gift, setGift] = useState(false)

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-4 sm:px-4">
      <BackLink to={back}>{backLabel}</BackLink>

      {/*
        * Centred as a pair, not stretched across the page. Staw: "its
        * still not centered for when u buy something". The panel has a
        * width of its own and the two sit in the middle together, the
        * way his reference does, instead of a narrow card on the left
        * and everything else filling whatever is left over.
        */}
      <div className="flex flex-col items-center justify-center gap-4 md:flex-row md:items-stretch">
        {/* You, standing beside what you are buying. */}
        <div className="hidden w-52 shrink-0 flex-col items-center justify-center overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-raised p-6 md:flex">
          <Avatar
            src={avatarOf(profile)}
            name={profile?.display_name ?? 'You'}
            personId={profile?.id ?? null}
            className="h-28 w-28"
          />
          {/* `min-w-0` on the column and `break-words` here: a long
              display name was running under the panel beside it instead
              of wrapping, which is what Staw's arrow is pointing at. */}
          <p className="mt-3 w-full break-words text-center text-sm font-bold leading-snug">
            {profile?.display_name ?? 'You'}
          </p>
          <p className="w-full break-all text-center text-xs text-muted">
            @{profile?.username ?? 'you'}
          </p>
        </div>

        <div className="w-full max-w-md overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-card">
          <h1 className="border-b-2 border-ink-line px-4 py-3 text-center font-display text-xl font-extrabold">
            {title}
          </h1>

          <div className="flex gap-2 p-3">
            <Tab on={!gift} onPick={() => setGift(false)} icon={faUser}>
              Buy for myself
            </Tab>
            <Tab on={gift} icon={faGift} flag="Soon">
              Buy as a gift
            </Tab>
          </div>

          <div className="space-y-2.5 border-t-2 border-ink-line px-4 py-4">
            <p className="text-center text-sm font-bold">You will get:</p>
            {lines.map((line) => (
              <div key={line.label} className="flex items-center justify-between gap-4 text-sm">
                <span className="text-muted">{line.label}</span>
                <span className="font-display text-lg font-extrabold tabular-nums">
                  {line.value}
                </span>
              </div>
            ))}
            {children}
          </div>

          <div className="border-t-2 border-ink-line px-4 py-4">
            <p className="mb-3 text-center text-sm">{total}</p>
            {foot}
          </div>
        </div>
      </div>
    </div>
  )
}

function Tab({ on, onPick, icon, flag, children }: {
  on: boolean
  onPick?: () => void
  icon: typeof faUser
  /** A word where the tab is drawn but cannot be used. */
  flag?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={!onPick}
      onClick={onPick}
      aria-pressed={on}
      className={cn(
        'flex flex-1 items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition-colors',
        on
          ? 'border-brand bg-brand/15 text-white'
          : onPick
            ? 'border-ink-line bg-ink-raised text-white/60 hover:text-white'
            : 'cursor-not-allowed border-ink-line bg-ink-raised/50 text-white/30',
      )}
    >
      <Glyph icon={icon} />
      {children}
      {flag && (
        <span className="rounded-full border-2 border-ink-line px-1.5 text-mark font-extrabold uppercase tracking-wide text-muted">
          {flag}
        </span>
      )}
    </button>
  )
}
