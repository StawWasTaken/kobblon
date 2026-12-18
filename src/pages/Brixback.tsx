import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faArrowLeft, faArrowRight, faVolumeHigh, faVolumeXmark,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { LoadingMark } from '@/components/ui/Loading'
import { EmptyState } from '@/components/ui/States'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import { myBrixback, type Brixback } from '@/lib/api'
import { brixback as art } from '@/lib/brixback'
import { startSound } from '@/lib/sound'
import { formatCount } from '@/lib/format'
import { currency } from '@/lib/currency'
import { worldLink } from '@/lib/links'
import { cn } from '@/lib/cn'

/**
 * Brixback: your year on Kobblon, one fact at a time.
 *
 * Staw's idea and Staw's name: "i wanna make a sort of kobblon
 * wrap/checkpoint or whatever, like roblox replay, discord checkpoint,
 * spotifty wrap". Full screen slides, his theme playing over them, and
 * his gradient art.
 *
 * **A slide only exists where the number does.** Somebody who made
 * nothing is not shown a screen saying they made nothing, and nothing
 * here is estimated or padded - `docs/vision.md` says no fake numbers,
 * and a year in review is where a platform is most tempted to break
 * that. The server counts; this draws.
 *
 * The buttons are the `shine` variant, kept in storage since round 550
 * for exactly this. Its ring is the same four colours as the art.
 */
export default function Brixback() {
  useTitle('Brixback')
  const { profile } = useAuth()
  const year = useAsync(async () => (profile ? myBrixback() : null), [profile?.id])
  const [at, setAt] = useState(-1)
  const [loud, setLoud] = useState(true)
  const sound = useRef<HTMLAudioElement | null>(null)

  const slides = useMemo(() => (year.data ? slidesOf(year.data) : []), [year.data])

  /*
   * The theme starts on the press that starts the thing, never before.
   *
   * A browser refuses sound until somebody has asked for something, and
   * "Start" is that ask. `startSound` also covers the case where the
   * refusal comes anyway: it waits for the next press rather than
   * leaving a silent page that was meant to have music.
   */
  useEffect(() => {
    if (at < 0) return
    const audio = new Audio(art.theme)
    audio.loop = true
    audio.volume = 0.55
    sound.current = audio
    const stop = startSound(audio)
    return () => {
      stop()
      audio.pause()
      sound.current = null
    }
  }, [at < 0])

  useEffect(() => {
    if (sound.current) sound.current.volume = loud ? 0.55 : 0
  }, [loud])

  /* Arrows and space, because a thing that is one press at a time
     should be one key at a time as well. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); setAt((n) => Math.min(slides.length - 1, n + 1)) }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setAt((n) => Math.max(0, n - 1)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [slides.length])

  if (!profile) {
    return (
      <Shell>
        <EmptyState
          mood="letsgo"
          title="Sign in for your Brixback!"
          body="It is your year on Kobblon, and it needs to know whose year it is."
          action={<Button variant="shine" to="/login">Sign in</Button>}
        />
      </Shell>
    )
  }

  if (year.loading) return <Shell><LoadingMark /></Shell>

  if (!year.data) {
    return (
      <Shell>
        <EmptyState
          mood="noResults"
          title="Nothing to look back on yet!"
          body="Play a World, make something, say hello to somebody. Come back after that."
          action={<Button variant="shine" to="/discover">Go and find a World</Button>}
        />
      </Shell>
    )
  }

  /* The opening screen, before anything has been pressed. */
  if (at < 0) {
    return (
      <Shell>
        <img src={art.wordmark} alt="Kobblon" className="h-14 w-auto sm:h-20" draggable={false} />
        <p className="mt-1 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
          Brixback {year.data.year}
        </p>
        <p className="mt-3 max-w-[32ch] text-center text-sm text-white/70">
          Your year on Kobblon. Turn the sound up!
        </p>
        <Button variant="shine" size="lg" className="mt-8" onClick={() => setAt(0)}>
          Start it
        </Button>
      </Shell>
    )
  }

  const here = slides[Math.min(at, slides.length - 1)]
  const last = at >= slides.length - 1

  return (
    <Shell>
      {/* The sound, where somebody can reach it without leaving. */}
      <button
        type="button"
        onClick={() => setLoud((on) => !on)}
        aria-label={loud ? 'Turn the music off' : 'Turn the music on'}
        /* `fixed`, not `absolute`. Shell's inner column is `relative`,
           so an absolute corner is that column's corner - which floats
           in the middle of the screen, where this landed the first
           time. */
        className="fixed right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-xl border-2 border-white/15 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/60"
      >
        <Glyph icon={loud ? faVolumeHigh : faVolumeXmark} />
      </button>

      <div key={at} className="flex w-full animate-pop-in flex-col items-center">
        {here.art}
        <p className="mt-6 max-w-[26ch] text-center font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          {here.headline}
        </p>
        {!!here.under && (
          <p className="mt-3 max-w-[34ch] text-center text-sm leading-snug text-white/70 sm:text-base">
            {here.under}
          </p>
        )}
      </div>

      <div className="mt-10 flex items-center gap-3">
        {at > 0 && (
          <Button variant="shine" onClick={() => setAt((n) => n - 1)} icon={faArrowLeft}>
            Back
          </Button>
        )}
        {last ? (
          <Button variant="shine" to="/home">Back to Kobblon</Button>
        ) : (
          <Button variant="shine" onClick={() => setAt((n) => n + 1)} iconRight={faArrowRight}>
            Next
          </Button>
        )}
      </div>

      {/* Where you are, as the dots a story has. */}
      <div className="mt-6 flex gap-1.5">
        {slides.map((one, i) => (
          <span
            key={one.key}
            aria-hidden="true"
            className={cn(
              'h-1.5 w-1.5 rounded-full transition-colors',
              i === at ? 'bg-white' : 'bg-white/25',
            )}
          />
        ))}
      </div>
    </Shell>
  )
}

/** The dark room all of it happens in. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-ink-deep px-5 py-10 text-white">
      {/*
        * The year's own colours, once, behind everything. Soft and very
        * large: the slides carry the gradient properly in the art and the
        * buttons, and a second loud one behind the words would make both
        * unreadable.
        */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 h-[42rem] w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-[120px]"
        style={{ background: 'conic-gradient(from 210deg, #b981ff, #abfff9, #abff85, #f5ff8b, #b981ff)' }}
      />
      <div className="relative flex w-full max-w-xl flex-col items-center">{children}</div>
    </main>
  )
}

type Slide = { key: string; art: React.ReactNode; headline: React.ReactNode; under?: React.ReactNode }

/** A big number in the year's gradient, which is most of what a slide is. */
function Big({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="bg-clip-text font-display text-6xl font-extrabold tabular-nums text-transparent sm:text-8xl"
      style={{ backgroundImage: 'linear-gradient(100deg, #b981ff, #abfff9, #abff85, #f5ff8b)' }}
    >
      {children}
    </span>
  )
}

/**
 * Which slides this person gets.
 *
 * Built from the numbers rather than fixed, so nobody is shown a screen
 * about the nothing they did. A year with no Worlds in it skips the
 * Worlds slide entirely instead of saying nought.
 */
function slidesOf(it: Brixback): Slide[] {
  const made = it.worlds_published + it.flicks_posted + it.media_kept + it.stickers_drawn
  const kept = it.items_got + it.badges_won
  const people = it.friends_made + it.wall_posts + it.forum_posts + it.reactions_given
  const out: Slide[] = []

  out.push({
    key: 'hello',
    art: <img src={art.mark} alt="" className="h-28 w-auto sm:h-36" draggable={false} />,
    headline: <>Here is your {it.year}.</>,
    under: <>On Kobblon since {new Date(it.joined_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}.</>,
  })

  if (it.days_on > 0) {
    out.push({
      key: 'days',
      art: <Big>{formatCount(it.days_on)}</Big>,
      headline: it.days_on === 1 ? <>One day in a World.</> : <>Days you were in a World.</>,
      under: it.worlds_played > 0
        ? <>Across {formatCount(it.worlds_played)} {it.worlds_played === 1 ? 'World' : 'different Worlds'}.</>
        : undefined,
    })
  }

  if (it.top_world_name && it.top_world_days) {
    out.push({
      key: 'top',
      art: it.top_world_emblem
        ? <img src={it.top_world_emblem} alt="" className="h-28 w-28 rounded-2xl border-2 border-white/15 object-cover sm:h-36 sm:w-36" draggable={false} />
        : <Big>{formatCount(it.top_world_days)}</Big>,
      headline: <>{it.top_world_name} was your place.</>,
      under: (
        <>
          You were in it on {formatCount(it.top_world_days)} {it.top_world_days === 1 ? 'day' : 'days'}.{' '}
          {!!it.top_world_content_id && (
            <Link
              to={worldLink({ content_id: it.top_world_content_id, name: it.top_world_name })}
              className="font-bold text-link hover:underline"
            >
              Go back!
            </Link>
          )}
        </>
      ),
    })
  }

  if (made > 0) {
    out.push({
      key: 'made',
      art: <Big>{formatCount(made)}</Big>,
      headline: <>Things you made.</>,
      under: [
        it.worlds_published && `${formatCount(it.worlds_published)} ${it.worlds_published === 1 ? 'World' : 'Worlds'} published`,
        it.flicks_posted && `${formatCount(it.flicks_posted)} ${it.flicks_posted === 1 ? 'flick' : 'flicks'}`,
        it.media_kept && `${formatCount(it.media_kept)} kept out of a World`,
        it.stickers_drawn && `${formatCount(it.stickers_drawn)} ${it.stickers_drawn === 1 ? 'sticker' : 'stickers'}`,
      ].filter(Boolean).join(' · '),
    })
  }

  if (kept > 0) {
    out.push({
      key: 'kept',
      art: <img src={art.brix} alt="" className="h-24 w-auto sm:h-32" draggable={false} />,
      headline: <>Your collection grew.</>,
      under: [
        it.items_got && `${formatCount(it.items_got)} ${it.items_got === 1 ? 'thing' : 'things'} for your avatar`,
        it.badges_won && `${formatCount(it.badges_won)} ${it.badges_won === 1 ? 'badge' : 'badges'} won`,
      ].filter(Boolean).join(' · '),
    })
  }

  if (people > 0) {
    out.push({
      key: 'people',
      art: <Big>{formatCount(it.friends_made || people)}</Big>,
      headline: it.friends_made > 0
        ? <>{it.friends_made === 1 ? 'One new friend.' : 'New friends this year.'}</>
        : <>You were about.</>,
      under: [
        it.wall_posts && `${formatCount(it.wall_posts)} wall ${it.wall_posts === 1 ? 'post' : 'posts'}`,
        it.forum_posts && `${formatCount(it.forum_posts)} on the forum`,
        it.reactions_given && `${formatCount(it.reactions_given)} ${it.reactions_given === 1 ? 'reaction' : 'reactions'} left`,
      ].filter(Boolean).join(' · '),
    })
  }

  if (it.dailies_claimed > 0) {
    out.push({
      key: 'brix',
      art: <Big>{formatCount(it.brix_from_dailies)}</Big>,
      headline: <>{currency.plural} just for turning up.</>,
      under: <>You claimed the daily on {formatCount(it.dailies_claimed)} {it.dailies_claimed === 1 ? 'day' : 'days'}.</>,
    })
  }

  out.push({
    key: 'bye',
    art: <img src={art.wordmark} alt="Kobblon" className="h-12 w-auto sm:h-16" draggable={false} />,
    headline: <>See you in {it.year + 1}!</>,
    under: <>Thanks for building with us.</>,
  })

  return out
}
