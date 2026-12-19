import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  faArrowLeft, faArrowRight, faVolumeHigh, faVolumeXmark,
  faCalendarDay, faEarthAmericas, faHammer, faBoxOpen, faUserGroup,
  faFlagCheckered, faCopy, faDownload, faCheck, faXmark,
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
import { myBrixback, type Brixback } from '@/lib/api'
import { brixback as art } from '@/lib/brixback'
import { PixelWaves } from '@/components/brixback/PixelWaves'
import { PersonFigure } from '@/components/avatar/PersonFigure'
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

  const slides = useMemo(() => (year.data ? slidesOf(year.data) : []), [year.data])
  const started = at >= 0

  /*
   * The theme starts on the press that starts the thing, never before.
   * A browser refuses sound until somebody has asked for something, and
   * "Start it" is that ask. `startSound` covers the refusal anyway: it
   * waits for the next press rather than leaving a silent page that was
   * meant to have music.
   */
  useEffect(() => {
    if (!started) return
    const audio = new Audio(art.theme)
    audio.loop = true
    audio.volume = 0.5
    sound.current = audio
    const stop = startSound(audio)
    return () => { stop(); audio.pause(); sound.current = null }
  }, [started])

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
          <img src={art.wordmark} alt="Kobblon" className="h-16 w-auto sm:h-24" draggable={false} />
          <p className="-mt-1 font-display text-5xl font-extrabold tracking-tight sm:text-7xl">
            Brixback <Gradient>{year.data.year}</Gradient>
          </p>
          <p className="mt-4 max-w-[34ch] text-sm text-white/65 sm:text-base">
            Everything you did this year, in about a minute. Sound on!
          </p>
          <Button variant="shine" size="lg" className="mt-9" onClick={() => setAt(0)}>
            Start it
          </Button>
        </div>
      </Room>
    )
  }

  const here = slides[Math.min(at, slides.length - 1)]
  const last = at >= slides.length - 1

  return (
    <Room>
      <Corner
        loud={loud}
        onSound={() => setLoud((on) => !on)}
        onClose={leave}
      />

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
function Room({ children }: { children: React.ReactNode }) {
  return (
    <main className="fixed inset-0 z-50 grid place-items-center overflow-y-auto overflow-x-hidden bg-[#05060a] px-5 py-16 text-white">
      {/*
        * Staw's wave field, in big pixels. It replaced the particle
        * picture here: "the brixback background u can keep it only for
        * the card in the homepage while its an animated black/green &
        * blue & purple background". The picture is still the card on
        * the homepage and nowhere else.
        */}
      <PixelWaves />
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
        <img src={art.mark} alt="" className="h-32 w-auto sm:h-44" draggable={false} />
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
              <img src={art.brix} alt="" className="h-28 w-auto sm:h-36" draggable={false} />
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
              <img src={art.brix} alt="" className="h-28 w-auto sm:h-36" draggable={false} />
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
          {facts.map(([label, value], i) => (
            <div key={label} style={{ animationDelay: `${260 + i * 90}ms` }} className="kob-bb-rise">
              <p className="text-sm font-bold text-white/60">{label}</p>
              <p className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">
                <Gradient stroke="0.045em">{value}</Gradient>
              </p>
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

/** The rows the summary and the shared picture both show, in one place. */
function summaryFacts(it: Brixback): [string, string][] {
  const made = it.worlds_published + it.flicks_posted + it.media_kept + it.stickers_drawn
  const out: [string, string][] = []
  if (it.days_on) out.push(['Days in a World', formatCount(it.days_on)])
  if (it.worlds_played) out.push(['Worlds played', formatCount(it.worlds_played)])
  if (it.top_world_name) out.push(['Your World', it.top_world_name])
  if (made) out.push(['Things made', formatCount(made)])
  if (it.items_got) out.push(['Things collected', formatCount(it.items_got)])
  if (it.friends_made) out.push(['New friends', formatCount(it.friends_made)])
  if (it.reactions_given) out.push(['Reactions left', formatCount(it.reactions_given)])
  if (it.brix_from_dailies) out.push([currency.plural, formatCount(it.brix_from_dailies)])
  return out
}

/**
 * The card you send somebody.
 *
 * Drawn on a canvas rather than photographed off the page: a picture
 * made from the numbers is the same picture on every machine, and it
 * does not need a library to turn HTML into pixels. Copy puts it on
 * the clipboard where a browser allows that, and Save always works.
 */
function Share({ it }: { it: Brixback }) {
  const toast = useToast()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [done, setDone] = useState(false)

  useEffect(() => { void drawCard(canvas.current, it) }, [it])

  const copy = async () => {
    const box = canvas.current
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
    const box = canvas.current
    if (!box) return
    const link = document.createElement('a')
    link.download = `brixback-${it.year}.png`
    link.href = box.toDataURL('image/png')
    link.click()
  }

  return (
    <div className="flex w-full flex-col items-center">
      <Label icon={faFlagCheckered}>Your Brixback</Label>
      <p className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
        <Gradient>Share it</Gradient>
      </p>
      <p className="mt-3 max-w-[34ch] text-center text-sm text-white/65">
        One picture of your year. Copy it, or save it and put it anywhere.
      </p>

      <canvas
        ref={canvas}
        width={900}
        height={1200}
        className="mt-7 w-full max-w-[17rem] animate-pop-in rounded-2xl border-2 border-white/15 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)]"
      />

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button variant="shine" icon={done ? faCheck : faCopy} onClick={() => void copy()}>
          {done ? 'Copied!' : 'Copy the picture'}
        </Button>
        <Button variant="shine" icon={faDownload} onClick={save}>Save it</Button>
        <Button variant="shine" to="/home">Back to Kobblon</Button>
      </div>
    </div>
  )
}

/** The shared picture, drawn by hand so it is the same everywhere. */
async function drawCard(box: HTMLCanvasElement | null, it: Brixback) {
  if (!box) return
  const pen = box.getContext('2d')
  if (!pen) return
  const W = box.width
  const H = box.height

  pen.fillStyle = '#07080c'
  pen.fillRect(0, 0, W, H)

  /* The year's colours across the top, fading out. */
  const wash = pen.createLinearGradient(0, 0, W, H * 0.55)
  wash.addColorStop(0, '#b981ff')
  wash.addColorStop(0.35, '#abfff9')
  wash.addColorStop(0.7, '#abff85')
  wash.addColorStop(1, '#f5ff8b')
  pen.globalAlpha = 0.16
  pen.fillStyle = wash
  pen.fillRect(0, 0, W, H)
  pen.globalAlpha = 1

  /* The same dot halftone the screens wear. */
  pen.fillStyle = 'rgba(255,255,255,0.08)'
  for (let y = 0; y < H; y += 14) {
    for (let x = 0; x < W; x += 14) pen.fillRect(x, y, 2, 2)
  }

  const wordmark = await picture(art.wordmark)
  if (wordmark) {
    const w = 420
    pen.drawImage(wordmark, 64, 70, w, (wordmark.height / wordmark.width) * w)
  }

  pen.fillStyle = '#ffffff'
  pen.font = '800 86px "bd-gravel-vf", system-ui, sans-serif'
  pen.fillText(`Brixback ${it.year}`, 64, 270)

  /* Eight at most, and the step is what keeps the last one off the
     footer: nine rows at a hundred apiece ran "kobblon.com" straight
     through the bottom number. */
  const rows = summaryFacts(it).slice(0, 8)
  let y = 372
  for (const [label, value] of rows) {
    pen.fillStyle = 'rgba(255,255,255,0.55)'
    pen.font = '700 26px Fredoka, system-ui, sans-serif'
    pen.fillText(label.toUpperCase(), 64, y)

    const paint = pen.createLinearGradient(64, y, W - 64, y + 40)
    paint.addColorStop(0, '#b981ff')
    paint.addColorStop(0.4, '#abfff9')
    paint.addColorStop(0.75, '#abff85')
    paint.addColorStop(1, '#f5ff8b')
    pen.fillStyle = paint
    pen.font = '800 54px "bd-gravel-vf", system-ui, sans-serif'
    pen.fillText(String(value), 64, y + 58)
    y += 92
  }

  const mark = await picture(art.mark)
  if (mark) {
    const h = 170
    pen.globalAlpha = 0.9
    pen.drawImage(mark, W - 64 - (mark.width / mark.height) * h, H - 70 - h, (mark.width / mark.height) * h, h)
    pen.globalAlpha = 1
  }

  pen.fillStyle = 'rgba(255,255,255,0.45)'
  pen.font = '700 26px Fredoka, system-ui, sans-serif'
  pen.fillText('kobblon.com', 64, H - 70)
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
