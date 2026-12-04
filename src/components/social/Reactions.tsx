import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/brand/Icon'
import { Tooltip } from '@/components/ui/Tooltip'
import { Pointer } from '@/components/ui/Pointer'
import { useToast } from '@/components/ui/Toast'
import { FACES, react, type Face, type ReactionCount } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/**
 * The eleven faces, on a post or on a World.
 *
 * Staw: "Reactions are for announcements & posts, instead of simple
 * likes/dislikes while worlds keep the dislikes & likes only, but klub
 * users can also click a third button to add reactions to worlds".
 *
 * So the same control in both places, and the difference is what is
 * around it: on a post it is the whole of what you can say, and on a
 * World it sits beside a rating it does not touch.
 *
 * **Three each.** It was one, and the one-per-person rule lived in the
 * table's primary key; migration 0242 widened that key and the server
 * refuses a fourth. Nothing is swapped out to make room: a press that
 * cannot be kept says so, because a face that vanished on its own is a bug
 * nobody can explain to themselves.
 *
 * What is drawn is only the faces somebody actually pressed, plus the
 * button that opens the rest. A row of ten zeroes is ten things to read
 * with no information in any of them - and it is also a row that tells
 * everybody which faces exist before anybody has used one.
 *
 * **The faces are drawn as drawn, in colour when they are yours.** Staw
 * picked the colours: #FFCC4D for all of them, which is the yellow an
 * emoji face is, except the skull in bone grey and the angry one in red.
 * The bone is a token rather than a number, because #E6E7E8 is a skull on
 * a dark card and an empty space on a white one - Staw, of the light
 * theme: "for the reactions on light stuff its- uh weird". The yellow and
 * the red hold in both and are left exactly as he set them.
 * Not yours, they take the colour of the text around them like every other
 * icon on the site - so an unpressed face is quiet and a pressed one is
 * the only coloured thing in the row, which is the whole job.
 *
 * It counts optimistically and then asks. A reaction that takes a round
 * trip to light up is a reaction nobody presses twice, and the server's
 * answer replaces the guess rather than being merged with it: if the two
 * disagree the server is right, which is the only rule that keeps a count
 * from drifting over an evening.
 */
/**
 * What colour a face is when it is yours. Staw's numbers.
 *
 * One yellow for the lot, because they are one set and a set that is nine
 * colours is nine things rather than a set - except the two that would be
 * saying the wrong thing in it: a yellow skull is a smiley with no face
 * and a yellow angry face is not angry.
 */
export const FACE_YELLOW = '#FFCC4D'

/*
 * Exported because the At Kobblon pages float a few of these around a
 * band, and a second copy of the face yellow is how two corners of one
 * product end up with two yellows.
 */
export const FACE_COLOUR: Record<Face, string> = {
  smile: FACE_YELLOW,
  /* Not a face, so not the face yellow: the orange a flame is. */
  fire: '#F6861F',
  laugh: FACE_YELLOW,
  'happy-grin': FACE_YELLOW,
  'winky-grin': FACE_YELLOW,
  'heart-eyes': FACE_YELLOW,
  sunglasses: FACE_YELLOW,
  shocked: FACE_YELLOW,
  sad: FACE_YELLOW,
  angry: '#DF1F2D',
  /* The red of the hearts in the heart-eyes face, which is where it came
     from: one red on the site, not two that nearly match. */
  heart: '#DF1F2D',
  skull: 'rgb(var(--face-bone))',
}

export function Reactions({
  what, which, counts, canReact = true, whyNot, onChanged, className,
}: {
  what: 'post' | 'world' | 'clip'
  which: string
  /** What the page already knows, so a wall does not ask once per post. */
  counts: ReactionCount[]
  /**
   * Whether this person may react at all. A World is a Klub thing, and
   * `whyNot` is what the button says instead of pretending to work.
   */
  canReact?: boolean
  whyNot?: string
  onChanged?: () => void
  className?: string
}) {
  const say = useToast()
  const [shown, setShown] = useState<ReactionCount[]>(counts)
  const [picking, setPicking] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  /*
   * Where the arrow points, in pixels from the left of the row.
   *
   * It used to be drawn against the button and the tray against the row,
   * with two different gaps underneath them - so the arrow sat six pixels
   * below a card that sat twelve, off to one side of it, looking like a
   * diamond that had come loose. Measuring the button is what the house
   * rule for this already says: "an arrow pointing between two buttons
   * points at neither".
   */
  const plus = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState(0)

  /*
   * The page's answer wins whenever it changes. Held in state only so a
   * press can show before the server has agreed to it.
   */
  useEffect(() => setShown(counts), [counts])

  /* Measured when it opens, because the row's width - and the button's
     place along it - changes with every face somebody presses. */
  useEffect(() => {
    if (!picking || !plus.current || !box.current) return
    const mark = plus.current.getBoundingClientRect()
    const row = box.current.getBoundingClientRect()
    setAt(mark.left - row.left + mark.width / 2)
  }, [picking, shown])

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

  /*
   * Up to three, which is Staw's number and the server's rule. The page
   * counts them so the tray can say when it is full rather than letting
   * somebody press a fourth and be told off for it.
   */
  const mine = shown.filter((one) => one.mine).map((one) => one.face)
  const full = mine.length >= 3

  const press = async (face: Face) => {
    if (!canReact) {
      if (whyNot) say(whyNot, 'info')
      return
    }
    setPicking(false)

    /*
     * The guess. Each face stands on its own now: pressing one adds it,
     * pressing it again takes it off, and three is as many as the server
     * will keep. Nothing is taken off to make room - a fourth press is
     * refused rather than quietly replacing the oldest, because a face
     * disappearing on its own is a bug nobody can explain to themselves.
     */
    const taking = mine.includes(face)
    if (!taking && full) {
      say('Three faces is as much as anybody can say about one thing.', 'info')
      return
    }

    setShown((had) => {
      const next = had.some((one) => one.face === face)
        ? had.map((one) => (one.face === face
          ? { ...one, how_many: one.how_many + (taking ? -1 : 1), mine: !taking }
          : one))
        : [...had, { face, how_many: 1, mine: true }]
      return next.filter((one) => one.how_many > 0)
    })

    try {
      await react(what, which, face)
      onChanged?.()
    } catch (error) {
      // The guess was wrong, so it goes back to what the page knows.
      setShown(counts)
      say(error instanceof Error ? error.message : 'That did not go through.', 'error')
    }
  }

  /*
   * Bigger and closer together, which is Staw: "for reactions they should
   * be bigger and less spaced on kobblon ... the reactions when they are
   * added should also be bigger". A face is a picture, and a picture that
   * is the size of a line of text is a picture nobody looks at; the gap
   * between them was doing the work the border already does.
   */
  return (
    <div ref={box} className={cn('relative flex flex-wrap items-center gap-1', className)}>
      {shown.map((one) => (
        <button
          key={one.face}
          type="button"
          onClick={() => void press(one.face)}
          aria-pressed={one.mine}
          className={cn(
            'inline-flex items-center gap-1 rounded-full border-2 py-0.5 pl-1 pr-2 text-xs font-bold transition-transform duration-150 hover:scale-105 active:scale-95',
            one.mine
              ? 'border-brand bg-brand/15 text-white'
              : 'border-ink-line bg-ink-raised text-white/70 hover:text-white',
          )}
        >
          <Icon
            name={`reaction-${one.face}`}
            tone={one.mine ? FACE_COLOUR[one.face] : undefined}
            className="h-5 w-5"
          />
          {formatCount(one.how_many)}
        </button>
      ))}

      {/*
        * The button, in a box of its own.
        *
        * The tray opens against the row, because it is nearly as wide as
        * the card and anything anchored to the button falls off the right
        * edge of it. The pointer cannot be anchored to the row as well:
        * it sat at `left-7` and pointed at whatever happened to be there,
        * which with three reactions already pressed was a reaction. Staw:
        * "the arrow must point at where the reaction button is".
        *
        * So the pointer lives here instead, over the button, at exactly
        * the height the tray's bottom edge is - and it points at the
        * button wherever along the row the button has ended up.
        */}
      <span className="relative inline-flex">
      <Tooltip
        label={canReact
          ? (full ? 'Three is the most. Press one again to take it off.' : 'React')
          : (whyNot ?? 'You cannot react to this')}
        side="top"
      >
        <button
          ref={plus}
          type="button"
          onClick={() => (canReact ? setPicking((v) => !v) : whyNot && say(whyNot, 'info'))}
          aria-label="React"
          aria-expanded={picking}
          className={cn(
            'inline-flex items-center rounded-full border-2 border-ink-line bg-ink-raised px-1.5 py-0.5 transition-transform duration-150 hover:scale-105 active:scale-95',
            canReact ? 'text-white/60 hover:text-white' : 'text-white/40 opacity-60',
          )}
        >
          {/*
            * Staw's own "add a reaction": a face with the plus already on
            * it. It replaced a smiley and a separate plus glyph - two
            * marks saying one thing, and one of them Font Awesome's.
            * There is now one drawing for this everywhere reactions are
            * added: here, on a World, and on a thought.
            *
            * It takes the colour of the text around it rather than the
            * face yellow, which is the rule for an unpressed face
            * everywhere and what Staw asked for on the World strip: "it
            * must be grey too not coloureful".
            */}
          <Icon name="add-reaction" className="h-5 w-5" />
        </button>
      </Tooltip>

      </span>

      {picking && (
        /*
         * Above the button, because these sit at the bottom of a card and a
         * tray that opens downwards opens off the end of it.
         *
         * Shaped like a tooltip, pointer and all - Staw: "for the selector,
         * the selector must have the same design as an hover tooltip -
         * basically i want the arrow pointer for it too". It is the same
         * thing a tooltip is: something that belongs to the button under it
         * rather than a panel of its own, and without the pointer it floats
         * over the card looking like it belongs to the card.
         *
         * The arrow belongs to this card and is drawn inside it, so its
         * background covers the card's own bottom edge and the two make
         * one outline. It was a separate span pinned to the button, with
         * a different gap under it, which is how it came adrift.
         */
        <div
          role="menu"
          className="absolute bottom-full left-0 z-30 mb-3 animate-pop-in kob-cut-lg border-2 border-b-4 border-ink-line bg-ink-card p-1.5 shadow-pop"
        >
          {/* `border-b-4` on this card, so the arrow straddles four pixels
              of edge rather than two and is nudged down to match. */}
          <Pointer side="bottom" style={{ left: at - 6, bottom: -10 }} />
          <div className="flex gap-0.5">
            {FACES.map((face, nth) => (
              <button
                key={face}
                style={{ animationDelay: `${nth * 20}ms` }}
                type="button"
                role="menuitem"
                onClick={() => void press(face)}
                aria-label={face.replace('-', ' ')}
                title={face.replace('-', ' ')}
                className={cn(
                  'grid h-12 w-12 animate-pop-in place-items-center rounded-xl transition-transform duration-150 hover:scale-110 active:scale-95',
                  mine.includes(face) && 'bg-brand/20',
                  !mine.includes(face) && full && 'opacity-40',
                )}
              >
                {/* In the tray every face is in colour: this is the place
                    somebody is choosing between them, and eleven identical
                    grey faces is a row nobody can choose from. */}
                <Icon name={`reaction-${face}`} tone={FACE_COLOUR[face]} className="h-10 w-10" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
