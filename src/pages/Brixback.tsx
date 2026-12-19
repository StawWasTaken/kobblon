import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  faArrowLeft, faArrowRight, faVolumeHigh, faVolumeXmark,
  faCalendarDay, faEarthAmericas, faHammer, faBoxOpen, faUserGroup,
  faFlagCheckered, faCopy, faDownload, faCheck,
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
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  if (!profile) {
    return (
      <Room>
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
        <div className="flex animate-pop-in flex-col items-center text-center">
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
      <button
        type="button"
        onClick={() => setLoud((on) => !on)}
        aria-label={loud ? 'Turn the music off' : 'Turn the music on'}
        className="fixed right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-xl border-2 border-white/15 bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/70"
      >
        <Glyph icon={loud ? faVolumeHigh : faVolumeXmark} />
      </button>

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
 * The room every screen happens in.
 *
 * Three layers, none of them loud: the year's colours as one enormous
 * soft light, a halftone of dots over it, and a vignette so the corners
 * sit back. Checkpoint's background is a dot grid and that is the part
 * worth taking - it gives the black somewhere to be rather than being
 * a hole.
 *
 * Staw has a particle background coming. It drops in here, over the
 * light and under the dots, when it arrives.
 */
function Room({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-ink-deep px-5 py-16 text-white">
      {/*
        * Staw's own particle cloud, breathing very slowly.
        *
        * Covering, and blurred a touch: it is a wide picture and the
        * screens are read over it, so it is scenery rather than
        * something to look at. The soft light under it stays - the
        * picture is mostly black and the light is what keeps the
        * corners from being a hole.
        */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[55rem] w-[55rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.16] blur-[130px]"
        style={{ background: 'conic-gradient(from 210deg, #b981ff, #abfff9, #abff85, #f5ff8b, #b981ff)' }}
      />
      <img
        src={art.background}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="kob-drift pointer-events-none absolute inset-0 h-full w-full select-none object-cover opacity-60"
      />
      {/*
        * A scrim, or the words lose.
        *
        * The cloud is brightest through the middle, which is exactly
        * where a sentence sits. Darkened from both edges and from the
        * bottom, so the picture still reads as the room and the
        * numbers still read as numbers.
        */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_15%,rgba(5,6,10,0.72)_100%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink-deep to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.17]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.55) 1px, transparent 1px)',
          backgroundSize: '7px 7px',
          maskImage: 'radial-gradient(70% 60% at 50% 45%, #000 40%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(70% 60% at 50% 45%, #000 40%, transparent 100%)',
        }}
      />
      <div className="relative z-10 flex w-full max-w-5xl flex-col items-center">{children}</div>
    </main>
  )
}

/** Anything in the year's four colours. */
function Gradient({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn('bg-clip-text text-transparent', className)}
      style={{ backgroundImage: 'linear-gradient(100deg, #b981ff, #abfff9, #abff85, #f5ff8b)' }}
    >
      {children}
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

/** The number itself, as big as the screen will take. */
function Huge({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 font-display text-[4.5rem] font-extrabold leading-[0.9] tabular-nums tracking-tight sm:text-[7rem]">
      <Gradient>{children}</Gradient>
    </p>
  )
}

/**
 * One screen: words on one side, something to look at on the other.
 *
 * `flip` puts the picture first, and the slides alternate it, so a run
 * of them has a rhythm instead of being one column repeated.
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
      <div className={cn('animate-slide-up', flip && 'lg:order-2')}>
        <Label icon={icon}>{label}</Label>
        {number !== undefined && <Huge>{number}</Huge>}
        <p className="mt-5 max-w-[30ch] text-base leading-snug text-white/75 sm:text-xl">
          {says}
        </p>
      </div>
      {!!aside && (
        <div className={cn('flex animate-pop-in justify-center', flip && 'lg:order-1')}>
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

/** Everything at once, the way Checkpoint ends. */
function Summary({ it }: { it: Brixback }) {
  const facts = summaryFacts(it)
  return (
    <div className="w-full">
      <Label icon={faFlagCheckered}>Your Brixback</Label>
      <p className="font-display text-5xl font-extrabold tracking-tight sm:text-7xl">
        <Gradient>{it.year}</Gradient>
      </p>

      <div className="mt-8 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {facts.map(([label, value], i) => (
          <div key={label} style={{ animationDelay: `${i * 60}ms` }} className="animate-slide-up">
            <p className="text-sm font-bold text-white/55">{label}</p>
            <p className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">
              <Gradient>{value}</Gradient>
            </p>
          </div>
        ))}
      </div>
    </div>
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
