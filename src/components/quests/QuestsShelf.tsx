import { useState } from 'react'
import { Link } from 'react-router-dom'
import { faArrowRight, faClock } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import { Meter } from '@/components/ui/Meter'
import { Slab } from '@/components/ui/Slab'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { Skeleton } from '@/components/ui/States'
import { CurrencyMark } from '@/components/brand/Currency'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { claimDaily, claimQuest, dailyWaiting, questBoard } from '@/lib/api'
import { currency } from '@/lib/currency'
import type { Quest } from '@/types/db'

/** How long is left, the short way a row has room for. */
function timeLeft(when: string | null) {
  if (!when) return null
  const ms = new Date(when).getTime() - Date.now()
  if (ms <= 0) return null
  const hours = Math.floor(ms / 3600000)
  if (hours < 1) return `${Math.max(1, Math.floor(ms / 60000))}m`
  if (hours < 48) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

/**
 * The quests you have going, on the homepage.
 *
 * Staw: "move the quest tab to the homepage". It was a link in a list of
 * four, which is a page telling you a page exists. A quest is a thing with
 * a number on it that moves, and a number that moves belongs where
 * somebody looks every day.
 *
 * Three at most, the ones still open, and the row is the whole quest: what
 * it pays, what to do, how long is left, how far along you are. The page
 * behind it is still there for the rest.
 */
export function QuestsShelf({ className }: { className?: string }) {
  const { profile } = useAuth()
  const toast = useToast()
  const board = useAsync(async () => (profile ? questBoard() : []), [profile?.id])
  /* Today's, which is the one thing here that is gone tomorrow. */
  const daily = useAsync(async () => (profile ? dailyWaiting() : false), [profile?.id])
  const [busy, setBusy] = useState<string | null>(null)

  const going = (board.data ?? []).filter((one) => !one.claimed_at).slice(0, 3)
  const owed = daily.data === true

  /**
   * Taking what a finished quest owes, from the homepage.
   *
   * The shelf was a list that linked away, which is a page telling you
   * a page exists - the thing it was replacing. Brix sitting unclaimed
   * is the one row somebody wants to act on without going anywhere.
   *
   * The server decides, as it always has: `claim_quest` refuses one
   * that is not finished and one that is already claimed, so a button
   * drawn here is not a permission.
   */
  const take = async (what: string, doIt: () => Promise<number>) => {
    setBusy(what)
    try {
      const got = await doIt()
      toast(`${formatCount(got)} ${currency.plural}! Nice one.`, 'success')
      board.reload()
      daily.reload()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(null)
    }
  }

  if (!profile) return null
  if (!board.loading && !going.length && !owed) return null

  return (
    <Slab
      title="Quests"
      icon={faClock}
      ours="laurel-quest"
      className={className}
      aside={
        <Link
          to="/quests"
          className="flex items-center gap-1.5 text-tiny font-extrabold uppercase tracking-wide text-muted transition-colors hover:text-white"
        >
          All of them
          <Glyph icon={faArrowRight} className="text-mini" />
        </Link>
      }
      flush
    >
      {/*
        * Today's Brix leads while it is unclaimed. It is the only row
        * here that is gone by tomorrow, and the only one that is one
        * press from done.
        */}
      {owed && (
        <div className="flex items-center gap-3.5 border-b-2 border-ink-line/60 px-3.5 py-3.5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-gem/40 bg-gem/15 text-gem-bright">
            <CurrencyMark className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black">Today&rsquo;s {currency.plural}</span>
            <span className="mt-0.5 block text-note leading-snug text-muted">
              For turning up! Comes back tomorrow.
            </span>
          </span>
          <Button
            size="sm"
            variant="yes"
            loading={busy === 'daily'}
            onClick={() => void take('daily', claimDaily)}
          >
            Take it
          </Button>
        </div>
      )}

      {board.loading
        ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-3 h-16 rounded-xl" />)
        : going.map((one) => (
            <Row
              key={one.id}
              quest={one}
              busy={busy === one.id}
              onClaim={() => void take(one.id, () => claimQuest(one.id))}
            />
          ))}
    </Slab>
  )
}

function Row({ quest, busy, onClaim }: {
  quest: Quest
  busy: boolean
  onClaim: () => void
}) {
  const left = timeLeft(quest.ends_at)
  const done = Math.min(quest.done, quest.goal)
  const finished = quest.done >= quest.goal

  /*
   * A finished one is not a link any more.
   *
   * It has Brix on it, and the whole point of putting quests here was
   * that a number which moves belongs where somebody looks every day.
   * Sending them to another page to press the button would be the row
   * doing the thing it replaced.
   */
  const shell = cn(
    'flex items-start gap-3.5 border-b-2 border-ink-line/60 px-3.5 py-3.5 transition-colors last:border-b-0',
    !finished && 'hover:bg-ink-hover',
  )

  const inside = (
    <>
      {/*
        * The quest mark, not a coin.
        *
        * Staw: "i hate the design of the icon on the left ... for the
        * icon u can actually make it a quest icon". So it is the laurel
        * every other quest on this platform wears - the Brix rail, the
        * Quests page - and the reward moved down beside the bar, where
        * it is the end of the row rather than the start of it.
        */}
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-brand/35 bg-brand/15 text-brand-bright">
        <Icon name="laurel-quest" className="h-6 w-6" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span className="min-w-0 flex-1 text-sm font-black leading-snug">{quest.title}</span>

          {/*
            * How long is left, in red, on the end of the title line. Solid
            * rather than a tint: in the reference it is the one loud thing
            * on the row, and it is the only part of a quest that is about
            * to stop being true.
            */}
          {/* Kobblon blue, not red. Staw: "dont use red either use
              kobblon blue". Red on this platform is deleting, reporting,
              blocking and warning, and a quest running out is none of
              those. */}
          {!!left && (
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-brand px-1.5 py-0.5 text-mini font-black text-on-art">
              <Glyph icon={faClock} className="text-[0.6rem]" />
              {left}
            </span>
          )}
        </span>

        {/*
          * What to do, with the World named inside the sentence rather
          * than on a line of its own - "...in First Ground", the way the
          * reference writes it. The name is the only coloured thing in the
          * line, so it reads as the place to go.
          */}
        {(!!quest.lead || !!quest.world_name) && (
          <span className="mt-1 block text-note leading-snug text-muted">
            {quest.lead}
            {!!quest.world_name && (
              <>
                {quest.lead ? ' in ' : 'Go to '}
                <span className="font-bold text-link">{quest.world_name}</span>
              </>
            )}
          </span>
        )}

        {/* How far along, and what it pays, on one line. The reward is
            the end of the row now that the mark at the start is the
            quest's own. */}
        <span className="mt-2.5 flex items-center gap-2.5">
          <span className="min-w-0 flex-1">
            <Meter done={done} goal={quest.goal} tone="gem" label="Progress" />
          </span>
          <span className="flex shrink-0 items-center gap-1 text-mini font-black tabular-nums text-gem-bright">
            <CurrencyMark className="h-3 w-3" />
            {formatCount(quest.reward)}
          </span>
        </span>

        {finished && (
          <Button
            size="sm"
            variant="yes"
            block
            loading={busy}
            className="mt-2.5"
            onClick={onClaim}
          >
            Take your {currency.plural}
          </Button>
        )}
      </span>
    </>
  )

  if (finished) return <div className={shell}>{inside}</div>
  return <Link to="/quests" className={shell}>{inside}</Link>
}
