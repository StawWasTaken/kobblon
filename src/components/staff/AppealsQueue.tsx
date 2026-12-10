/*
 * The appeals queue.
 *
 * `decide_appeal` has existed since 0072 and nothing has ever called it.
 * Every appeal written from the standing page is a row sitting at `open`,
 * and the person who wrote it was told, in those words, that a human
 * reads every one. This is the screen that makes that true.
 *
 * Laid out as two sides because that is the decision: what was done, and
 * what they say about it. The left is the decision in full - the rule, the
 * evidence it was based on, which rank decided it, and how their bar
 * stands now. The right is their own words, untouched.
 *
 * Which rank, never who. The status page has followed that rule since
 * 0203 and so does this: handing a browser the id of the moderator who
 * suspended somebody is how a moderator gets harassed.
 */
import { useState } from 'react'
import { Linkify } from '@/components/ui/Linkify'
import { Glyph } from '@/components/brand/Glyph'
import {
  faGavel, faCircleCheck, faBan, faClock, faScaleBalanced, faQuoteLeft, faArrowUp,
  faHourglassHalf, faInbox, faThumbsUp, faThumbsDown,
} from '@fortawesome/free-solid-svg-icons'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Drawer } from '@/components/ui/Drawer'
import { StatTile } from '@/components/ui/StatTile'
import { Tabs } from '@/components/ui/Tabs'
import { Skeleton, ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAsync } from '@/hooks/useAsync'
import {
  BehaviourBar, ByBadge, bandTone, bandWord, historyWord,
} from '@/components/social/standing'
import { appealQueue, appealCounts, decideAppeal, type AppealOutcome } from '@/lib/api'
import { AskKobby } from '@/components/staff/AskKobby'
import type { AppealRow } from '@/lib/api'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/cn'

/** "a suspension", not "suspended": the title reads as a sentence. */
const againstWord: Record<string, string> = {
  warning: 'a warning',
  content_removed: 'a takedown',
  feature_block: 'something being switched off',
  suspension: 'a suspension',
  termination: 'an account being closed',
  chat_timeout: 'a chat suspension',
}

const waited = (hours: number) => {
  if (hours < 1) return 'just now'
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'}`
  return `${Math.round(hours / 24)} days`
}

export function AppealsQueue() {
  const [which, setWhich] = useState<'open' | 'answered' | 'all'>('open')
  const [open, setOpen] = useState<AppealRow | null>(null)

  const queue = useAsync(async () => appealQueue(which), [which])
  const counts = useAsync(async () => appealCounts(), [])

  const after = () => { queue.reload(); counts.reload(); setOpen(null) }
  const sums = counts.data

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Somebody disagreeing with a decision. They were told a person who was not part of it
        reads this, so that is the job: read what was done, read what they say, and either put
        it back or leave it. Upholding one voids the decision, lifts its weight off their
        behaviour bar, and lets a suspension go if nothing else is holding it.
      </p>

      <div className="grid gap-2 sm:grid-cols-4">
        <StatTile icon={faInbox} value={sums?.waiting ?? null} label="Waiting" />
        <StatTile
          icon={faHourglassHalf}
          value={sums ? waited(sums.oldest_hours) : null}
          label="Oldest one"
          className={sums && sums.oldest_hours > 72 ? 'border-warn/40 bg-warn/[0.07]' : undefined}
        />
        <StatTile icon={faThumbsUp} value={sums?.upheld_30d ?? null} label="Upheld, 30 days" />
        <StatTile icon={faThumbsDown} value={sums?.declined_30d ?? null} label="Declined, 30 days" />
      </div>

      <Tabs
        label="Which appeals"
        value={which}
        onChange={(next) => setWhich(next as typeof which)}
        options={[
          { value: 'open', label: 'Waiting' },
          { value: 'answered', label: 'Answered' },
          { value: 'all', label: 'Everything' },
        ]}
      />

      {queue.loading ? <Skeleton className="h-40" />
        : queue.error ? <ErrorState message={queue.error} onRetry={queue.reload} />
        : !queue.data?.length ? (
          <p className="py-6 text-center text-sm text-muted">
            {which === 'open' ? 'Nobody is waiting on an answer.' : 'Nothing here.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {queue.data.map((one, i) => (
              <li
                key={one.id}
                className="animate-row-in"
                style={{ animationDelay: `${Math.min(i, 12) * 28}ms` }}
              >
                <AppealLine one={one} onOpen={() => setOpen(one)} />
              </li>
            ))}
          </ul>
        )}

      {open && <AppealDrawer one={open} onClose={() => setOpen(null)} onDecided={after} />}
    </div>
  )
}

export function AppealLine({ one, onOpen }: { one: AppealRow; onOpen: () => void }) {
  const slow = one.status === 'open' && one.waiting_hours > 72

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border-2 px-4 py-3 text-left transition-colors',
        slow
          ? 'border-warn/40 bg-warn/[0.06] hover:border-warn/70'
          : 'border-ink-line bg-ink-raised hover:border-white/25',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{historyWord[one.action] ?? one.action}</span>
          <ByBadge rank={one.by_rank} />
          <span className="text-xs text-muted">@{one.username ?? 'somebody'}</span>
          {one.status === 'open' ? (
            <Badge tone={slow ? 'warm' : 'brand'}>Waiting {waited(one.waiting_hours)}</Badge>
          ) : (
            <Badge tone={one.status === 'upheld' ? 'space'
              : one.status === 'worsened' ? 'danger' : 'neutral'}>
              {one.status === 'upheld' ? 'Upheld'
                : one.status === 'worsened' ? 'Up a rung' : 'Declined'}
            </Badge>
          )}
          {one.rule_ord && <span className="text-xs text-muted">Rule {one.rule_ord}</span>}
        </span>
        <span className="mt-1 block truncate text-xs text-white/60">{one.body}</span>
      </span>

      <span className="shrink-0 text-right">
        <span className={cn('block font-display text-lg font-extrabold tabular-nums', bandTone[one.band])}>
          {one.score}
        </span>
        <span className="block text-mini text-muted">their bar</span>
      </span>
    </button>
  )
}

/* ------------------------------------------------------------ one appeal */

export function AppealDrawer({ one, onClose, onDecided }: {
  one: AppealRow
  onClose: () => void
  onDecided: () => void
}) {
  const say = useToast()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<AppealOutcome | null>(null)
  /* Which answer a draft should be written for. Declined is the common
     one, and it is the one worth being careful about. */
  const [draftFor, setDraftFor] = useState<AppealOutcome>('declined')

  /*
   * Three answers since 0227, not two. Worsening leaves the original
   * decision standing and adds one rung above it, so the button says what
   * it does rather than "reject harder".
   */
  const said_after: Record<AppealOutcome, string> = {
    upheld: 'Upheld. It has been taken back.',
    declined: 'Declined. They have been told.',
    worsened: 'Taken up a rung. They have been told what and why.',
  }

  const decide = async (outcome: AppealOutcome) => {
    const said = note.trim()
    if (said.length < 10) {
      say('Say why. They are sent this, word for word.', 'error')
      return
    }
    setBusy(outcome)
    try {
      await decideAppeal(one.id, outcome, said)
      say(said_after[outcome], 'success')
      onDecided()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      width="lg"
      title={`Appeal against ${againstWord[one.action] ?? 'a decision'}`}
      badge={
        one.status === 'open'
          ? <Badge tone="brand">Waiting {waited(one.waiting_hours)}</Badge>
          : <Badge tone={one.status === 'upheld' ? 'space' : one.status === 'worsened' ? 'danger' : 'neutral'}>
              {one.status === 'upheld' ? 'Upheld'
                : one.status === 'worsened' ? 'Taken up a rung' : 'Declined'}
            </Badge>
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>@{one.username ?? 'somebody'}</span>
          {one.attempt > 1 && <span>second and last go</span>}
          {one.subject === 'timeout' && <span>about a suspension, not a violation</span>}
          <span>sent {timeAgo(one.created_at)}</span>
          <span>decision made {timeAgo(one.decided_on)}</span>
        </span>
      }
      footer={one.status === 'open' ? (
        <>
          <Button
            size="sm"
            variant="subtle"
            icon={faCircleCheck}
            loading={busy === 'upheld'}
            disabled={!!busy}
            onClick={() => void decide('upheld')}
            className="border-space/50 text-space-bright"
          >
            Put it back
          </Button>
          <Button
            size="sm"
            variant="subtle"
            icon={faBan}
            loading={busy === 'declined'}
            disabled={!!busy}
            onClick={() => void decide('declined')}
          >
            It stands
          </Button>
          <Button
            size="sm"
            variant="danger"
            icon={faArrowUp}
            loading={busy === 'worsened'}
            disabled={!!busy}
            onClick={() => void decide('worsened')}
          >
            Up a rung
          </Button>
          <p className="ml-auto text-xs text-muted">
            They are sent what you write, as you write it.
          </p>
        </>
      ) : undefined}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {/* ------------------------------------------- what was decided */}
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-display text-xs uppercase tracking-wider text-muted">
            <Glyph icon={faGavel} />
            What was decided
          </p>

          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-base font-extrabold">
                {historyWord[one.action] ?? one.action}
              </span>
              <ByBadge rank={one.by_rank} />
              {one.is_void && <Badge tone="space">Already void</Badge>}
            </div>

            <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Glyph icon={faClock} />
              {timeAgo(one.decided_on)}
              {one.expires_at && <span>· until {new Date(one.expires_at).toLocaleDateString()}</span>}
            </p>

            {one.rule_title && (
              <p className="flex items-start gap-2 rounded-xl border-2 border-ink-line bg-ink-raised px-3 py-2 text-sm">
                <Glyph icon={faScaleBalanced} className="mt-0.5 text-brand-bright" />
                <span>
                  <span className="font-bold">
                    {one.rule_ord ? `Rule ${one.rule_ord} - ` : ''}{one.rule_title}
                  </span>
                </span>
              </p>
            )}

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">
              {one.reason}
            </p>

            {one.evidence && (
              <div>
                <p className="mb-1.5 flex items-center gap-2 text-mini font-extrabold uppercase tracking-wide text-muted">
                  <Glyph icon={faQuoteLeft} />
                  What it was based on
                </p>
                <blockquote className="rounded-xl rounded-tl-md border-2 border-warn/30 bg-warn/[0.07] px-3 py-2">
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85">
                    <Linkify>{one.evidence}</Linkify>
                  </p>
                </blockquote>
              </div>
            )}

            {!one.evidence && (
              <p className="text-xs text-muted">
                Nothing was kept with this decision. Anything decided before the evidence
                column existed has none, which is a reason to be careful rather than a
                reason to decline.
              </p>
            )}
          </Card>

          {/* ------------------------------------------- how they stand */}
          <Card className="space-y-2 p-4">
            <div className="flex items-end justify-between gap-3">
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
                Their bar now
              </p>
              <p className={cn('font-display text-lg font-extrabold tabular-nums', bandTone[one.band])}>
                {one.score}<span className="text-xs text-muted">/100</span>
              </p>
            </div>
            <BehaviourBar score={one.score} band={one.band} />
            <p className={cn('text-sm font-bold', bandTone[one.band])}>{bandWord[one.band]}</p>
          </Card>
        </div>

        {/* ------------------------------------------------ what they say */}
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-display text-xs uppercase tracking-wider text-muted">
            <Glyph icon={faQuoteLeft} />
            What they say
          </p>

          <Card className="p-4">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85">
              <Linkify>{one.body}</Linkify>
            </p>
          </Card>

          {one.status === 'open' ? (
            <label className="block">
              <span className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-muted">
                What they are told
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={7}
                maxLength={1000}
                placeholder="Why it stands, or why it does not. They are sent this word for word, so write it to them."
                className="w-full resize-y rounded-xl border-2 border-ink-line bg-ink-raised p-3 text-sm leading-relaxed outline-none transition-colors placeholder:text-white/30 focus:border-brand"
              />
              <span className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                  {note.trim().length < 10
                    ? `At least ${10 - note.trim().length} more characters.`
                    : `${1000 - note.length} left.`}
                </span>
                {/*
                  * Kobby writes it; a person sends it.
                  *
                  * The outcome is picked first and handed over, so the
                  * draft argues the decision that was actually taken. The
                  * three buttons above are still the only things that
                  * decide anything.
                  */}
                <span className="flex items-center gap-2">
                  <select
                    value={draftFor}
                    onChange={(e) => setDraftFor(e.target.value as AppealOutcome)}
                    aria-label="Which answer Kobby should draft"
                    className="rounded-lg border-2 border-ink-line bg-ink-raised px-2 py-1 text-xs font-bold text-white/80"
                  >
                    <option value="upheld">Upheld</option>
                    <option value="declined">Declined</option>
                    <option value="worsened">Up a rung</option>
                  </select>
                  <AskKobby
                    kind="appeal"
                    id={one.id}
                    outcome={draftFor}
                    text={note}
                    onDraft={setNote}
                    disabled={!!busy}
                  />
                </span>
              </span>
            </label>
          ) : (
            <Card className="space-y-2 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
                What they were told
              </p>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                {one.decision_note ?? '-'}
              </p>
              <p className="text-xs text-muted">
                Answered {one.decided_at ? timeAgo(one.decided_at) : ''}
                {one.decided_rank ? ` by a ${one.decided_rank}` : ''}.
              </p>
            </Card>
          )}
        </div>
      </div>
    </Drawer>
  )
}
