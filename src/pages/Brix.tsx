import { useMemo, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import {
  faArrowDown, faArrowUp, faGift, faReceipt, faScaleBalanced,
  faChartLine,
  faListUl,
} from '@fortawesome/free-solid-svg-icons'
import { Slab } from '@/components/ui/Slab'
import { Button } from '@/components/ui/Button'
import { Choices } from '@/components/ui/Choices'
import { ErrorState } from '@/components/ui/States'
import { Transactions } from '@/components/money/Transactions'
import { BrixShell } from '@/components/money/BrixShell'
import { LineGraph } from '@/components/ui/Graph'
import { CurrencyMark } from '@/components/brand/Currency'
import { GuestGate } from '@/components/ui/GuestGate'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import { myTransactions } from '@/lib/api'
import { currency, movementWords } from '@/lib/currency'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/*
 * Where your money went.
 *
 * Settings is for changing things about your account; this is for reading
 * what has happened to it, which is a different job and deserves its own
 * address. The whole thing is your own: the function behind it only ever
 * looks at whoever is asking.
 */
const ranges = [
  { value: '7', label: 'Last week' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 3 months' },
  { value: '0', label: 'Everything' },
] as const

/* Not "Everything": the range beside it already has one, and two chips with
   the same word on them a centimetre apart is a control nobody can read. */
const kinds = [
  { value: 'all', label: 'Both ways' },
  { value: 'in', label: 'Coming in' },
  { value: 'out', label: 'Going out' },
] as const

type Range = (typeof ranges)[number]['value']
type Side = (typeof kinds)[number]['value']

/** A total with its own colour, big enough to read across the page. */
function Tile({ icon, label, amount, tone }: {
  icon: typeof faArrowDown
  label: string
  amount: number
  tone: string
}) {
  return (
    <div className="flex items-center gap-3 kob-cut-lg border-2 border-ink-line bg-ink-card px-4 py-3.5">
      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-raised', tone)}>
        <Glyph icon={icon} />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-display text-lg font-extrabold tabular-nums leading-none">
          <CurrencyMark className="h-[0.8em] w-[0.8em]" />
          {formatCount(Math.abs(amount))}
        </span>
        <span className="mt-1 block text-xs text-muted">{label}</span>
      </span>
    </div>
  )
}

/** One line of the summary: what a kind of movement added up to. */
function Line({ label, amount, muted }: { label: string; amount: number; muted?: boolean }) {
  return (
    <div className="flex items-center gap-4 border-b border-ink-line/70 py-2.5 last:border-0">
      <span className={cn('min-w-0 flex-1 truncate text-sm', muted ? 'text-muted' : '')}>
        {label}
      </span>
      <span className="inline-flex items-center gap-1 font-display text-sm font-extrabold tabular-nums">
        <CurrencyMark className="h-[0.85em] w-[0.85em]" />
        {formatCount(Math.abs(amount))}
      </span>
    </div>
  )
}

/** Half of the breakdown: a heading, its lines, and what they add up to. */
function Side({ heading, tone, rows, total, empty }: {
  heading: string
  tone: string
  rows: [string, number][]
  total: number
  empty: string
}) {
  return (
    <div>
      <p className={cn('mb-1 text-mini font-extrabold uppercase tracking-wide', tone)}>{heading}</p>
      {rows.length
        ? rows.map(([kind, amount]) => (
          <Line key={kind} label={movementWords(kind)} amount={amount} />
        ))
        : <p className="py-2 text-sm text-muted">{empty}</p>}
      <Line label="Total" amount={total} />
    </div>
  )
}

export default function Brix() {
  useTitle('Transactions')
  const { profile } = useAuth()

  const [range, setRange] = useState<Range>('30')
  const [side, setSide] = useState<Side>('all')

  const rows = useAsync(
    async () => (profile ? myTransactions({ days: Number(range) }) : []),
    [profile?.id, range],
  )

  const shown = (rows.data ?? []).filter((row) => (
    side === 'all' ? true : side === 'in' ? row.amount > 0 : row.amount < 0
  ))

  /*
   * The summary is worked out from the same rows the list is drawn from, so
   * the two can never disagree with each other.
   */
  const summary = useMemo(() => {
    const incoming = new Map<string, number>()
    const outgoing = new Map<string, number>()

    for (const row of rows.data ?? []) {
      const into = row.amount > 0 ? incoming : outgoing
      into.set(row.kind, (into.get(row.kind) ?? 0) + row.amount)
    }

    const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0)
    return {
      incoming: [...incoming.entries()].sort((a, b) => b[1] - a[1]),
      outgoing: [...outgoing.entries()].sort((a, b) => a[1] - b[1]),
      inTotal: sum(incoming),
      outTotal: sum(outgoing),
    }
  }, [rows.data])

  /*
   * A day a row, for the chart. Days with nothing on them are still days:
   * a line with the quiet weeks taken out of it is a line that lies about
   * how fast anything happened.
   *
   * "Everything" has no window to draw, so it falls back to the last ninety
   * days rather than inventing an axis from the first movement on the
   * account.
   */
  const daily = useMemo(() => {
    const days = Number(range) || 90
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - (days - 1))

    const inPer: number[] = Array.from({ length: days }, () => 0)
    const outPer: number[] = Array.from({ length: days }, () => 0)
    const labels: string[] = []

    for (let i = 0; i < days; i += 1) {
      const day = new Date(start)
      day.setDate(start.getDate() + i)
      labels.push(`${day.getDate()}/${day.getMonth() + 1}`)
    }

    for (const row of rows.data ?? []) {
      const when = new Date(row.created_at)
      when.setHours(0, 0, 0, 0)
      const at = Math.round((when.getTime() - start.getTime()) / 86_400_000)
      if (at < 0 || at >= days) continue
      if (row.amount > 0) inPer[at] += row.amount
      else outPer[at] += -row.amount
    }

    return { labels, inPer, outPer, anything: (rows.data ?? []).length > 0 }
  }, [rows.data, range])

  return (
    <BrixShell
      icon={faReceipt}
      title="Transactions"
      lead={`Every ${currency.plural} in and out!`}
      actions={
        <GuestGate action="redeem codes">
          <Button icon={faGift} to="/transactions/codes">Redeem a code</Button>
        </GuestGate>
      }
    >
      <div className="space-y-4">
        {rows.error && <ErrorState message={rows.error} onRetry={rows.reload} />}

        {/* What the stretch came to, three numbers wide. */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Tile icon={faArrowDown} label="Came in" amount={summary.inTotal} tone="text-space-bright" />
          <Tile icon={faArrowUp} label="Went out" amount={summary.outTotal} tone="text-danger" />
          <Tile
            icon={faScaleBalanced}
            label={summary.inTotal + summary.outTotal >= 0 ? 'Up over the stretch' : 'Down over the stretch'}
            amount={summary.inTotal + summary.outTotal}
            tone="text-brand-bright"
          />
        </div>

        {/*
          * The range picker sits on the chart it changes.
          *
          * Staw: "misplaced buttons/text". Two chip rows floated above
          * the page, neither of them touching the thing it filtered. A
          * box's one control belongs on that box's strip, which is what
          * `aside` is for.
          */}
        <Slab
          title="Day by day"
          icon={faChartLine}
          aside={
            <Choices
              size="sm"
              label="How far back"
              value={range}
              options={ranges.map((one) => ({ value: one.value, label: one.label }))}
              onChange={(next) => setRange(next as Range)}
            />
          }
        >
          {daily.anything ? (
            <LineGraph
              labels={daily.labels}
              series={[
                { label: 'Came in', values: daily.inPer, tone: 'text-space-bright', summary: 'sum' },
                { label: 'Went out', values: daily.outPer, tone: 'text-danger', summary: 'sum' },
              ]}
            />
          ) : (
            <p className="py-10 text-center text-sm text-muted">
              Nothing moved in this stretch. Go and earn some!
            </p>
          )}
        </Slab>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
          {/*
            * One box for the breakdown, not two.
            *
            * Staw: "too much infos". Coming in and going out were two
            * framed boxes with a heading each, saying one list apiece.
            * They are two halves of the same answer, so they are one box
            * with a line between them now.
            */}
          <Slab title="By kind" icon={faScaleBalanced}>
            <Side heading="Coming in" tone="text-space-bright" rows={summary.incoming} total={summary.inTotal} empty="Nothing came in yet!" />
            <div className="my-3 border-t border-ink-line" />
            <Side heading="Going out" tone="text-danger" rows={summary.outgoing} total={summary.outTotal} empty="Nothing went out yet!" />
          </Slab>

          {/* The way-filter rides the list it filters, for the same reason. */}
          <Slab
            title="Every movement"
            icon={faListUl}
            flush
            aside={
              <Choices
                size="sm"
                tone="soft"
                label="Which way"
                value={side}
                options={kinds.map((one) => ({ value: one.value, label: one.label }))}
                onChange={(next) => setSide(next as Side)}
              />
            }
          >
            <Transactions
              rows={shown}
              loading={rows.loading}
              empty={
                side === 'all'
                  ? 'Nothing has moved in this stretch.'
                  : side === 'in' ? 'Nothing came in.' : 'Nothing went out.'
              }
            />
          </Slab>
        </div>
      </div>
    </BrixShell>
  )
}
