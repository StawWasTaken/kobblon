import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { faRankingStar } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { personPlaces } from '@/lib/api'
import { boardLabel } from '@/lib/boards'
import { cn } from '@/lib/cn'

/** How long one place stands before the next one comes round. */
const HOLD = 5000
/** The fade, each way. Matches the class below, so the two cannot drift. */
const FADE = 300

/**
 * Where you stand, in the top bar, one board at a time.
 *
 * Staw: "we should break away the leaderboards (make it its own page)
 * that u can access it from next to the brix holder like
 * 'Leaderboards' with the leaderboard icon or leaderboard icon and
 * next to it ur rank in a leaderboard and it fades out every idk some
 * time then fades back in as another rank of another leaderboard".
 *
 * **Only boards you are actually on.** `person_places` returns a null
 * place for a board where somebody has nothing, and a bar reading "#—
 * Catalog sales" to a person who has sold nothing is a bar telling
 * them off. With no places at all it is the word and the mark, which
 * is still the way in.
 */
export function LeaderboardRank() {
  const { profile } = useAuth()
  const places = useAsync(async () => (profile ? personPlaces() : []), [profile?.id])
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState(true)

  const mine = (places.data ?? []).filter((one) => one.place !== null)

  /*
   * Out, swap, in. The swap happens while nothing is on screen, so the
   * words never change under somebody's eye - which is the whole
   * difference between this and a list that flickers.
   */
  useEffect(() => {
    if (mine.length < 2) return
    const turn = window.setInterval(() => {
      setShown(false)
      window.setTimeout(() => {
        setAt((n) => (n + 1) % mine.length)
        setShown(true)
      }, FADE)
    }, HOLD)
    return () => window.clearInterval(turn)
  }, [mine.length])

  if (!profile) return null

  const here = mine[at % Math.max(1, mine.length)]

  return (
    <Link
      to="/leaderboards"
      aria-label="Leaderboards"
      className="hidden items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold text-onbrand transition-colors hover:bg-onbrand/15 sm:flex"
    >
      <Glyph icon={faRankingStar} className="shrink-0 text-lede" />
      {here ? (
        <span
          className={cn(
            'flex items-baseline gap-1.5 transition-opacity duration-300',
            shown ? 'opacity-100' : 'opacity-0',
          )}
        >
          <span className="tabular-nums">#{here.place}</span>
          <span className="hidden text-xs font-semibold text-onbrand/70 lg:inline">
            {boardLabel[here.board]}
          </span>
        </span>
      ) : (
        <span className="hidden lg:inline">Leaderboards</span>
      )}
    </Link>
  )
}
