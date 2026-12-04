import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/brand/Icon'
import { FACE_COLOUR } from '@/components/social/Reactions'
import { useToast } from '@/components/ui/Toast'
import { Tooltip } from '@/components/ui/Tooltip'
import { FACES, react, type Face, type ReactionCount } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/**
 * How a World feels, said in faces.
 *
 * The old one was the forum's control dropped under the hero: a smiley
 * and a plus, a tray that opened over the page, and for almost everybody
 * a tooltip saying they were not allowed. Staw: "i want this to be a new
 * system and it to be put somewhere else around the world page".
 *
 * So it is a section of the page rather than a button on it, and the
 * faces are not behind anything. A band is the width of the page and
 * there are twelve faces: hiding them inside a popup was solving a
 * problem the band does not have. You read the counts and you press the
 * one you mean, in one place, with nothing to open first.
 *
 * **It does not touch the rating.** Likes and dislikes are the number;
 * a face says the thing a number cannot. Staw's rule from the start.
 *
 * **Three each, and the server is what enforces it.** This counts them so
 * the page can grey the rest rather than letting somebody press a fourth
 * and be told off for it - but a press that the server refuses still puts
 * the page back the way the server says.
 */
export function WorldReactions({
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

  /* The page's answer wins whenever it changes. Held in state only so a
     press can show before the server has agreed to it. */
  useEffect(() => setShown(counts), [counts])

  const may = signedIn && inKlub
  const by = (face: Face) => shown.find((one) => one.face === face)
  const mine = shown.filter((one) => one.mine).map((one) => one.face)
  const full = mine.length >= 3
  const total = shown.reduce((sum, one) => sum + one.how_many, 0)

  /*
   * Read-only, the row is only the faces somebody actually pressed. A
   * row of twelve zeroes is twelve things to read with no information in
   * any of them. Able to press, it is all twelve, because then the row is
   * also the thing you choose from.
   */
  const row: Face[] = may
    ? [...FACES]
    : FACES.filter((face) => (by(face)?.how_many ?? 0) > 0)

  const press = async (face: Face) => {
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

  return (
    <div className={cn('kob-face rounded-2xl border-2 border-b-4 border-ink-line bg-ink-card p-4 sm:p-5', className)}>
      {row.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {row.map((face) => {
            const one = by(face)
            const many = one?.how_many ?? 0
            const ours = !!one?.mine
            /* Greyed rather than hidden once three are down: the face is
               still a thing that exists and still shows its count. */
            const spare = may && !ours && full

            const tile = (
              <button
                key={face}
                type="button"
                disabled={!may}
                onClick={() => void press(face)}
                aria-pressed={ours}
                aria-label={`${face.replace('-', ' ')}${many ? `, ${many}` : ''}`}
                className={cn(
                  'flex min-w-[3.25rem] flex-col items-center gap-0.5 rounded-xl border-2 px-2 py-2 transition-transform duration-150',
                  may && 'hover:scale-105 active:scale-95',
                  !may && 'cursor-default',
                  ours
                    ? 'border-brand bg-brand/15'
                    : 'border-ink-line bg-ink-raised',
                  spare && 'opacity-40',
                )}
              >
                {/*
                  * In colour always, here.
                  *
                  * On a post a grey face until you press it keeps the row
                  * quiet, because the row is at the foot of somebody's
                  * writing. This band is about the faces: twelve grey ones
                  * is a row nobody can choose from.
                  */}
                <Icon name={`reaction-${face}`} tone={FACE_COLOUR[face]} className="h-8 w-8" />
                <span className={cn(
                  'text-xs font-extrabold tabular-nums',
                  many ? (ours ? 'text-white' : 'text-white/60') : 'text-white/25',
                )}>
                  {many ? formatCount(many) : '–'}
                </span>
              </button>
            )

            return may ? (
              <Tooltip key={face} label={face.replace('-', ' ')} side="top">{tile}</Tooltip>
            ) : tile
          })}
        </div>
      ) : (
        <p className="text-sm text-muted">
          Nobody has said how this one feels yet.
        </p>
      )}

      {/*
        * What it costs to join in, said once, under the faces.
        *
        * It used to be a tooltip on a button that refused - which is a
        * control that looks like it works and does not. This is a line
        * that says what is true and where to go about it.
        */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink-line pt-3 text-xs">
        <p className="text-muted">
          {total > 0
            ? `${formatCount(total)} ${total === 1 ? 'face' : 'faces'} so far`
            : 'No faces yet'}
          {may && (full
            ? ' · three is the most, press one again to take it off'
            : ' · press up to three')}
        </p>

        {!signedIn && (
          <Link to="/login" className="font-bold text-link hover:underline">
            Sign in to react
          </Link>
        )}

        {signedIn && !inKlub && (
          <Link
            to="/klub"
            className="flex items-center gap-1.5 font-bold text-gem-bright hover:underline"
          >
            <Icon name="klub-badge" className="h-4 w-4" />
            Reacting is a Klub thing
          </Link>
        )}
      </div>
    </div>
  )
}
