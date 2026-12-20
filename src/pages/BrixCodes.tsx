import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faGift, faCircleXmark, faChevronDown, faCircleQuestion,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Kobby } from '@/components/brand/Kobby'
import { Card } from '@/components/ui/Card'
import { Slab } from '@/components/ui/Slab'
import { PixelField } from '@/components/brand/PixelField'
import { Button } from '@/components/ui/Button'
import { CurrencyMark } from '@/components/brand/Currency'
import { BrixShell } from '@/components/money/BrixShell'
import { useAuth } from '@/hooks/useAuth'
import { useTitle } from '@/hooks/useTitle'
import { redeemCode } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { currency } from '@/lib/currency'

/**
 * Taking a code.
 *
 * The database decides everything: whether the code is real, whether it is
 * still going, whether you have had it, and what it is worth. This page types
 * it in and says what came back, which is the whole of its job.
 *
 * Staw asked for the box itself to be the page: one field in the middle,
 * letters spaced out the way a code is written, the agreement line under it,
 * and the questions beside it rather than in front of it. No placeholder
 * code either - a real one printed in the box is a code given away.
 */

/**
 * What a code may contain, which Staw settled: lower case letters and
 * digits, nothing else. "welcome26", "spookytreat5". So the field takes
 * what it is given and keeps only that, rather than letting somebody type
 * a space or a capital and be told no by the database afterwards.
 */
const tidy = (said: string) => said.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Asked and answered. Nothing here promises anything the site does not do. */
const questions: { q: string; a: string }[] = [
  {
    q: 'Where do codes come from?',
    a: 'Kobblon events and announcements, mostly in #codes on our Discord. Never sold, never traded!',
  },
  {
    q: 'What does one look like?',
    a: 'Lower case letters and numbers, like welcome26. The box keeps your typing to that.',
  },
  {
    q: 'How many times can I use one?',
    a: 'Once per account.',
  },
  {
    q: 'Mine was refused. Why?',
    a: 'It ran out, it closed, or you have had it. The box says which!',
  },
  {
    q: `Where do the ${currency.plural} go?`,
    a: 'Straight onto your balance, and onto your transactions as a line you can read back.',
  },
  {
    q: 'Somebody is offering me a code.',
    a: 'Nobody here will ever ask for your password or your account for one. Report them!',
  },
]

function Question({ one }: { one: { q: string; a: string } }) {
  return (
    <details className="group border-b border-ink-line last:border-0 open:bg-ink-raised/60">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 text-sm font-bold transition-colors hover:bg-ink-hover">
        <span className="min-w-0 flex-1 group-open:text-brand-bright">{one.q}</span>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-ink-raised text-muted transition-transform duration-200 group-open:rotate-180 group-open:bg-brand/20 group-open:text-brand-bright">
          <Glyph icon={faChevronDown} className="h-3 w-3" />
        </span>
      </summary>
      {/* The answer slides rather than appearing, which is the one bit of
          movement an accordion needs to read as one. */}
      <p className="px-5 pb-4 text-sm text-muted">{one.a}</p>
    </details>
  )
}

export default function BrixCodes() {
  useTitle('Redeem a code')
  const { refreshProfile } = useAuth()

  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<{ good: boolean; words: string; reward?: number } | null>(null)

  const redeem = async () => {
    if (!code.trim()) return
    setBusy(true)
    setSaid(null)
    try {
      const answer = await redeemCode(code)
      setSaid({ good: true, words: answer.message, reward: answer.reward })
      setCode('')
      await refreshProfile()
    } catch (err) {
      setSaid({ good: false, words: err instanceof Error ? err.message : 'That did not work.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <BrixShell icon={faGift} title="Redeem a code">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,19rem)] lg:items-start">
        {/* ------------------------------------------------- the box */}
        <Card className="relative overflow-hidden">
          <PixelField className="opacity-25" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink-card/40 via-ink-card/80 to-ink-card"
          />

          <div className="relative mx-auto flex w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center">
            {/*
              * The Brick on its stand, not a gift box in a square.
              *
              * Staw: "for brix you could put one instead of the gift icon
              * in the redeem card". A code pays out Brix, so the drawing of
              * the thing being paid out says what this screen does better
              * than a 24-pixel present does - and this is the one screen
              * with the room for it. The tab still wears `faGift`, which is
              * a 14-pixel mark in a row of them and has to stay a glyph.
              */}
            <Kobby mood="brix" size="lg" />

            <h2 className="mt-5 font-display text-3xl font-extrabold sm:text-4xl">Enter your code</h2>

            <label className="mt-6 block w-full">
              <span className="sr-only">Your code</span>
              <input
                value={code}
                onChange={(e) => setCode(tidy(e.target.value))}
                onKeyDown={(e) => { if (e.key === 'Enter') void redeem() }}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={32}
                placeholder="------"
                aria-label="Your code"
                className="h-[4.5rem] w-full kob-cut-lg border-2 border-ink-line bg-ink-raised text-center font-mono text-2xl font-extrabold lowercase tracking-[0.35em] text-white outline-none transition-[border-color,box-shadow] placeholder:text-white/15 focus:border-brand focus:shadow-[0_0_0_4px_rgba(27,52,232,0.25)]"
              />
            </label>

            <Button
              onClick={redeem}
              loading={busy}
              disabled={busy || !code.trim()}
              size="lg"
              className="mt-4 h-14 w-full text-base tracking-wide"
            >
              Redeem
            </Button>

            {/* Keyed on what was said, so a second go at a code animates
                again rather than silently swapping the words in place. */}
            {said && (
              <div
                key={said.words}
                role="status"
                className={
                  said.good
                    ? 'mt-5 w-full animate-pop-in overflow-hidden kob-cut-lg border-2 border-space/40 bg-space/15 p-4'
                    : 'mt-5 w-full animate-pop-in kob-cut-lg border-2 border-danger/40 bg-danger/10 p-4'
                }
              >
                {said.good ? (
                  <>
                    {!!said.reward && (
                      <p className="flex items-center justify-center gap-2 font-display text-4xl font-extrabold tabular-nums text-space-bright">
                        <CurrencyMark className="h-8 w-8" />
                        {formatCount(said.reward)}
                      </p>
                    )}
                    <p className="mt-2 text-sm font-bold">{said.words}</p>
                  </>
                ) : (
                  <p className="flex items-center justify-center gap-3 text-sm font-bold">
                    <Glyph icon={faCircleXmark} className="shrink-0 text-danger" />
                    {said.words}
                  </p>
                )}
              </div>
            )}

            {/* One line, three links. Staw: "too much wordy". The sentence
                around them was longer than the thing the page does. */}
            <p className="mt-6 text-xs text-muted">
              One go per account. Read the{' '}
              <Link to="/terms" className="font-bold text-white/70 hover:text-white">terms</Link>
              {', the '}
              <Link to="/policies/money" className="font-bold text-white/70 hover:text-white">
                {currency.plural} policy
              </Link>
              {' and the '}
              <Link to="/guidelines" className="font-bold text-white/70 hover:text-white">guidelines</Link>.
            </p>
          </div>
        </Card>

        {/* ------------------------------------------------- questions */}
        {/* A named box, like every other named box on the site, instead of
            a card with a heading drawn into its first row by hand. */}
        <Slab title="Questions" icon={faCircleQuestion} flush>
          {questions.map((one) => <Question key={one.q} one={one} />)}
        </Slab>
      </div>
    </BrixShell>
  )
}
