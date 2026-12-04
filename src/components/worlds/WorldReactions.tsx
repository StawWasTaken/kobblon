import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { Icon } from '@/components/brand/Icon'
import { FACE_COLOUR, FACE_YELLOW } from '@/components/social/Reactions'
import { useToast } from '@/components/ui/Toast'
import { Tooltip } from '@/components/ui/Tooltip'
import { FACES, react, type Face, type ReactionCount } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/**
 * How a World feels, as strips coming out of the rating bar.
 *
 * Staw drew it: the rating pill, and little tabs sticking up out of its
 * top edge with a face on each. "theres a strip coming out of the rating
 * bar and like u can click on it and theres multiple strings coming out
 * of the bar thing with the reactions ... its like the strips with the
 * reactions appear as theyre added (with an animation coming out of the
 * rating bar)".
 *
 * Which is the right size for this. A face is a footnote to the rating,
 * not a section of the page - it had a band of its own for one round and
 * Staw's note was that it "didnt have to be THAT big". A strip says the
 * same thing in the space a strip takes.
 *
 * **They sit behind the pill.** The bottom of each tab is tucked under
 * the bar's top edge and the bar is painted over it, so a strip reads as
 * having been pulled out from behind rather than stuck on top. That is
 * the whole of why they animate upward: they are coming out of the bar.
 *
 * **It does not touch the rating.** Likes and dislikes are the number; a
 * face says the thing a number cannot. Staw's rule from the start, and
 * the reason these are beside the number rather than in it.
 */
export function FaceStrips({
  worldId, counts, signedIn, inKlub, onChanged, className,
}: {
  worldId: string
  counts: ReactionCount[]
  signedIn: boolean
  /** Reacting to a World is a Klub thing. The server decides; this draws it. */
  inKlub: boolean
  onChanged?: () => void
  className?: string
}) {
  const say = useToast()
  const [shown, setShown] = useState<ReactionCount[]>(counts)
  const [picking, setPicking] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  /* The page's answer wins whenever it changes. Held in state only so a
     press can show before the server has agreed to it. */
  useEffect(() => setShown(counts), [counts])

  useEffect(() => {
    if (!picking) return
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setPicking(false)
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setPicking(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [picking])

  const may = signedIn && inKlub
  const mine = shown.filter((one) => one.mine).map((one) => one.face)
  const full = mine.length >= 3

  /*
   * Only the faces somebody actually pressed, biggest first. The strips
   * are a reading of the World, not a menu - the menu is behind the plus.
   * Five is as many as the panel's width holds without them stacking.
   */
  const strips = [...shown]
    .filter((one) => one.how_many > 0)
    .sort((a, b) => b.how_many - a.how_many)
    .slice(0, 5)

  const press = async (face: Face) => {
    if (!may) return
    setPicking(false)

    const taking = mine.includes(face)
    if (!taking && full) {
      say('Three faces is as much as anybody can say about one thing.', 'info')
      return
    }

    /* The guess. Each face stands on its own: pressing one adds it,
       pressing it again takes it off. Nothing is swapped out to make
       room - a face that vanished on its own is a bug nobody can explain
       to themselves. */
    setShown((had) => (
      had.some((one) => one.face === face)
        ? had.map((one) => (one.face === face
          ? { ...one, how_many: one.how_many + (taking ? -1 : 1), mine: !taking }
          : one))
        : [...had, { face, how_many: 1, mine: true }]
    ).filter((one) => one.how_many > 0))

    try {
      await react('world', worldId, face)
      onChanged?.()
    } catch (error) {
      /* The guess was wrong, so it goes back to what the page knows. */
      setShown(counts)
      say(error instanceof Error ? error.message : 'That did not go through.', 'error')
    }
  }

  /* Nothing to show and nothing you could do: no row at all, rather than
     an empty shelf above the rating saying so. */
  if (!strips.length && !may) return null

  return (
    <div ref={box} className={cn('relative flex items-end gap-1 pl-1', className)}>
      {strips.map((one, nth) => (
        <Tooltip
          key={one.face}
          label={`${one.face.replace('-', ' ')} · ${formatCount(one.how_many)}`}
          side="top"
        >
          <button
            type="button"
            disabled={!may}
            onClick={() => void press(one.face)}
            aria-pressed={one.mine}
            aria-label={`${one.face.replace('-', ' ')}, ${one.how_many}`}
            /*
             * `animation-delay` by hand so they deal themselves out
             * rather than all arriving at once - the difference between
             * strips that were pulled out and a row that appeared.
             */
            style={{ animationDelay: `${nth * 45}ms` }}
            className={cn(
              'flex animate-strip-out flex-col items-center gap-0.5 rounded-t-lg border-2 border-b-0 px-1.5 pb-2.5 pt-1 transition-[transform,background-color]',
              /* The bottom tucks under the bar, which is painted over it. */
              '-mb-2',
              may && 'hover:-translate-y-0.5 active:translate-y-0',
              !may && 'cursor-default',
              one.mine
                ? 'border-brand bg-brand/25'
                : 'border-on-art/20 bg-black/55',
            )}
          >
            <Icon name={`reaction-${one.face}`} tone={FACE_COLOUR[one.face]} className="h-5 w-5" />
            <span className="text-mini font-extrabold leading-none tabular-nums text-on-art/80">
              {formatCount(one.how_many)}
            </span>
          </button>
        </Tooltip>
      ))}

      {may && (
        <Tooltip
          label={full ? 'Three is the most. Press one again to take it off.' : 'Say how it feels'}
          side="top"
        >
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            aria-label="Say how it feels"
            aria-expanded={picking}
            style={{ animationDelay: `${strips.length * 45}ms` }}
            className={cn(
              'flex animate-strip-out items-center gap-0.5 rounded-t-lg border-2 border-b-0 border-on-art/20 bg-black/55 px-1.5 pb-2.5 pt-1.5 transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-black/70 active:translate-y-0',
              '-mb-2',
            )}
          >
            <Icon name="reaction-smile" tone={FACE_YELLOW} className="h-5 w-5" />
            <Glyph icon={faPlus} className="text-mini text-on-art/70" />
          </button>
        </Tooltip>
      )}

      {picking && (
        /*
         * The twelve, above the strips.
         *
         * A tray rather than more strips: the panel is a column about
         * three hundred pixels wide and twelve tabs across it is a row
         * that wraps into a wall. The strips are the reading; this is
         * the choosing.
         */
        <div
          role="menu"
          className="absolute bottom-full left-0 z-30 mb-2 w-max max-w-[17rem] animate-pop-in rounded-xl border-2 border-b-4 border-ink-line bg-ink-card p-1.5 shadow-pop"
        >
          <div className="flex flex-wrap gap-0.5">
            {FACES.map((face, nth) => (
              <button
                key={face}
                type="button"
                role="menuitem"
                onClick={() => void press(face)}
                aria-label={face.replace('-', ' ')}
                title={face.replace('-', ' ')}
                style={{ animationDelay: `${nth * 18}ms` }}
                className={cn(
                  'grid h-9 w-9 animate-pop-in place-items-center rounded-lg transition-transform duration-150 hover:scale-110 active:scale-95',
                  mine.includes(face) && 'bg-brand/25',
                  !mine.includes(face) && full && 'opacity-40',
                )}
              >
                <Icon name={`reaction-${face}`} tone={FACE_COLOUR[face]} className="h-7 w-7" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * The line under the bar for somebody who cannot press any of it.
 *
 * Kept apart from the strips because it is not a strip: it is the one
 * sentence that explains why there is nothing to press, and it belongs
 * under the rating rather than sticking out of it. A tooltip on a button
 * that refuses is a control that looks like it works and does not.
 */
export function FacesLocked({ signedIn, inKlub, any }: {
  signedIn: boolean
  inKlub: boolean
  /** Whether anybody has reacted. With none, there is nothing to explain. */
  any: boolean
}) {
  if (!signedIn) {
    return any ? (
      <Link to="/login" className="text-mini font-bold text-on-art/55 hover:text-on-art">
        Sign in to say how it feels
      </Link>
    ) : null
  }
  if (inKlub) return null
  return (
    <Link
      to="/klub"
      className="flex items-center gap-1 text-mini font-bold text-gem-bright/80 hover:text-gem-bright"
    >
      <Icon name="klub-badge" className="h-3 w-3" />
      Faces are a Klub thing
    </Link>
  )
}
