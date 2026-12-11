import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { faCreditCard, faGift } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { BuyScreen } from '@/components/money/BuyScreen'
import { Confirm } from '@/components/ui/Confirm'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { CurrencyMark } from '@/components/brand/Currency'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import { buyKlub, klubPlans, myKlub } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/*
 * How you are paying: a page, not a popup.
 *
 * Staw wanted it as its own screen with the way back at the top, the same
 * one a Catalog item has. Buying a membership is not a yes/no over the top
 * of the prices - it is the step where somebody checks what they picked.
 *
 * Both ways of paying ask before they take anything, cards included, so
 * the card path is already the right shape the day there is a processor
 * behind it. Today that row is off: there is none, and a card form with
 * nothing behind it is the fake functionality this project has a rule
 * against.
 */

const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`

/** One way to pay. Grey, pressable, with what it costs written on it. */
function Way({ icon, title, note, flag, on, onPick }: {
  icon: React.ReactNode
  title: string
  note?: string
  /** A word where the row is not available: Paused. */
  flag?: string
  on: boolean
  onPick?: () => void
}) {
  return (
    <button
      type="button"
      disabled={!on}
      onClick={onPick}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left transition-colors',
        on
          ? 'border-ink-line bg-ink-raised hover:border-brand hover:bg-brand/10'
          : 'cursor-not-allowed border-ink-line bg-ink-raised/50 opacity-60',
      )}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{title}</span>
        {note && <span className="block text-xs text-muted">{note}</span>}
      </span>
      {flag && (
        <span className="shrink-0 rounded-full border-2 border-ink-line px-2 py-0.5 text-mini font-extrabold uppercase tracking-wide text-muted">
          {flag}
        </span>
      )}
    </button>
  )
}

export default function KlubPay() {
  const { plan: code } = useParams<{ plan: string }>()
  const { profile } = useAuth()
  const toast = useToast()
  const go = useNavigate()

  const plans = useAsync(() => klubPlans(), [])
  const mine = useAsync(async () => (profile ? myKlub() : null), [profile?.id])

  /** Which way is being confirmed, if any. */
  const [asking, setAsking] = useState<'brix' | 'card' | null>(null)

  const plan = (plans.data ?? []).find((one) => one.code === code) ?? null
  useTitle(plan ? `${plan.label} of Klub Kobblon` : 'Klub Kobblon')

  const here = mine.data
  const afford = plan && here ? here.brix >= plan.brix : true
  const running = here && here.tier !== 'none' && here.until

  const pay = async () => {
    if (!plan) return
    try {
      const until = await buyKlub(plan.code)
      toast(`In the Klub until ${new Date(until).toLocaleDateString(undefined, {
        day: 'numeric', month: 'long', year: 'numeric',
      })}.`, 'success')
      go('/klub')
    } catch (err) {
      toast((err as Error).message)
      throw err
    }
  }

  if (plans.loading) {
    return <div className="mx-auto max-w-4xl px-4 py-4"><Skeleton className="h-64" /></div>
  }
  if (plans.error) {
    return <div className="mx-auto max-w-4xl px-4 py-4"><ErrorState message="The plans did not load." /></div>
  }
  if (!plan) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-4">
        <EmptyState title="No such plan!" body="That plan is off the shelf! The Klub page has the ones that are not." />
      </div>
    )
  }

  return (
    <>
      <BuyScreen
        back="/klub"
        backLabel="Back to Klub Kobblon"
        title={plan.label}
        lines={[
          { label: 'Klub Kobblon', value: `${plan.months} months` },
          {
            label: 'Starts',
            value: <span className="text-sm font-bold">{running ? 'When yours runs out' : 'Straight away'}</span>,
          },
        ]}
        total={<>Amount due: <span className="font-extrabold">{euros(plan.cents)}</span></>}
        foot={
          <div className="space-y-2">
            <Way
              icon={<Glyph icon={faCreditCard} className="text-muted" />}
              title="Continue to payment"
              note={euros(plan.cents)}
              flag="Paused"
              on={false}
            />
            <Way
              icon={<CurrencyMark className="h-5 w-5" />}
              title="Pay in Brix"
              note={
                here && !afford
                  ? `${formatCount(plan.brix)} Brix - you have ${formatCount(here.brix)}`
                  : `${formatCount(plan.brix)} Brix`
              }
              flag={here && !afford ? 'Short' : undefined}
              on={Boolean(profile) && !profile?.is_guest && afford}
              onPick={() => setAsking('brix')}
            />
            {!profile && (
              <p className="pt-1 text-center text-xs text-muted">Log in to pay for a membership.</p>
            )}
          </div>
        }
      >
        <div className="flex items-center justify-between gap-4 border-t-2 border-ink-line pt-2.5 text-sm">
          <span className="text-muted">Or pay in Brix</span>
          <span className="inline-flex items-center gap-1.5 font-bold tabular-nums">
            <CurrencyMark className="h-[0.95em] w-[0.95em]" />
            {formatCount(plan.brix)}
          </span>
        </div>
      </BuyScreen>

      <Confirm
        open={asking !== null}
        onClose={() => setAsking(null)}
        onConfirm={pay}
        tone="primary"
        icon={asking === 'card' ? faCreditCard : faGift}
        title={plan ? `Pay for ${plan.label.toLowerCase()} of Klub?` : 'Pay for Klub?'}
        lead={
          plan
            ? asking === 'card'
              ? `${euros(plan.cents)} on your card, now.`
              : `${formatCount(plan.brix)} Brix, taken now.`
            : undefined
        }
        points={plan ? [
          `${plan.months} months of Klub Kobblon.`,
          running
            ? 'Added to the end of what you already have.'
            : 'It starts straight away.',
          'There is no refund once it is paid.',
        ] : undefined}
        confirmText={asking === 'card' ? 'Pay by card' : 'Pay in Brix'}
      />
    </>
  )
}
