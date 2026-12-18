import { Link } from 'react-router-dom'
import { faArrowRight, faClock } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Meter } from '@/components/ui/Meter'
import { Slab } from '@/components/ui/Slab'
import { Skeleton } from '@/components/ui/States'
import { CurrencyMark } from '@/components/brand/Currency'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { questBoard } from '@/lib/api'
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
  const board = useAsync(async () => (profile ? questBoard() : []), [profile?.id])

  const going = (board.data ?? []).filter((one) => !one.claimed_at).slice(0, 3)
  if (!profile) return null
  if (!board.loading && !going.length) return null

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
      {board.loading
        ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-3 h-16 rounded-xl" />)
        : going.map((one) => <Row key={one.id} quest={one} />)}
    </Slab>
  )
}

function Row({ quest }: { quest: Quest }) {
  const left = timeLeft(quest.ends_at)
  const done = Math.min(quest.done, quest.goal)

  return (
    <Link
      to="/quests"
      className="flex items-start gap-3 border-b-2 border-ink-line/60 px-3 py-3 transition-colors last:border-b-0 hover:bg-ink-hover"
    >
      {/* What it pays, as its own mark. The one thing worth seeing before
          the words. */}
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-gem/40 bg-gem/15">
        <span className="flex items-center gap-0.5 text-mini font-black tabular-nums text-gem-bright">
          <CurrencyMark className="h-3 w-3" />
          {quest.reward}
        </span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-black">{quest.title}</span>
          {!!left && (
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-danger/15 px-1.5 py-0.5 text-mini font-black text-danger-bright">
              <Glyph icon={faClock} className="text-[0.6rem]" />
              {left}
            </span>
          )}
        </span>

        {!!quest.lead && (
          <span className="mt-0.5 block truncate text-note text-muted">{quest.lead}</span>
        )}

        {!!quest.world_name && !!quest.world_content_id && (
          <span className="mt-0.5 block truncate text-note text-link">
            {quest.world_name}
          </span>
        )}

        <span className="mt-2 block">
          <Meter done={done} goal={quest.goal} tone="gem" label="Progress" />
        </span>
      </span>
    </Link>
  )
}
