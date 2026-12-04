import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/brand/Icon'
import { FACE_COLOUR } from '@/components/social/Reactions'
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
  const used = [...shown]
    .filter((one) => one.how_many > 0)
    .sort((a, b) => b.how_many - a.how_many)
  /* Four beside the chooser, three without it: the panel is a column
     about three hundred pixels wide and a fifth strip wraps it. */
  const room = may ? 4 : 5
  const strips = used.slice(0, room)
  const rest = used.length - strips.length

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
      {/*
        * The chooser sits first, at the left edge, and it is one element
        * in two sizes rather than a button with a card above it.
        *
        * Staw: "i want them both to be the same thing and theres no
        * pointers, its just this strip to go upper with an anim and
        * extand". So there is no tray and no pointer - the strip itself
        * grows up and out into the twelve faces and shrinks back.
        *
        * It is positioned against the row with a spacer holding its
        * collapsed footprint in the flow, because a thing cannot
        * animate between being in the layout and being out of it. Both
        * sizes are known, so width and height can simply transition;
        * anchored to the bottom-left, that reads as the strip being
        * pulled further out of the bar.
        *
        * Left rather than right because it grows rightward: from the
        * end of a row of strips it would open off the side of a column
        * three hundred pixels wide.
        */}
      {may && (
        <span className="relative -mb-2 block h-[2.6rem] w-[2.4rem] shrink-0">
          <button
            type="button"
            onClick={() => setPicking((v) => !v)}
            aria-label={picking ? 'Close the faces' : 'Say how it feels'}
            aria-expanded={picking}
            className={cn(
              /*
               * No `z-index`. It had `z-10`, which lifted it over the
               * rating pill and put the strip's buried end in front of
               * the bar - Staw: "the strips must be BEHIND the bar not
               * infront". Positioned and earlier in the document is
               * exactly where it belongs: above the plain strips beside
               * it, under the pill that comes after it.
               */
              'absolute left-0 overflow-hidden rounded-t-lg border-2 border-b-0 border-on-art/20 bg-ink-raised text-left',
              'transition-[width,height,bottom,background-color] duration-300 ease-[cubic-bezier(0.2,0.9,0.2,1)]',
              /*
               * Open, it lifts above everything; shut, it is behind the
               * rating bar.
               *
               * Both are needed and they pull opposite ways. At rest a
               * strip has to be *under* the bar, which means no
               * `z-index` - and with no `z-index` the open panel was
               * painted under whatever happens to sit above the rating
               * bar on the page. Staw photographed it with the device
               * chips drawn straight through it.
               *
               * So it raises itself only while it is open, and at the
               * same moment stops tucking: `bottom-2` lifts its edge to
               * exactly the bar's top rather than half a rem under it,
               * so being in front covers nothing. Both transition, so it
               * rises out of the bar rather than jumping out of it.
               */
              picking
                ? 'bottom-2 z-50 h-[5.4rem] w-[14.9rem] cursor-default shadow-pop'
                : 'bottom-0 h-[2.6rem] w-[2.4rem] hover:bg-ink-hover',
            )}
          >
            {/* Collapsed: the smiley and the plus, both grey. Staw: "the
                "+" icon for the reaction it must be grey too not
                coloureful (like for the normal reactions on posts)" - an
                unpressed face is quiet, and this is the quietest thing
                in the row until somebody opens it. */}
            <span className={cn(
              /*
               * Centred in the part of the tab you can actually see.
               *
               * It was placed by hand - `bottom-2.5 left-1.5` - from when
               * this held a smiley and a separate plus and the pair had to
               * be nudged into the space. One drawing wants no nudging, and
               * with the nudge still on it the icon sat off to one side.
               * The box is the tab's height less the half-rem tucked under
               * the bar, and the icon is centred in that.
               */
              'absolute inset-x-0 top-0 flex h-[2.1rem] items-center justify-center transition-opacity duration-150',
              picking ? 'opacity-0' : 'opacity-100',
            )}>
              <Icon name="add-reaction" className="h-5 w-5 text-on-art/55" />
            </span>

            {/* Extended: the twelve, laid out inside the same shape. */}
            <span className={cn(
              /* The box is sized to exactly six columns of these, so the
                 grid has no slack to spread: with any, the cells sat
                 left in wider columns and the gaps came out uneven -
                 which only shows once one of them is highlighted. */
              'absolute inset-x-0 top-0 grid grid-cols-6 justify-items-center gap-0.5 p-1.5 transition-opacity',
              picking ? 'opacity-100 delay-100 duration-200' : 'pointer-events-none opacity-0 duration-100',
            )}>
              {FACES.map((face) => (
                <span
                  key={face}
                  role="button"
                  tabIndex={picking ? 0 : -1}
                  aria-label={face.replace('-', ' ')}
                  title={face.replace('-', ' ')}
                  onClick={(e) => { e.stopPropagation(); void press(face) }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault(); e.stopPropagation(); void press(face)
                    }
                  }}
                  className={cn(
                    'grid h-9 w-9 cursor-pointer place-items-center rounded-lg transition-transform duration-150 hover:scale-110 active:scale-95',
                    mine.includes(face) && 'bg-brand/25',
                    !mine.includes(face) && full && 'opacity-40',
                  )}
                >
                  <Icon name={`reaction-${face}`} tone={FACE_COLOUR[face]} className="h-7 w-7" />
                </span>
              ))}
            </span>
          </button>
        </span>
      )}

      {strips.map((one, nth) => (
        <Tooltip
          key={one.face}
          label={`${one.face.replace('-', ' ')} \u00b7 ${formatCount(one.how_many)}`}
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
                : 'border-on-art/20 bg-ink-raised',
            )}
          >
            {/*
              * The face lands after the tab has got there.
              *
              * Staw: "i want another animation for when the reactions
              * appear, i meant that the strip goes even upper THEN it
              * appears". So the strip is pulled out empty and what is on
              * it arrives once it has stopped - two things happening in
              * order rather than one thing sliding up with its contents
              * already painted on.
              */}
            <span
              className="flex animate-face-land flex-col items-center gap-0.5"
              style={{ animationDelay: `${nth * 45 + 260}ms` }}
            >
              <Icon name={`reaction-${one.face}`} tone={FACE_COLOUR[one.face]} className="h-5 w-5" />
              <span className="text-mini font-extrabold leading-none tabular-nums text-on-art/80">
                {formatCount(one.how_many)}
              </span>
            </span>
          </button>
        </Tooltip>
      ))}

      {/*
        * How many kinds of face did not fit.
        *
        * Staw: "we should maybe put a max of reactions added to a world
        * cuz then its not gonna fit, or find a way idk". A cap on the
        * World would mean whoever arrives thirteenth cannot say the
        * thing everybody else said - the World would be full. So the
        * row is capped instead of the World: the loudest few stand, and
        * the rest are counted here rather than lost.
        */}
      {rest > 0 && (
        <Tooltip label={`${rest} more kind${rest === 1 ? '' : 's'} of face on this World`} side="top">
          <span className="-mb-2 flex cursor-default items-center rounded-t-lg border-2 border-b-0 border-on-art/20 bg-ink-raised px-1.5 pb-2.5 pt-2 text-mini font-extrabold leading-none text-on-art/55">
            +{rest}
          </span>
        </Tooltip>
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
