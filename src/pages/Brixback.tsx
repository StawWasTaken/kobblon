import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  faArrowLeft, faArrowRight, faVolumeHigh, faVolumeXmark,
  faCalendarDay, faEarthAmericas, faHammer, faBoxOpen, faUserGroup,
  faFlagCheckered, faCopy, faDownload, faCheck, faXmark,
  faLocationDot, faHeart, faCoins, faBookmark,
  faGift,
} from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { LoadingMark } from '@/components/ui/Loading'
import { EmptyState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  finishBrixback, keepMyPicture, lookOf, myBrixback, myMedia, type Brixback,
} from '@/lib/api'
import { brixback as art } from '@/lib/brixback'
import { PixelWaves } from '@/components/brixback/PixelWaves'
import { PersonFigure } from '@/components/avatar/PersonFigure'
import { useFlatPicture } from '@/components/avatar/useFlatPicture'
import type { Profile } from '@/types/db'
import { startSound } from '@/lib/sound'
import { formatCount } from '@/lib/format'
import { currency } from '@/lib/currency'
import { worldLink } from '@/lib/links'
import { cn } from '@/lib/cn'

/**
 * Brixback: your year on Kobblon, one screen at a time.
 *
 * Staw's idea, Staw's name, Staw's art and Staw's music. The first cut
 * was centred text on a dark page and he was right about it: "the
 * brixback is too formal, its too boring, and too simple, i wnat
 * something like for discord checkpoint with the icons, the images,
 * the background, numbers, layout, animations, etc".
 *
 * So each screen is built the way Checkpoint builds one: a small
 * marked label, an enormous number in the year's gradient, a sentence
 * under it, and something to look at on the other side. The sides
 * alternate so a run of them does not read as one page scrolling.
 *
 * **A slide only exists where its number does.** Nobody is shown a
 * screen about the nothing they did, nothing is estimated, and there
 * are no "top 5%" badges: Kobblon does not work out percentiles, and
 * `docs/vision.md` says no fake numbers. A year in review is exactly
 * where a platform is tempted to break that.
 */
export default function Brixback() {
  useTitle('Brixback')
  const { profile } = useAuth()
  const navigate = useNavigate()
  /* Out of it. Staw asked for "a close thing": the whole window is
     Brixback, so there is no other way back. History first, because
     somebody who came from the homepage card expects the homepage. */
  const leave = useCallback(() => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/home')
  }, [navigate])
  const year = useAsync(async () => (profile ? myBrixback() : null), [profile?.id])
  const [at, setAt] = useState(-1)
  const [loud, setLoud] = useState(true)
  const sound = useRef<HTMLAudioElement | null>(null)
  /** How loud the track is right now, for the wave field to ride. */
  const level = useRef(0)

  const slides = useMemo(() => (year.data ? slidesOf(year.data) : []), [year.data])

  /*
   * Reaching the end is what wins the hat.
   *
   * Told to the server every time the last screen is reached, not once
   * and remembered: `finish_brixback` grants and notifies only what is
   * new, and a prize added after somebody watched would never reach
   * them if this decided for itself that it had already been done.
   *
   * `won` is only ever turned on. A second call returns false because
   * there was nothing new to give, and letting that clear the banner
   * would take the good news away from somebody still reading it.
   */
  const reachedEnd = slides.length > 0 && at >= slides.length - 1
  const [won, setWon] = useState(false)
  useEffect(() => {
    if (!reachedEnd || !profile || profile.is_guest) return
    void finishBrixback()
      .then((got) => { if (got) setWon(true) })
      .catch(() => {})
  }, [reachedEnd, profile?.id, profile?.is_guest])
  const started = at >= 0

  /*
   * The theme starts the moment the page does.
   *
   * Staw: "make it so when u get into the brixback page the song
   * automatically starts even without clicking start it". Getting here is
   * a press on a card or a menu, which most browsers count, and where one
   * does not `startSound` waits for the next press rather than leaving a
   * silent page that was meant to have music.
   */
  useEffect(() => {
    const audio = new Audio(art.theme)
    audio.loop = true
    audio.volume = 0.5
    sound.current = audio
    const stop = startSound(audio)

    /*
     * The background listens to the track.
     *
     * Staw: "it would be cool to use a sound animation in a background
     * sometimes that matches the theme song of brixback". An analyser
     * on the element, read once a frame by the wave field, and the
     * waves swell on a beat.
     *
     * The graph has to reach the speakers: `createMediaElementSource`
     * takes the audio out of the element's own output, so without the
     * connection to `destination` the page goes silent while the
     * analyser happily reports the music nobody can hear.
     *
     * Every part of this is optional. No `AudioContext`, a browser
     * that refuses one, a file served from somewhere that will not
     * allow it: the level stays at nought and the field runs the way
     * it does with no music at all.
     */
    let context: AudioContext | null = null
    let frame = 0
    try {
      const Maker = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (Maker) {
        context = new Maker()
        void context.resume()
        const source = context.createMediaElementSource(audio)
        const analyser = context.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        analyser.connect(context.destination)
        const bins = new Uint8Array(analyser.frequencyBinCount)
        const read = () => {
          analyser.getByteFrequencyData(bins)
          /* The bottom third of the spectrum: the kick and the bass,
             which is what somebody means by "on the beat". */
          let sum = 0
          const upto = Math.floor(bins.length / 3)
          for (let i = 0; i < upto; i++) sum += bins[i]
          level.current = Math.min(1, sum / upto / 190)
          frame = requestAnimationFrame(read)
        }
        frame = requestAnimationFrame(read)
      }
    } catch {
      context = null
    }

    return () => {
      cancelAnimationFrame(frame)
      level.current = 0
      stop()
      audio.pause()
      sound.current = null
      void context?.close()
    }
  }, [])

  useEffect(() => {
    if (sound.current) sound.current.volume = loud ? 0.5 : 0
  }, [loud])

  const go = useCallback((by: number) => {
    setAt((n) => Math.max(0, Math.min(slides.length - 1, n + by)))
  }, [slides.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1) }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
      if (e.key === 'Escape') { e.preventDefault(); leave() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, leave])

  if (!profile) {
    return (
      <Room>
        <Corner onClose={leave} />
        <EmptyState
          mood="letsgo"
          title="Sign in for your Brixback!"
          body="It is your year on Kobblon, and it needs to know whose year it is."
          action={<Button variant="shine" to="/login">Sign in</Button>}
        />
      </Room>
    )
  }

  if (year.loading) return <Room><LoadingMark /></Room>

  if (!year.data) {
    return (
      <Room>
        <Corner onClose={leave} />
        <EmptyState
          mood="noResults"
          title="Nothing to look back on yet!"
          body="Play a World, make something, say hello to somebody. Come back after that."
          action={<Button variant="shine" to="/discover">Go and find a World</Button>}
        />
      </Room>
    )
  }

  if (!started) {
    return (
      <Room>
        <Corner onClose={leave} />
        <div className="kob-bb-rise flex flex-col items-center text-center">
          {/* Staw's animated wordmark, not the still one: this is the
              screen somebody waits on while the music loads. */}
          <img src={art.logo} alt="Kobblon" className="h-20 w-auto sm:h-28" draggable={false} />
          <p className="-mt-1 font-display text-5xl font-extrabold tracking-tight sm:text-7xl">
            Brixback <Gradient>{year.data.year}</Gradient>
          </p>
          <p className="mt-4 max-w-[34ch] text-sm text-white/65 sm:text-base">
            Everything you did this year, in about a minute. Sound on!
          </p>
          {/* Bigger than a `lg`: it is the only thing to press on the
              screen, so it is sized like the thing it starts. */}
          <Button
            variant="shine"
            size="lg"
            className="mt-9 !h-16 !px-14 !text-2xl sm:!h-[4.5rem] sm:!px-20 sm:!text-3xl"
            onClick={() => setAt(0)}
          >
            Start it
          </Button>
        </div>
      </Room>
    )
  }

  const here = slides[Math.min(at, slides.length - 1)]
  const last = at >= slides.length - 1

  return (
    <Room energy={level}>
      <Corner
        loud={loud}
        onSound={() => setLoud((on) => !on)}
        onClose={leave}
      />

      {/*
        * The wordmark across the top, while you are going through it.
        *
        * Staw: "use the image wordmark of brixback to put it
        * medium-size/small ontop of the screen like in my screenshot,
        * only when youre looking through ur brixback, not the intro
        * cuz its already there as a gif anyway". So the still one, up
        * here, and the moving one stays on the opening screen.
        *
        * Centred by a full-width row rather than by
        * `-translate-x-1/2`: a transform on a fixed element is the
        * thing that keeps catching us out when an animation touches
        * the same property.
        */}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-20 flex justify-center">
        <img
          src={art.wordmark}
          alt="Kobblon Brixback"
          draggable={false}
          className="h-7 w-auto select-none opacity-90 drop-shadow sm:h-9"
        />
      </div>

      {/* How far through, across the very top. Checkpoint has a bar and
          it is the thing that makes a run of screens feel like one
          thing rather than nine of them. */}
      <span aria-hidden="true" className="fixed inset-x-0 top-0 z-20 h-1 bg-white/10">
        <span
          className="block h-full transition-[width] duration-500 ease-out"
          style={{
            width: `${((at + 1) / slides.length) * 100}%`,
            backgroundImage: 'linear-gradient(90deg, #b981ff, #abfff9, #abff85, #f5ff8b)',
          }}
        />
      </span>

      {/* The screen itself. `key` is the slide, so React builds a new
          element and everything on it arrives rather than changing. */}
      <div key={here.key} className="w-full">
        {here.body}
      </div>

      {/* The way through, in the corners, the way Checkpoint does it:
          out of the words and never over them. */}
      <button
        type="button"
        onClick={() => go(-1)}
        disabled={at === 0}
        aria-label="The one before"
        className="fixed bottom-5 left-5 z-20 grid h-12 w-12 place-items-center rounded-xl border-2 border-white/20 text-white transition-colors hover:bg-white/10 disabled:opacity-25"
      >
        <Glyph icon={faArrowLeft} />
      </button>

      {/*
        * The prize, on the screen that hands it over.
        *
        * Only once it has actually arrived, so nobody is told they won
        * a thing the server did not give them. A person who already
        * had it sees nothing, which is right: it is not news.
        */}
      {won && last && (
        <div className="fixed inset-x-0 bottom-20 z-20 flex justify-center px-5">
          <Link
            to="/my/avatar"
            className={cn(
              'flex items-center gap-3 rounded-2xl border-2 border-white/25 px-4 py-2.5',
              'bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20',
              'animate-pop-in',
            )}
          >
            <Glyph icon={faGift} className="text-xl" />
            <span className="text-sm font-extrabold">
              You won the Brixback hat! Go and put it on.
            </span>
          </Link>
        </div>
      )}

      {!last && (
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="The next one"
          className="fixed bottom-5 right-5 z-20 grid h-12 w-12 place-items-center rounded-xl border-2 border-white/20 text-white transition-colors hover:bg-white/10"
        >
          <Glyph icon={faArrowRight} />
        </button>
      )}

      <div className="fixed inset-x-0 bottom-9 z-10 flex justify-center gap-2">
        {slides.map((one, i) => (
          <span
            key={one.key}
            aria-hidden="true"
            className={cn(
              'h-1.5 rounded-full transition-all duration-300',
              i === at ? 'w-6 bg-white' : 'w-1.5 bg-white/30',
            )}
          />
        ))}
      </div>
    </Room>
  )
}

/* ------------------------------------------------------------------ */

/**
 * The room every screen happens in, and the whole window.
 *
 * `fixed inset-0` and nothing else on the page. Staw: "i want that the
 * brixback be fullscreen instead of having the topbar/sidebar, footer,
 * etc". The route is outside `AppShell` for the same reason, so there
 * is nothing underneath to show through either.
 */
function Room({ children, energy }: {
  children: React.ReactNode
  energy?: React.RefObject<number>
}) {
  return (
    <main className="fixed inset-0 z-50 grid place-items-center overflow-y-auto overflow-x-hidden bg-[#05060a] px-5 py-16 text-white">
      {/*
        * Staw's wave field, in big pixels. It replaced the particle
        * picture here: "the brixback background u can keep it only for
        * the card in the homepage while its an animated black/green &
        * blue & purple background". The picture is still the card on
        * the homepage and nowhere else.
        */}
      <PixelWaves energy={energy} />
      {/*
        * A scrim, or the words lose. The field is brightest at the
        * edges by design, so this only has to hold the middle down.
        */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_62%_at_50%_46%,rgba(5,6,10,0.8)_0%,rgba(5,6,10,0.55)_38%,rgba(5,6,10,0.18)_72%,transparent_100%)]"
      />
      {/* Hard black at the very edges, so a full screen of waves reads
          as a window rather than as wallpaper. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_150px_30px_rgba(5,6,10,0.9)]"
      />
      <div className="relative z-10 flex w-full max-w-5xl flex-col items-center">{children}</div>
    </main>
  )
}

/**
 * The two buttons every screen keeps: the sound, and the way out.
 *
 * Top right, over everything, the way Checkpoint does it. The sound
 * one is left off the screens that have no music yet, so a button
 * that does nothing is never on screen.
 */
function Corner({ loud, onSound, onClose }: {
  loud?: boolean
  onSound?: () => void
  onClose: () => void
}) {
  const look = 'grid h-11 w-11 place-items-center rounded-xl border-2 border-white/15 bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/80 hover:border-white/35'
  return (
    <div className="fixed right-4 top-4 z-30 flex items-center gap-2">
      {!!onSound && (
        <button
          type="button"
          onClick={onSound}
          aria-label={loud ? 'Turn the music off' : 'Turn the music on'}
          className={look}
        >
          <Glyph icon={loud ? faVolumeHigh : faVolumeXmark} />
        </button>
      )}
      <button type="button" onClick={onClose} aria-label="Close Brixback" className={look}>
        <Glyph icon={faXmark} />
      </button>
    </div>
  )
}

/**
 * Anything in the year's four colours, with a white line round it.
 *
 * Staw: "when its a text with the gradient add it a white stroke
 * around it". It is two copies of the same words stacked: the one
 * underneath is stroked and has no fill, the one on top is the
 * gradient. `-webkit-text-stroke` on the gradient copy itself paints
 * the stroke *inside* the clip and eats the colour.
 *
 * The stroke scales with the type, so a 7rem number gets a line you
 * can see and a label does not get a crayon round it.
 */
function Gradient({ children, className, stroke = '0.06em' }: {
  children: React.ReactNode
  className?: string
  stroke?: string
}) {
  return (
    <span className={cn('relative inline-block', className)}>
      <span
        aria-hidden="true"
        className="absolute inset-0 select-none"
        style={{ WebkitTextStroke: `${stroke} #fff`, color: 'transparent', paintOrder: 'stroke' }}
      >
        {children}
      </span>
      <span
        className="kob-bb-sweep relative bg-clip-text text-transparent"
        style={{ backgroundImage: 'linear-gradient(100deg, #b981ff, #abfff9, #abff85, #f5ff8b, #b981ff)' }}
      >
        {children}
      </span>
    </span>
  )
}

/** The small marked word over a number, which is what says what it is. */
function Label({ icon, children }: { icon: IconDefinition; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-display text-tiny font-extrabold uppercase tracking-[0.18em] text-white/55">
      <Glyph icon={icon} className="text-mini" />
      {children}
    </p>
  )
}

/**
 * The number itself, as big as the screen will take, and counting.
 *
 * A year in review lands on the number, so the number arrives: it runs
 * up from nothing over about a second and a half, slowing as it gets
 * there. Anything that is not a plain count is printed as it is - a
 * World's name does not count up to itself.
 */
function Huge({ children }: { children: React.ReactNode }) {
  const counted = useCountUp(children)
  return (
    <p className="kob-bb-slam mt-3 font-display text-[4.5rem] font-extrabold leading-[0.9] tabular-nums tracking-tight sm:text-[7rem]">
      <Gradient stroke="0.035em">{counted}</Gradient>
    </p>
  )
}

/**
 * A number running up to itself.
 *
 * It takes whatever `Huge` was given and only counts when that is a
 * plain number, commas and all - `formatCount` has already been round
 * it by then, so the string is parsed back rather than the call sites
 * all being changed. Anything else is handed straight back.
 */
function useCountUp(value: React.ReactNode) {
  const target = typeof value === 'string' || typeof value === 'number'
    ? Number(String(value).replace(/[^0-9.-]/g, ''))
    : NaN
  const countable = Number.isFinite(target) && target > 0 && String(value).match(/^[0-9,.\s]+$/) !== null

  const [now, setNow] = useState(0)

  useEffect(() => {
    if (!countable) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (still) { setNow(target); return }
    const run = 1400
    const from = performance.now()
    let frame = 0
    const tick = (time: number) => {
      const through = Math.min(1, (time - from) / run)
      /* Out, not linear: it should arrive rather than stop. */
      const eased = 1 - Math.pow(1 - through, 3)
      setNow(Math.round(target * eased))
      if (through < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, countable])

  if (!countable) return value
  return formatCount(now)
}

/**
 * One screen: words on one side, something to look at on the other.
 *
 * `flip` puts the picture first, and the slides alternate it, so a run
 * of them has a rhythm instead of being one column repeated.
 *
 * Everything on it arrives separately and in order - the label, then
 * the number, then the sentence, then the thing beside it - which is
 * the half of Checkpoint that is not the layout. The two halves come
 * in from opposite sides so the screen assembles itself.
 */
function Screen({ label, icon, number, says, aside, flip }: {
  label: string
  icon: IconDefinition
  number?: React.ReactNode
  says: React.ReactNode
  aside?: React.ReactNode
  flip?: boolean
}) {
  return (
    <div className={cn(
      'grid w-full items-center gap-8 sm:gap-12',
      !!aside && 'lg:grid-cols-[1.1fr_0.9fr]',
    )}>
      <div className={cn(flip ? 'kob-bb-in-right lg:order-2' : 'kob-bb-in-left')}>
        <span className="kob-bb-rise block" style={{ animationDelay: '60ms' }}>
          <Label icon={icon}>{label}</Label>
        </span>
        {number !== undefined && <Huge>{number}</Huge>}
        <p
          className="kob-bb-rise mt-5 max-w-[30ch] text-base leading-snug text-white/75 sm:text-xl"
          style={{ animationDelay: '420ms' }}
        >
          {says}
        </p>
      </div>
      {!!aside && (
        <div
          className={cn('kob-bb-rise flex justify-center', flip ? 'lg:order-1' : '')}
          style={{ animationDelay: '280ms' }}
        >
          {aside}
        </div>
      )}
    </div>
  )
}

/** A thing in a frame, which is what Checkpoint puts beside its numbers. */
function Plate({ children, caption }: { children: React.ReactNode; caption?: React.ReactNode }) {
  return (
    <span className="block w-full max-w-[20rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-black/45 backdrop-blur-md">
      <span className="grid aspect-square place-items-center p-6">{children}</span>
      {!!caption && (
        <span className="block border-t-2 border-white/10 px-4 py-3 text-sm font-bold">
          {caption}
        </span>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------ */

type Slide = { key: string; body: React.ReactNode }

function slidesOf(it: Brixback): Slide[] {
  const made = it.worlds_published + it.flicks_posted + it.media_kept + it.stickers_drawn
  const kept = it.items_got + it.badges_won
  const out: Slide[] = []

  out.push({
    key: 'hello',
    body: (
      <div className="flex animate-pop-in flex-col items-center text-center">
        <img src={art.logo} alt="" className="h-24 w-auto sm:h-32" draggable={false} />
        <p className="mt-6 font-display text-4xl font-extrabold leading-tight sm:text-6xl">
          Here is your <Gradient>{it.year}</Gradient>.
        </p>
        <p className="mt-4 text-sm text-white/65 sm:text-lg">
          On Kobblon since{' '}
          {new Date(it.joined_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}.
        </p>
      </div>
    ),
  })

  if (it.days_on > 0) {
    out.push({
      key: 'days',
      body: (
        <Screen
          icon={faCalendarDay}
          label="Days in a World"
          number={formatCount(it.days_on)}
          says={it.worlds_played > 0
            ? <>You turned up on {formatCount(it.days_on)} {it.days_on === 1 ? 'day' : 'days'}, across {formatCount(it.worlds_played)} {it.worlds_played === 1 ? 'World' : 'different Worlds'}.</>
            : <>You turned up on {formatCount(it.days_on)} {it.days_on === 1 ? 'day' : 'days'}.</>}
          aside={
            <Plate caption={`${formatCount(it.worlds_played)} ${it.worlds_played === 1 ? 'World' : 'Worlds'}`}>
              <img src={art.decor} alt="" className="h-36 w-auto sm:h-48" draggable={false} />
            </Plate>
          }
        />
      ),
    })
  }

  if (it.top_world_name && it.top_world_days) {
    out.push({
      key: 'top',
      body: (
        <Screen
          flip
          icon={faEarthAmericas}
          label="Your World"
          number={formatCount(it.top_world_days)}
          says={
            <>
              Days in <b className="font-black text-white">{it.top_world_name}</b>. More than
              anywhere else.{' '}
              {!!it.top_world_content_id && (
                <Link
                  to={worldLink({ content_id: it.top_world_content_id, name: it.top_world_name })}
                  className="font-bold text-link hover:underline"
                >
                  Go back
                </Link>
              )}
            </>
          }
          aside={
            <Plate caption={it.top_world_name}>
              {it.top_world_emblem
                ? <img src={it.top_world_emblem} alt="" className="h-full w-full rounded-xl object-cover" draggable={false} />
                : <Glyph icon={faEarthAmericas} className="text-6xl text-white/25" />}
            </Plate>
          }
        />
      ),
    })
  }

  if (made > 0) {
    out.push({
      key: 'made',
      body: (
        <Screen
          icon={faHammer}
          label="Things you made"
          number={formatCount(made)}
          says={<>Built, posted, drawn and kept. All of it yours.</>}
          aside={
            <Tally rows={[
              ['Worlds published', it.worlds_published],
              ['Flicks', it.flicks_posted],
              ['Kept out of a World', it.media_kept],
              ['Stickers drawn', it.stickers_drawn],
            ]} />
          }
        />
      ),
    })
  }

  if (kept > 0) {
    out.push({
      key: 'kept',
      body: (
        <Screen
          flip
          icon={faBoxOpen}
          label="Your collection"
          number={formatCount(kept)}
          says={<>Things you went and got, and things you were given for doing something.</>}
          aside={
            <Tally rows={[
              ['For your avatar', it.items_got],
              ['Badges won', it.badges_won],
            ]} />
          }
        />
      ),
    })
  }

  const people = it.friends_made + it.wall_posts + it.forum_posts + it.reactions_given
  if (people > 0) {
    out.push({
      key: 'people',
      body: (
        <Screen
          icon={faUserGroup}
          label={it.friends_made > 0 ? 'New friends' : 'You were about'}
          number={formatCount(it.friends_made > 0 ? it.friends_made : people)}
          says={it.friends_made > 0
            ? <>{it.friends_made === 1 ? 'One person' : `${formatCount(it.friends_made)} people`} said yes this year.</>
            : <>Everything you said and pressed, out there somewhere.</>}
          aside={
            <Tally rows={[
              ['Wall posts', it.wall_posts],
              ['On the forum', it.forum_posts],
              ['Reactions left', it.reactions_given],
            ]} />
          }
        />
      ),
    })
  }

  if (it.dailies_claimed > 0) {
    out.push({
      key: 'brix',
      body: (
        <Screen
          flip
          icon={faBoxOpen}
          label={`${currency.plural} for turning up`}
          number={formatCount(it.brix_from_dailies)}
          says={<>You took the daily on {formatCount(it.dailies_claimed)} {it.dailies_claimed === 1 ? 'day' : 'days'}.</>}
          aside={
            <Plate caption={`${formatCount(it.dailies_claimed)} ${it.dailies_claimed === 1 ? 'day' : 'days'} claimed`}>
              <img src={art.decor} alt="" className="h-36 w-auto sm:h-48" draggable={false} />
            </Plate>
          }
        />
      ),
    })
  }

  out.push({ key: 'summary', body: <Summary it={it} /> })
  out.push({ key: 'share', body: <Share it={it} /> })
  return out
}

/** A column of label-and-number rows, beside a big one. */
function Tally({ rows }: { rows: [string, number][] }) {
  const shown = rows.filter(([, n]) => n > 0)
  if (!shown.length) return null
  return (
    <span className="block w-full max-w-[22rem] space-y-2">
      {shown.map(([label, n], i) => (
        <span
          key={label}
          style={{ animationDelay: `${i * 70}ms` }}
          className="flex animate-slide-up items-center justify-between gap-4 rounded-xl border-2 border-white/12 bg-black/45 px-4 py-3 backdrop-blur-md"
        >
          <span className="text-sm font-bold text-white/70">{label}</span>
          <span className="font-display text-xl font-extrabold tabular-nums">
            <Gradient>{formatCount(n)}</Gradient>
          </span>
        </span>
      ))}
    </span>
  )
}

/**
 * Everything at once, the way Checkpoint ends.
 *
 * Staw sent the Checkpoint summary as the reference for this one: a
 * portrait card of the person on one side, every number on the other
 * in two columns. So that is the shape. The card is their own avatar
 * standing in the year's colours, because the one thing a year in
 * review has that nothing else does is you in it.
 */
function Summary({ it }: { it: Brixback }) {
  const { profile } = useAuth()
  const facts = summaryFacts(it)
  return (
    <div className="grid w-full items-center gap-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-14">
      <div className="kob-bb-in-left mx-auto w-full max-w-[20rem]">
        <SummaryCard it={it} person={profile} />
      </div>

      <div className="kob-bb-in-right">
        <Label icon={faFlagCheckered}>Your Brixback</Label>
        <p className="font-display text-5xl font-extrabold tracking-tight sm:text-7xl">
          <Gradient stroke="0.035em">{it.year}</Gradient>
        </p>

        <div className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {facts.map((fact, i) => (
            <div
              key={fact.label}
              style={{ animationDelay: `${260 + i * 90}ms` }}
              className="kob-bb-rise flex items-center gap-3"
            >
              {/* Every row has its own mark, the way the reference card
                  does. It is the same icon the shared picture draws. */}
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[#14102a]"
                style={{ backgroundImage: 'linear-gradient(140deg, #c9b2ff, #a9dcff 45%, #bdf3a6 80%, #f3ffb0)' }}
              >
                <Glyph icon={fact.icon} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white/60">{fact.label}</span>
                <span className="block font-display text-3xl font-extrabold tabular-nums sm:text-4xl">
                  <Gradient stroke="0.045em">{fact.value}</Gradient>
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** The portrait card: them, standing in the year. */
function SummaryCard({ it, person }: { it: Brixback; person: Profile | null }) {
  return (
    <span className="relative block aspect-[3/4] overflow-hidden rounded-2xl border-2 border-white/20 bg-[#0b0a18] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.95)]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: 'linear-gradient(155deg, #c9b2ff 0%, #a9dcff 42%, #bdf3a6 74%, #f3ffb0 100%)' }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(0,0,0,0.22) 1px, transparent 1px)',
          backgroundSize: '6px 6px',
        }}
      />
      {/* On a dark tile, the way the reference card has its mark: the
          K is in the year's own gradient and disappears on a pale
          card without something behind it. */}
      <span className="absolute left-0 top-0 grid h-16 w-16 place-items-center rounded-br-2xl bg-[#150b30]">
        <img src={art.mark} alt="" aria-hidden="true" draggable={false} className="h-9 w-auto select-none" />
      </span>
      {/* The year down the right edge, the way the reference card has
          it: the only thing on the card that is not them. */}
      <span
        aria-hidden="true"
        className="absolute right-2 top-3 font-display text-4xl font-extrabold leading-none text-black/30"
        style={{ writingMode: 'vertical-rl' }}
      >
        {it.year}
      </span>
      <span className="absolute inset-0 grid place-items-center p-7">
        {person
          ? <PersonFigure person={person} className="h-full w-full" />
          : <img src={art.brix} alt="" className="h-28 w-auto" draggable={false} />}
      </span>
    </span>
  )
}


/* ------------------------------------------------------------------ */

/** One line of the summary: what it is, what it says, and its mark. */
type Fact = { label: string; value: string; icon: IconDefinition }

/** The rows the summary and both shared pictures show, in one place. */
function summaryFacts(it: Brixback): Fact[] {
  const made = it.worlds_published + it.flicks_posted + it.media_kept + it.stickers_drawn
  const out: Fact[] = []
  const add = (label: string, value: string | number, icon: IconDefinition) =>
    out.push({ label, value: typeof value === 'number' ? formatCount(value) : value, icon })

  if (it.days_on) add('Days in a World', it.days_on, faCalendarDay)
  if (it.worlds_played) add('Worlds played', it.worlds_played, faEarthAmericas)
  if (it.top_world_name) add('Your World', it.top_world_name, faLocationDot)
  if (made) add('Things made', made, faHammer)
  if (it.items_got) add('Things collected', it.items_got, faBoxOpen)
  if (it.friends_made) add('New friends', it.friends_made, faUserGroup)
  if (it.reactions_given) add('Reactions left', it.reactions_given, faHeart)
  if (it.brix_from_dailies) add(currency.plural, it.brix_from_dailies, faCoins)
  return out
}

/**
 * The cards you send somebody. Two of them.
 *
 * Staw: "i want 2, like on discord, one portrait and one landscape and
 * make better the thing with the avatar too so its more like discord
 * and the avatar will be on the landscape one". Checkpoint hands over
 * a wide card with the character on it and a narrow one that is only
 * the numbers, because the two go in different places: the wide one in
 * a message, the narrow one in a story.
 *
 * Both are drawn on a canvas rather than photographed off the page: a
 * picture made from the numbers is the same picture on every machine,
 * and it does not need a library to turn HTML into pixels.
 */
function Share({ it }: { it: Brixback }) {
  const toast = useToast()
  const { profile } = useAuth()
  const wide = useRef<HTMLCanvasElement>(null)
  const tall = useRef<HTMLCanvasElement>(null)
  const [pick, setPick] = useState<'wide' | 'tall'>('wide')
  const [done, setDone] = useState(false)
  const [keeping, setKeeping] = useState(false)

  /* Their avatar, flat, for the wide card. The same picture the rest
     of the site draws, so the card and the page agree. */
  const look = useAsync(async () => (profile ? lookOf(profile.id) : null), [profile?.id])
  const flat = useFlatPicture(look.data ?? null, !!look.data)

  useEffect(() => { void drawCard(wide.current, it, 'landscape', flat) }, [it, flat])
  useEffect(() => { void drawCard(tall.current, it, 'portrait', null) }, [it])

  const chosen = () => (pick === 'wide' ? wide.current : tall.current)

  const copy = async () => {
    const box = chosen()
    if (!box) return
    try {
      const blob = await new Promise<Blob | null>((ok) => box.toBlob(ok, 'image/png'))
      if (!blob) throw new Error('The picture would not draw.')
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      setDone(true)
      toast('Copied! Go and paste it somewhere.', 'success')
      window.setTimeout(() => setDone(false), 2000)
    } catch {
      toast('This browser will not let a page copy a picture. Save it instead!', 'info')
    }
  }

  const save = () => {
    const box = chosen()
    if (!box) return
    const link = document.createElement('a')
    link.download = `brixback-${it.year}-${pick === 'wide' ? 'wide' : 'tall'}.png`
    link.href = box.toDataURL('image/png')
    link.click()
  }

  /*
   * Into your own media, in Brixbacks. Both cards, once.
   *
   * Staw: "the 'keep it in my library' does both images and you can
   * only do it once". So the press is not about whichever card is
   * selected - it keeps the pair, which is what somebody wants
   * anyway, and then it is done.
   *
   * "Once" is a real check rather than a disabled button: the Library
   * is asked whether this year's pair is already in Brixbacks, so a
   * reload does not hand somebody a second copy. A button that only
   * forgets on refresh is not a rule.
   */
  const already = useAsync(async () => {
    if (!profile) return false
    const mine = await myMedia(96)
    return mine.some((one) => one.folder_name === 'Brixbacks' && (one.title ?? '').includes(String(it.year)))
  }, [profile?.id, it.year])
  const [kept, setKept] = useState(false)
  const saved = kept || already.data === true

  const keep = async () => {
    if (keeping || saved) return
    const both = [
      { box: wide.current, which: 'wide' },
      { box: tall.current, which: 'tall' },
    ].filter((one) => one.box)
    if (!both.length) return

    setKeeping(true)
    try {
      for (const one of both) {
        const blob = await new Promise<Blob | null>((ok) => one.box!.toBlob(ok, 'image/png'))
        if (!blob) throw new Error('The picture would not draw.')
        await keepMyPicture(blob, `Brixback ${it.year}`, 'Brixbacks')
      }
      setKept(true)
      toast('Both saved! They are in your Library, under Brixbacks.', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That would not save.', 'error')
    } finally {
      setKeeping(false)
    }
  }

  const frame = (on: boolean) => cn(
    'block w-full overflow-hidden rounded-2xl border-2 transition-all',
    on
      ? 'border-white shadow-[0_0_0_4px_rgba(255,255,255,0.18),0_24px_60px_-24px_rgba(0,0,0,0.9)]'
      : 'border-white/20 opacity-70 hover:opacity-100',
  )

  return (
    <div className="flex w-full flex-col items-center">
      <Label icon={faFlagCheckered}>Your Brixback</Label>
      <p className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
        <Gradient stroke="0.04em">Share it</Gradient>
      </p>
      <p className="mt-3 max-w-[38ch] text-center text-sm text-white/70">
        Two cards. Pick one, then copy it or save it!
      </p>

      <div className="mt-7 grid w-full items-start gap-4 sm:grid-cols-[1.55fr_0.75fr]">
        <button type="button" onClick={() => setPick('wide')} aria-pressed={pick === 'wide'} className={cn(frame(pick === 'wide'), 'kob-bb-in-left')}>
          <canvas ref={wide} width={1600} height={840} className="block w-full" />
        </button>
        <button type="button" onClick={() => setPick('tall')} aria-pressed={pick === 'tall'} className={cn(frame(pick === 'tall'), 'kob-bb-in-right')}>
          <canvas ref={tall} width={900} height={1250} className="block w-full" />
        </button>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button variant="shine" icon={done ? faCheck : faCopy} onClick={() => void copy()}>
          {done ? 'Copied!' : 'Copy it'}
        </Button>
        <Button variant="shine" icon={faDownload} onClick={save}>Save it</Button>
        <Button
          variant="shine"
          icon={saved ? faCheck : faBookmark}
          loading={keeping}
          disabled={saved || already.loading}
          onClick={() => void keep()}
        >
          {saved ? 'In your Library' : 'Keep both in my Library'}
        </Button>
        <Button variant="shine" to="/home">Back to Kobblon</Button>
      </div>
    </div>
  )
}

/* ---------------------------------------------------- drawing a card */

/** The year's four, left to right, over a box. */
function yearPaint(pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const paint = pen.createLinearGradient(x, y, x + w, y + h)
  paint.addColorStop(0, '#c9b2ff')
  paint.addColorStop(0.4, '#a9dcff')
  paint.addColorStop(0.74, '#bdf3a6')
  paint.addColorStop(1, '#f3ffb0')
  return paint
}

/** A Font Awesome glyph, filled, at a size, from its own path data. */
function drawIcon(pen: CanvasRenderingContext2D, icon: IconDefinition, x: number, y: number, size: number, colour: string) {
  const [w, h, , , path] = icon.icon
  const d = Array.isArray(path) ? path[0] : path
  if (typeof d !== 'string') return
  const scale = size / Math.max(w, h)
  pen.save()
  pen.translate(x + (size - w * scale) / 2, y + (size - h * scale) / 2)
  pen.scale(scale, scale)
  pen.fillStyle = colour
  pen.fill(new Path2D(d))
  pen.restore()
}

/** The dot halftone both cards wear, clipped to a box. */
function halftone(pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string, step = 10) {
  pen.save()
  pen.beginPath()
  pen.rect(x, y, w, h)
  pen.clip()
  pen.fillStyle = colour
  for (let j = y; j < y + h; j += step) {
    for (let i = x; i < x + w; i += step) pen.fillRect(i, j, 2, 2)
  }
  pen.restore()
}

/** Four corner brackets, the way Checkpoint frames its card. */
function brackets(pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, arm: number) {
  pen.save()
  pen.strokeStyle = 'rgba(255,255,255,0.85)'
  pen.lineWidth = 7
  pen.lineCap = 'square'
  const corner = (cx: number, cy: number, dx: number, dy: number) => {
    pen.beginPath()
    pen.moveTo(cx + dx * arm, cy)
    pen.lineTo(cx, cy)
    pen.lineTo(cx, cy + dy * arm)
    pen.stroke()
  }
  corner(x, y, 1, 1)
  corner(x + w, y, -1, 1)
  corner(x, y + h, 1, -1)
  corner(x + w, y + h, -1, -1)
  pen.restore()
}

/** A rounded box, filled. */
function box(pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) {
  pen.beginPath()
  pen.roundRect(x, y, w, h, r)
  pen.fillStyle = fill
  pen.fill()
}

/** One row of the card: a marked tile, what it is, and what it says. */
function drawRow(pen: CanvasRenderingContext2D, fact: Fact, x: number, y: number, w: number, h: number) {
  box(pen, x, y, w, h, 18, 'rgba(255,255,255,0.09)')
  pen.save()
  pen.beginPath()
  pen.roundRect(x + 1, y + 1, w - 2, h - 2, 17)
  pen.strokeStyle = 'rgba(255,255,255,0.16)'
  pen.lineWidth = 2
  pen.stroke()
  pen.restore()

  const tile = h - 24
  box(pen, x + 12, y + 12, tile, tile, 14, yearPaint(pen, x + 12, y + 12, tile, tile))
  drawIcon(pen, fact.icon, x + 12 + tile * 0.22, y + 12 + tile * 0.22, tile * 0.56, '#14102a')

  pen.fillStyle = 'rgba(255,255,255,0.62)'
  pen.font = '700 22px Fredoka, system-ui, sans-serif'
  pen.fillText(fact.label.toUpperCase(), x + tile + 34, y + h / 2 - 8)

  pen.fillStyle = '#ffffff'
  pen.font = '800 38px "bd-gravel-vf", system-ui, sans-serif'
  pen.textAlign = 'right'
  pen.fillText(fact.value, x + w - 24, y + h / 2 + 16)
  pen.textAlign = 'left'
}

/** The plate across the bottom corner, which is what names the card. */
function nameplate(pen: CanvasRenderingContext2D, x: number, y: number, year: number) {
  const label = `BRIXBACK ${year}`
  pen.font = '800 30px "bd-gravel-vf", system-ui, sans-serif'
  const w = pen.measureText(label).width + 52
  box(pen, x, y, w, 58, 14, '#ffffff')
  pen.fillStyle = '#0b0a18'
  pen.fillText(label, x + 26, y + 39)
  return w
}

/**
 * One shared picture, drawn by hand so it is the same everywhere.
 *
 * `landscape` carries the person: a pale panel with their avatar
 * standing on it, the numbers beside it. `portrait` is the numbers
 * and nothing else, because a tall card with a tiny figure at the top
 * is a worse version of both.
 */
async function drawCard(
  canvasBox: HTMLCanvasElement | null,
  it: Brixback,
  shape: 'landscape' | 'portrait',
  avatar: string | null,
) {
  if (!canvasBox) return
  const pen = canvasBox.getContext('2d')
  if (!pen) return
  const W = canvasBox.width
  const H = canvasBox.height
  const wide = shape === 'landscape'

  /* The room: near black, with the year's colours pushed into two
     corners so it is not a flat rectangle. */
  pen.fillStyle = '#080a14'
  pen.fillRect(0, 0, W, H)
  const glow = pen.createRadialGradient(W * 0.12, H * 0.1, 0, W * 0.12, H * 0.1, W * 0.8)
  glow.addColorStop(0, 'rgba(90,60,190,0.55)')
  glow.addColorStop(1, 'rgba(8,10,20,0)')
  pen.fillStyle = glow
  pen.fillRect(0, 0, W, H)
  const glow2 = pen.createRadialGradient(W * 0.95, H, 0, W * 0.95, H, W * 0.75)
  glow2.addColorStop(0, 'rgba(30,150,95,0.5)')
  glow2.addColorStop(1, 'rgba(8,10,20,0)')
  pen.fillStyle = glow2
  pen.fillRect(0, 0, W, H)
  halftone(pen, 0, 0, W, H, 'rgba(255,255,255,0.05)', 12)

  /* The frame, and its brackets. */
  const pad = wide ? 40 : 34
  pen.save()
  pen.beginPath()
  pen.roundRect(pad, pad, W - pad * 2, H - pad * 2, 26)
  pen.strokeStyle = 'rgba(255,255,255,0.22)'
  pen.lineWidth = 3
  pen.stroke()
  pen.restore()
  brackets(pen, pad, pad, W - pad * 2, H - pad * 2, wide ? 58 : 46)

  const facts = summaryFacts(it).slice(0, 8)

  if (wide) {
    /* Them, on a pale panel, the way Checkpoint puts the character. */
    const px = pad + 48
    const py = pad + 48
    const pw = 500
    const ph = H - (pad + 48) * 2
    box(pen, px, py, pw, ph, 26, yearPaint(pen, px, py, pw, ph))
    halftone(pen, px, py, pw, ph, 'rgba(0,0,0,0.16)', 9)

    if (avatar) {
      const img = await picture(avatar)
      if (img) {
        const room = Math.min(pw - 56, ph - 120)
        const w = (img.width / img.height) * room
        pen.drawImage(img, px + (pw - Math.min(w, pw - 80)) / 2, py + (ph - room) / 2 + 14, Math.min(w, pw - 80), room)
      }
    }

    /* The mark on its dark tile, top left, inside the panel. */
    pen.save()
    pen.beginPath()
    pen.roundRect(px, py, 110, 110, [26, 0, 26, 0])
    pen.fillStyle = '#150b30'
    pen.fill()
    pen.restore()
    const mark = await picture(art.mark)
    if (mark) {
      const h = 62
      pen.drawImage(mark, px + 55 - (mark.width / mark.height) * h / 2, py + 24, (mark.width / mark.height) * h, h)
    }

    /* The year down the panel's right edge. */
    pen.save()
    pen.translate(px + pw - 30, py + 34)
    pen.rotate(Math.PI / 2)
    pen.fillStyle = 'rgba(20,16,42,0.32)'
    pen.font = '800 54px "bd-gravel-vf", system-ui, sans-serif'
    pen.fillText(String(it.year), 0, 0)
    pen.restore()

    /* The numbers beside it. */
    const rx = px + pw + 44
    const rw = W - pad - 48 - rx
    const gap = 12
    const rh = Math.min(84, (ph - gap * (facts.length - 1)) / Math.max(1, facts.length))
    facts.forEach((fact, i) => drawRow(pen, fact, rx, py + i * (rh + gap), rw, rh))
  } else {
    const x = pad + 40
    const w = W - (pad + 40) * 2

    const wordmark = await picture(art.wordmark)
    if (wordmark) {
      const ww = 300
      pen.drawImage(wordmark, x, pad + 44, ww, (wordmark.height / wordmark.width) * ww)
    }
    pen.fillStyle = '#ffffff'
    pen.font = '800 74px "bd-gravel-vf", system-ui, sans-serif'
    pen.fillText(`Brixback ${it.year}`, x, pad + 182)

    const top = pad + 232
    const room = H - top - (pad + 130)
    const gap = 12
    /* No cap worth having: fewer rows simply get taller, so a quiet
       year does not leave half the card empty. */
    const rh = (room - gap * (facts.length - 1)) / Math.max(1, facts.length)
    facts.forEach((fact, i) => drawRow(pen, fact, x, top + i * (rh + gap), w, rh))

    const mark = await picture(art.mark)
    if (mark) {
      const h = 120
      pen.globalAlpha = 0.95
      pen.drawImage(mark, W - pad - 40 - (mark.width / mark.height) * h, H - pad - 44 - h, (mark.width / mark.height) * h, h)
      pen.globalAlpha = 1
    }
  }

  /* The plate, and the address, along the bottom. */
  const plate = nameplate(pen, pad + (wide ? 48 : 40), H - pad - 34, it.year)
  pen.fillStyle = 'rgba(255,255,255,0.5)'
  pen.font = '700 24px Fredoka, system-ui, sans-serif'
  pen.fillText('kobblon.com', pad + (wide ? 48 : 40) + plate + 22, H - pad + 4)
}

/** One picture, loaded, or nothing if it will not come. */
function picture(src: string) {
  return new Promise<HTMLImageElement | null>((done) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => done(img)
    img.onerror = () => done(null)
    img.src = src
  })
}
