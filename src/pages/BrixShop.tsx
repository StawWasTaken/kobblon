import { Link, useParams } from 'react-router-dom'
import { faBolt } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Page } from '@/components/layout/AppShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { CurrencyMark } from '@/components/brand/Currency'
import { BuyScreen } from '@/components/money/BuyScreen'
import { EmptyState } from '@/components/ui/States'
import { Button } from '@/components/ui/Button'
import { useTitle } from '@/hooks/useTitle'
import { formatCount } from '@/lib/format'
import { BRIX_PACKS, euros, packByCode } from '@/lib/brixPacks'
import type { BrixPack } from '@/lib/brixPacks'
import { cn } from '@/lib/cn'

/**
 * The Brix shelf, and the screen for one pile of them.
 *
 * Staw sent both and asked for the second in the same shape as Klub's:
 * you on the left, what you picked on the right, the total at the bottom.
 *
 * **Nothing here takes money yet**, and it says so rather than pretending:
 * there is no processor behind the site, so the one button is drawn and
 * switched off, the way the card row on Klub's screen has been since it
 * was written. The prices and the amounts are real; the till is not open.
 */
export default function BrixShop() {
  const { pack: code } = useParams<{ pack?: string }>()
  const chosen = code ? packByCode(code) : null

  useTitle(chosen ? chosen.label : 'Get Brix')

  if (code && !chosen) {
    return (
      <Page>
        <EmptyState
          title="No such pile!"
          body="That one is off the shelf. The others are all still here!"
          action={<Button to="/brix/buy">See the piles</Button>}
        />
      </Page>
    )
  }

  if (chosen) {
    return (
      <BuyScreen
        back="/brix/buy"
        backLabel="Back to the piles"
        title={chosen.label}
        lines={[{
          label: 'Brix added to your account',
          value: (
            <span className="inline-flex items-center gap-1.5 text-space">
              <CurrencyMark className="h-[0.9em] w-[0.9em]" />
              {formatCount(chosen.brix)}
            </span>
          ),
        }]}
        total={<>Amount due: <span className="font-extrabold">{euros(chosen.cents)}</span></>}
        foot={
          <>
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl border-2 border-ink-line bg-ink-raised/50 px-4 py-3 text-sm font-extrabold text-white/30"
            >
              Continue to payment
            </button>
            <p className="mt-2 text-center text-xs text-muted">
              Card payments are not switched on yet! Quests and selling your
              own things are how Brix come in for now.
            </p>
          </>
        }
      />
    )
  }

  return (
    <Page className="space-y-4">
      <PageHeader
        tone="line"
        title="Get Brix"
        lead="Pick a pile. Brix buy things in the Catalog, gamepasses and Klub Kobblon!"
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {BRIX_PACKS.map((one) => <Pile key={one.code} pack={one} />)}
      </div>
    </Page>
  )
}

/** One pile on the shelf: what you get, big, and what it costs under it. */
function Pile({ pack }: { pack: BrixPack }) {
  return (
    <Link
      to={`/brix/buy/${pack.code}`}
      className={cn(
        'group relative flex flex-col overflow-hidden kob-cut-lg border-2 transition-colors',
        pack.grand
          ? 'border-craft bg-craft/10 hover:border-craft-bright'
          : pack.top
            ? 'border-white bg-ink-card hover:border-brand'
            : 'border-ink-line bg-ink-card hover:border-brand/60',
      )}
    >
      {pack.top && (
        <span className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-bl-xl bg-white px-2 py-1 text-mark font-extrabold uppercase tracking-wide text-ink">
          <Glyph icon={faBolt} /> Top pick
        </span>
      )}

      <div className="flex items-center gap-3 p-4">
        <span className={cn(
          'font-display text-base font-extrabold',
          pack.grand && 'text-craft-bright',
        )}>
          {pack.label}
        </span>
      </div>

      <div className="flex items-end justify-between gap-3 px-4 pb-3">
        <CurrencyMark className={cn('h-10 w-10', pack.grand && 'opacity-90')} />
        <span className={cn(
          'font-display text-3xl font-extrabold leading-none tabular-nums',
          pack.grand ? 'text-craft-bright' : 'text-space',
        )}>
          x{formatCount(pack.brix)}
        </span>
      </div>

      <span className="border-t-2 border-ink-line px-4 py-2.5 text-center text-sm font-bold">
        {euros(pack.cents)}
      </span>
    </Link>
  )
}
