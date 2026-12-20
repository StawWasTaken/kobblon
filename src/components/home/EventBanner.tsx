import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/brand/Icon'
import { Glyph } from '@/components/brand/Glyph'
import {
  faArrowRight, faBullhorn, faChevronLeft, faChevronRight, faClock,
} from '@fortawesome/free-solid-svg-icons'
import { useAnnouncements } from '@/components/forum/TopicCard'
import {
  EVENT_BUTTONS, customButton, themeOf,
  type EventButton, type PlatformEvent,
} from '@/lib/event'
import { eventsShowing } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { asset } from '@/lib/asset'
import { cn } from '@/lib/cn'

/*
 * Everything in this file is drawn on a picture, so every white in it is
 * `on-art` rather than `white`. `white` is the theme's foreground and goes
 * near-black in daylight while the art behind it does not change at all, so
 * the whole band - name, blurb, pill, prizes, note - went unreadable the
 * moment somebody turned the lights on. The pill is the same story the
 * other way round: a fixed white chip with ink-coloured words on it.
 */

/**
 * The thing Kobblon is running, across the top of Home.
 *
 * Staw asked for "an header on the homepage (like roblox did ...) that
 * leads either to the kobblon event either to the forum category for it",
 * and then handed over the reference for the shape he means: a wide band
 * that is all picture, a small pill in the top corner, a large name and
 * one line under it, a single solid button at the foot, the thing's own
 * mark in the opposite corner, and a quiet line of small print diagonally
 * across from the pill. Five places, each with one job, and the art
 * running out past the edge so the band reads as a window rather than a
 * card with a photograph in it.
 *
 * That is what this is, unchanged. What changed is where the words come
 * from: Staw: "keep the design avatar contest header in the homepage but
 * make it so superadmins can make their own in the staff command and make
 * it if it appears or not". So the design is the same design and the
 * contents are a row that `platform_event_showing()` hands over - at most
 * one, switched on, and not past its end date.
 *
 * It draws nothing at all while that read is in the air, and nothing if it
 * comes back empty or fails. A band is the first thing on the page and the
 * widest, so a skeleton for it is a grey slab that pushes the whole
 * homepage down and then moves it back up again; and a band that renders
 * with no event in it is furniture.
 *
 * The colour and the marks come from the row's theme rather than from
 * here, because somebody writing a Christmas contest in the staff console
 * cannot come back and edit this file. The three themes are the three sets
 * of marks the build ships - a named theme and not a path somebody types,
 * which would be a field that can name a picture that is not there.
 *
 * It is the whole band and also a button. The band being clickable is
 * what makes it read as one object; the button is what says so to
 * somebody tabbing, and to anybody who has learned that a picture is
 * usually not a link. Nested links are illegal in HTML, so the button is
 * a span inside the one anchor rather than a second one.
 */
/* The left edge of an uploaded picture, dissolved rather than cut. */
const FADE_IN = 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.12) 30%, rgba(0,0,0,0.55) 62%, #000 92%)'

export function EventBanner({ className }: { className?: string }) {
  const { data: events } = useAsync(() => eventsShowing(), [])
  const all = events ?? []
  /*
   * Nothing on? Then the news.
   *
   * Staw: "if theres no header then replace it by a card with the latest
   * announcements from the forum". The top of the page is the one place
   * everybody looks, and leaving it empty between events wastes it.
   * Announcements are a board on the forum rather than a second product,
   * so this reads the same list the forum does.
   */
  if (!all.length) return <NewsBand className={className} />
  if (all.length === 1) return <EventBand event={all[0]} className={className} />
  return <EventBands events={all} className={className} />
}

/**
 * More than one thing on, one band.
 *
 * Staw: "make that we can set multiple and that when theres multiple
 * then the header event banner slides left to let appear the other
 * one that slides left too. (the slide stays inside of the banner
 * card)". So it is one card with a track inside it: every band side
 * by side, the track slid left a whole width at a time, and the card
 * clipping the rest. Nothing moves outside the card.
 *
 * It turns itself every seven seconds, because a second event nobody
 * ever sees is the thing this was built to fix, and it stops turning
 * while somebody is pointing at it or has just pressed a dot.
 */
export function EventBands({ events, className }: { events: PlatformEvent[]; className?: string }) {
  const [at, setAt] = useState(0)
  const [held, setHeld] = useState(false)
  const [beat, setBeat] = useState(0)

  /* Thirty seconds on each one. A press restarts the count rather than
     being overruled by a tick that was already most of the way there,
     which `beat` in the dependencies is doing. */
  useEffect(() => {
    if (held) return
    const turn = window.setInterval(
      () => setAt((n) => (n + 1) % events.length),
      30000,
    )
    return () => window.clearInterval(turn)
  }, [events.length, held, beat])

  const go = (n: number) => { setBeat((b) => b + 1); setAt(n) }

  return (
    <section
      className={cn(
        /* The edge is drawn here, once, and the bands inside have theirs
           taken off. It was on the bands before, and `border-0` loses to
           the shell's own `border-2` on width, so what showed was a
           square-cornered stroke around a rounded card. */
        'relative overflow-hidden rounded-2xl border-2 transition-colors',
        'shadow-[0_14px_34px_-18px_rgba(0,0,0,0.9)]',
        themeOf(events[at]?.theme ?? events[0].theme).edge,
        className,
      )}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
    >
      <div
        className="flex w-full items-stretch transition-transform duration-700 ease-[cubic-bezier(0.22,0.85,0.25,1)] motion-reduce:transition-none"
        style={{ transform: `translateX(-${at * 100}%)` }}
      >
        {events.map((one) => (
          /* A flex item, so every band is as tall as the tallest one and
             the card stops changing height as it turns. A two-line name
             next to a one-line name was making it jump. */
          <div key={one.id} className="flex w-full shrink-0">
            <EventBand
              event={one}
              /* `flex flex-col` with the words' own block growing: the
                 shorter band fills the tallest one's height instead of
                 leaving a strip of art under it. */
              className={cn(
                '!rounded-none !border-0 !shadow-none h-full w-full',
                'flex flex-col [&>div:first-of-type]:grow',
              )}
            />
          </div>
        ))}
      </div>

      {/* Which one, and a way to pick. Inside the card, bottom right,
          out of the way of the band's own button on the left. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/55 p-1 pl-1.5 pr-1.5 backdrop-blur-md">
          {/* The same pill Flicks wears: a chevron, the dots, a chevron.
              Neither one ever goes dim, because the band wraps round. */}
          <Turn
            icon={faChevronLeft}
            label="The one before"
            onPress={() => go((at - 1 + events.length) % events.length)}
          />
          {events.map((one, n) => (
            <button
              key={one.id}
              type="button"
              onClick={() => go(n)}
              aria-label={`Event ${n + 1} of ${events.length}`}
              aria-current={n === at}
              className={cn(
                'h-1.5 rounded-full transition-all duration-300',
                n === at ? 'w-5 bg-on-art' : 'w-1.5 bg-on-art/40 hover:bg-on-art/70',
              )}
            />
          ))}
          <Turn
            icon={faChevronRight}
            label="The next one"
            onPress={() => go((at + 1) % events.length)}
          />
        </div>
      </div>
    </section>
  )
}

/** One way round the band, in the pill with the dots. */
function Turn({ icon, label, onPress }: {
  icon: typeof faChevronLeft
  label: string
  onPress: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-tiny text-on-art transition-colors hover:bg-on-art/20"
    >
      <Glyph icon={icon} />
    </button>
  )
}

/** The three newest announcements, where the event band would be. */
function NewsBand({ className }: { className?: string }) {
  const news = useAnnouncements(3)
  if (!news.length) return null

  return (
    <section className={cn('overflow-hidden kob-cut-lg border-2 border-ink-line bg-ink-card', className)}>
      <p className="flex items-center gap-2 border-b-2 border-ink-line px-3.5 py-2 font-display text-tiny font-extrabold uppercase tracking-wider text-muted">
        <Glyph icon={faBullhorn} className="text-white/40" />
        Latest from Kobblon
      </p>
      {news.map((topic) => (
        <Link
          key={topic.id}
          to={`/forum/t/${topic.id}`}
          className="flex items-center gap-3 border-b-2 border-ink-line/70 px-3.5 py-2.5 transition-colors last:border-b-0 hover:bg-ink-hover"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{topic.title}</span>
            <span className="block truncate text-xs text-muted">
              {new Date(topic.created_at).toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric',
              })}
            </span>
          </span>
          <Glyph icon={faArrowRight} className="shrink-0 text-tiny text-muted" />
        </Link>
      ))}
    </section>
  )
}

/**
 * The band itself, given an event rather than reading for one.
 *
 * Split out because the staff panel draws it too, over a form, while the
 * words are still being typed - which is the only honest way to let
 * somebody write one of these: a textarea and a colour name tell you
 * nothing about whether the heading fits on two lines.
 */
/**
 * How long an event has left, in the fewest words that are true.
 *
 * `until` is the day *after* the last day, which is why the last day
 * comes out as one and not nought. Null where nobody set an end, and
 * nothing is drawn then: a band with no end is not a band that is about
 * to stop.
 */
function timeLeft(until: string | null) {
  if (!until) return null
  const end = new Date(`${until}T00:00:00`)
  const days = Math.ceil((end.getTime() - Date.now()) / 86400000)
  if (days <= 0) return null
  if (days === 1) return 'Last day!'
  if (days <= 14) return `${days} days left`
  return null
}

export function EventBand({ event, className, flat }: {
  event: Pick<PlatformEvent, 'tag' | 'name' | 'blurb' | 'action' | 'theme' | 'prizes'>
    & { link?: string }
    & Partial<Pick<PlatformEvent,
        'art_url' | 'back_url' | 'back_colour' | 'note' | 'until'
        | 'action_look' | 'action_colour'>>
  className?: string
  /** Draws it without the link, for the preview in the staff console. */
  flat?: boolean
}) {
  const look = themeOf(event.theme)
  const left = timeLeft(event.until ?? null)
  /* Its own picture where one has been uploaded, and the theme's where one
   * has not. Staw: "for the art i want it to be an image i can upload. same
   * thing for the background (keep normal+customize it or upload one)". */
  const own = !!event.art_url
  /* Blue where nothing was chosen, and blue where something unknown was:
     a band whose button does not draw is a band with no way in. */
  const chosen = event.action_look
  const button: EventButton =
    chosen && (chosen === 'custom' || chosen in EVENT_BUTTONS) ? chosen : 'blue'
  const art = event.art_url || asset(look.mark)
  /* A theme's mark is a cut-out and is known to be one; an uploaded
     picture has to be looked at. Nothing is drawn until the answer is in,
     which is a few milliseconds and never a flash of the wrong shape. */
  const shape = useArtShape(own ? art : null, 'cutout')
  const back = event.back_url || null

  const inside = (
    <>
      {/*
        * Everything that has to stop at the band's edge, in one clipped
        * layer: the background picture, the theme's light and the darkening
        * the words sit on. The band itself is not clipped any more, because
        * the art has to be able to leave it at the top - see below.
        */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
      >
        {/*
          * A background of its own, under everything else. Covering rather
          * than tiled or contained, because the band is one shape at every
          * width and a picture that letterboxes inside it leaves two bars of
          * flat colour that nothing else on the homepage has.
          */}
        {!!back && (
          <img
            src={back}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none object-cover"
          />
        )}

        {/* The theme's light is drawn over the theme's colour and not over
            somebody's photograph: a radial orange wash on top of a picture
            that was chosen is the theme overruling the choice. */}
        {!back && <span className={cn('absolute inset-0', look.glow)} />}

        {shape === 'picture' && <OwnPicture src={art} />}

        {/* The flat darkening from the left, so the words sit on something
            rather than on the brightest part of the picture. */}
        <span className={cn(
          'absolute inset-0 bg-gradient-to-r from-black/90 via-black/40',
          /* Lighter at the far end over somebody's own picture: the
             darkening is there to hold the words up, and past them it is
             only dimming the thing they uploaded. */
          shape === 'picture' ? 'to-black/10' : 'to-black/35',
        )} />
      </span>

      {/*
        * The art standing on the band, which is the shape the reference
        * Staw handed over has: a subject with nothing round it, big, rising
        * out of the top of the band and cut off level with the floor.
        *
        * Staw: "i meant for the image to not be cut at the top by the
        * header but to still be cut at the bottom". So this layer's bottom
        * edge is the band's bottom edge and it clips there, while its top
        * sits well above the band and clips nothing. The two numbers go
        * together: the layer starts `6rem` above the band, so `top-[4.5rem]`
        * inside it is `1.5rem` above the band's own top.
        *
        * A theme's mark is always drawn this way. An uploaded art is drawn
        * this way too when it is a cut-out - which is what the reference is,
        * and what Staw's own Christmas art is - and in the clipped layer
        * above when it is a rectangle of pixels. `useArtShape` is what tells
        * them apart and says why.
        *
        * `select-none` and no alt text: it is the picture the band is made
        * of, and a screen reader reading "Kobblon" twice between the tag and
        * the heading is noise.
        */}
      {shape === 'cutout' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 top-[-6rem] overflow-hidden"
        >
          <img
            src={art}
            alt=""
            draggable={false}
            className={cn(
              /* It stands in the right-hand corner and stops there.
                 Staw: "fix how the art looks like" - it was `right-22%`
                 with no width of its own, so a wide cut-out reached
                 across the middle and sat under the heading and the
                 blurb. A width it cannot pass is what keeps it off the
                 words, whatever shape somebody uploads. */
              'absolute right-[10%] top-[4.75rem] hidden h-[13.5rem] w-auto select-none',
              'max-w-[32%] object-contain object-bottom',
              'opacity-90',
              /* The theme's halo belongs to the theme's mark. Somebody's own
                 art is lit however they drew it. */
              !own && look.halo,
              'transition-transform duration-500 group-hover:scale-[1.03] sm:block',
            )}
          />
        </span>
      )}

      {/*
        * The event's own mark, where the reference puts the thing's name -
        * and only where the band is still the theme's.
        *
        * It was drawn whenever the theme had one, including over art and a
        * background somebody had uploaded. That is the same fault the glow
        * and the halo were already fixed for: a theme's wordmark stamped on
        * top of a picture that was chosen is the theme overruling the
        * choice, and it is worse than the glow, because a wordmark is a
        * name. An uploaded picture says what the event is called; the
        * theme's then says it is called something else, in the corner, over
        * the top of it.
        *
        * So: the theme's mark belongs to the theme's band. Upload either
        * half - the art or the background - and the band is yours, and
        * whatever the picture says is the name on it.
        */}
      {!own && !back && !!look.wordmark && (
        <img
          src={asset(look.wordmark)}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute right-5 top-5 h-7 w-auto select-none opacity-90 sm:right-7 sm:top-6 sm:h-9"
        />
      )}

      {/* A notch smaller than it was. Staw: "the header, it stays the
          same or at least a lil smaller". Same shape, same art, less of
          the page spent before the first shelf. */}
      <div className="relative flex min-h-[10.5rem] flex-col justify-center px-5 py-4 sm:min-h-[12.5rem] sm:px-8 sm:py-5">
        {/*
          * The pill. White on the picture rather than a tinted chip,
          * because it has to hold against whatever the art is doing
          * behind it - which is the one thing the reference's own pill is
          * doing that a coloured one would not survive.
          */}
        <span className="flex w-fit items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-on-art px-2.5 py-1 text-mini font-extrabold uppercase tracking-[0.12em] text-art-ink">
            {event.tag}
          </span>

          {/*
            * How long is left, from the event's own `until`.
            *
            * Staw: "i want you to upgrade how the header looks like, its
            * too basic". A band with a picture, a name and a button says
            * what is on. It does not say that it is about to stop, which
            * is the one thing that makes somebody press today rather than
            * mean to. Nothing is invented: `until` is the day after the
            * last day and `event_showing()` already takes the band down
            * on it, so this is the same fact said out loud.
            */}
          {!!left && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-mini font-extrabold uppercase tracking-[0.12em] text-on-art backdrop-blur-sm">
              <Glyph icon={faClock} className="text-[0.6rem]" />
              {left}
            </span>
          )}
        </span>

        <h2 className="mt-3.5 max-w-[22ch] font-display text-2xl font-extrabold leading-[1.05] tracking-tight text-on-art drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] sm:text-[2.25rem]">
          {event.name}
        </h2>
        {!!event.blurb && (
          <p className="mt-2 max-w-[46ch] text-sm font-semibold leading-snug text-on-art/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
            {event.blurb}
          </p>
        )}

        {/*
          * Blue, not the theme's colour. The whole band is already wearing
          * that; blue is Kobblon and is what every other thing to press on
          * this site is, which is the half of the reference worth keeping -
          * its one button is not in the picture's colour either.
          *
          * Built like every other button on the site rather than like a
          * rectangle: the 3px of `brand-ink` under it that goes away on
          * the press while the face drops the same 3px, which is the
          * thing that makes ours look like something to push. It cannot
          * be `<Button>` - that renders a button or a link and this is
          * already inside the anchor that is the whole band - so it is
          * `primary` at `lg`, by hand, and the press comes off the
          * band's own `group` because the band is what is being pressed.
          */}
        <span
          className={cn(
            'mt-6 inline-flex h-12 w-fit select-none items-center justify-center rounded-xl px-10',
            /* Staw: "for the button on the event header the font of the
               text should be the pixel one we use often" - the display
               face, which is what every heading on the site is set in and
               what the band's own name above it is already wearing. */
            'font-display text-lg font-extrabold tracking-wide',
            'border-2 border-b-[5px]',
            'transition-[background-color,transform,box-shadow] duration-150',
            'group-active:mt-[1.6875rem] group-active:translate-y-px group-active:border-b-2',
            /* Which of the six, or nothing here and the colours come in
               as a style instead. Blue where a row predates the choice. */
            button !== 'custom' && EVENT_BUTTONS[button].look,
          )}
          style={button === 'custom' ? customButton(event.action_colour ?? null) : undefined}
        >
          {event.action}
        </span>
      </div>

      {/*
        * The small print, across from the pill. The reference has its
        * maturity rating there; ours is what there is to win, because
        * that is the fact somebody deciding whether to enter wants and
        * there is nowhere else on the band to put it.
        *
        * Not drawn at all where nothing is being given away - three empty
        * chips under a contest with no prize is furniture.
        */}
      {/*
        * The note and the prizes share this corner, stacked, rather than
        * one of them winning.
        *
        * They used to be two blocks guarded `!prizes.length && note` and
        * `prizes.length`, so a note typed into the staff console simply
        * never appeared once a prize had been added - stored, saved,
        * confirmed, and silently dropped by the band. Nobody would find
        * that except by missing it. The note is the line that says who may
        * enter and until when; the prizes are what is being given away.
        * Both are small print and both belong here.
        */}
      {(!!event.note || !!event.prizes.length) && (
        <div className="pointer-events-none absolute bottom-4 right-5 hidden flex-col items-end gap-1.5 sm:right-7 sm:flex">
          {!!event.note && (
            <p className="max-w-[26ch] text-right text-mini font-bold text-on-art/60">
              {event.note}
            </p>
          )}
          {!!event.prizes.length && (
          <div className="flex items-center gap-3">
          {event.prizes.map((prize) => (
            <span
              key={prize.place}
              className="inline-flex items-center gap-1.5 text-mini font-bold text-on-art/70"
            >
              <span className="text-on-art/40">{prize.place}</span>
              <Icon name="brix" className="h-3.5 w-3.5 text-gem-bright" />
              {/*
                * Written out, not shortened. `formatCount` turns 10,000
                * into "10K" and leaves 5,000 and 2,500 alone, which puts
                * three numbers side by side in two different notations -
                * and the largest prize, the one the row exists for, was
                * the one that stopped looking like money.
                */}
              <span className="tabular-nums text-on-art">
                {prize.brix.toLocaleString('en-GB')}
              </span>
            </span>
          ))}
            </div>
          )}
        </div>
      )}

      {/* On a phone there is no room beside the art, so the small print
          sits under the words instead of in the corner - the note first,
          then the prizes, the same order as the corner. */}
      {!!event.note && (
        <p className="relative px-5 pb-2 text-mini font-bold text-on-art/60 sm:hidden">
          {event.note}
        </p>
      )}

      {!!event.prizes.length && (
        <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1 px-5 pb-5 sm:hidden">
          {event.prizes.map((prize) => (
            <span
              key={prize.place}
              className="inline-flex items-center gap-1.5 text-mini font-bold text-on-art/70"
            >
              <span className="text-on-art/40">{prize.place}</span>
              <Icon name="brix" className="h-3.5 w-3.5 text-gem-bright" />
              <span className="tabular-nums text-on-art">
                {prize.brix.toLocaleString('en-GB')}
              </span>
            </span>
          ))}
        </div>
      )}
    </>
  )

  const shell = cn(
    /* No `overflow-hidden` here: the art has to be able to rise out of the
       top edge. Everything that must stop at the edge is inside its own
       clipped layer above. */
    'group relative block rounded-2xl border-2 transition-colors',
    /* Lifted off the page and lit along its top edge. It sat flat among
       flat cards, which is most of what "too basic" was. */
    'shadow-[0_14px_34px_-18px_rgba(0,0,0,0.9)]',
    'after:pointer-events-none after:absolute after:inset-x-3 after:top-0 after:h-px after:rounded-full after:bg-white/20',
    /* A colour of its own beats the theme's, and a picture of its own
       covers both - so the class is only in the way when one is set. */
    !event.back_colour && look.back, look.edge, className,
  )
  const paint = event.back_colour ? { backgroundColor: event.back_colour } : undefined

  /* The preview is not a link: a band being written is not somewhere to go
   * yet, and a staff console that navigates away mid-sentence is rude. */
  if (flat) return <div className={shell} style={paint}>{inside}</div>

  return <Link to={event.link ?? '/'} className={shell} style={paint}>{inside}</Link>
}

/**
 * Which of the two shapes a picture is: a cut-out, or a rectangle.
 *
 * The band draws them in completely different places, so this is not a
 * detail of styling. A cut-out - a subject with nothing round it, which is
 * what the reference Staw handed over has and what his own Christmas art is
 * - stands on the band: big, out of the top, cut off at the floor. A
 * rectangle of pixels is a picture of a scene, and standing it on the band
 * would hang a photograph over the heading, which is what went wrong the
 * first time.
 *
 * Width and height do not tell them apart - Kobby is taller than he is
 * wide and so is a portrait photograph. Transparent edges do, because that
 * is what being cut out means.
 *
 * `known` is the answer for a picture the build ships, which is always a
 * cut-out and never needs looking at. For anything else the test runs on a
 * copy with `crossOrigin` set, never on the picture the band is showing, so
 * a host that refuses it fails the copy and leaves the band alone. It
 * samples the edges of a 24px draw, falls back to the picture's
 * proportions where the canvas could not be read, and answers `null` until
 * it has an answer - which the band draws as nothing rather than as a
 * guess it may have to take back.
 *
 * Asked again whenever `src` changes, and the previous answer dropped: a
 * remembered shape is the previous picture's.
 */
type ArtShape = 'cutout' | 'picture'

function useArtShape(src: string | null, known: ArtShape): ArtShape | null {
  const [shape, setShape] = useState<ArtShape | null>(src ? null : known)

  useEffect(() => {
    if (!src) {
      setShape(known)
      return
    }
    let wanted = true
    setShape(null)
    void readShape(src).then((answer) => {
      if (wanted) setShape(answer)
    })
    return () => { wanted = false }
  }, [src, known])

  return shape
}

function readShape(src: string): Promise<ArtShape> {
  return new Promise((done) => {
    const probe = new Image()
    probe.crossOrigin = 'anonymous'
    /* Could not be fetched under the rules a canvas needs: fall back to the
       proportions. Wider than three to two is a photograph far more often
       than it is a cut-out. */
    probe.onerror = () => {
      const sizer = new Image()
      sizer.onload = () => done(
        sizer.naturalHeight && sizer.naturalWidth / sizer.naturalHeight >= 1.5 ? 'picture' : 'cutout',
      )
      sizer.onerror = () => done('picture')
      sizer.src = src
    }
    probe.onload = () => {
      try {
        const size = 24
        const board = document.createElement('canvas')
        board.width = size
        board.height = size
        const ctx = board.getContext('2d', { willReadFrequently: true })
        if (!ctx) return done('picture')
        ctx.drawImage(probe, 0, 0, size, size)
        const { data } = ctx.getImageData(0, 0, size, size)
        const alphaAt = (x: number, y: number) => data[((y * size) + x) * 4 + 3]
        const last = size - 1
        const edge = [
          alphaAt(0, 0), alphaAt(last, 0), alphaAt(0, last), alphaAt(last, last),
          alphaAt(size >> 1, 0), alphaAt(size >> 1, last),
          alphaAt(0, size >> 1), alphaAt(last, size >> 1),
        ]
        /* Two of the eight, so that a cut-out whose corner happens to be
         * painted is still a cut-out, and a photograph with one soft corner
         * is still a photograph. */
        done(edge.filter((a) => a < 24).length >= 2 ? 'cutout' : 'picture')
      } catch {
        /* The canvas was tainted after all. */
        done('picture')
      }
    }
    probe.src = src
  })
}

/**
 * A picture of a scene, in the right-hand part of the band.
 *
 * Not a cut-out - those stand on the band instead, see `useArtShape`. This
 * is the treatment for a rectangle of pixels: the right-hand `46%`, fitted
 * and pushed to the right edge.
 *
 * It used to cover a `56%` half, and Staw: "fix how the art looks like".
 * Covering a band-shaped hole with a wide picture means blowing it up
 * until it is taller than the band and throwing away both of its ends,
 * which is how a logo somebody uploaded ends up three times its size with
 * its edges gone. Fitted, the whole picture is there at the size it was
 * drawn, and the fade on the left is what keeps its own left edge from
 * reading as a line down the middle.
 *
 * It stays inside the band. A photograph hanging over the top edge reads as
 * a mistake where a cut-out reads as a flourish.
 */
function OwnPicture({ src }: { src: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] items-center justify-end overflow-hidden rounded-r-2xl py-3 pr-4 sm:flex"
      /* Inline rather than a class, and spelled twice: the fade is what
         keeps a picture from ending in a hard line down the middle of the
         band, so it is not something to leave to whether a browser takes
         the unprefixed property. */
      style={{ maskImage: FADE_IN, WebkitMaskImage: FADE_IN }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="h-full w-full select-none object-contain object-right transition-transform duration-500 group-hover:scale-[1.03]"
      />
    </span>
  )
}
