import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'

/**
 * The room Brixback happens in: a wave field, drawn in big fat pixels.
 *
 * Staw: "the brixback background ... an animated black/green & blue &
 * purple background (same colours as from the logo & the button but in
 * darker) and i want it to be pixelated and aNimated, but like not the
 * usual pixel animation of kobblon, something even better with more
 * animation, like waves".
 *
 * So it is not the dot grid and not a looping sprite. Four sine waves
 * crossing each other make a height field, the height picks a colour off
 * a dark ramp, and the whole thing is drawn into a canvas about a
 * hundred cells wide and blown up by the browser with
 * `image-rendering: pixelated`. Every pixel is a real pixel being
 * scaled, which is why the edges are hard: a CSS gradient blurred into
 * squares never looks like this.
 *
 * **The buffer is tiny on purpose.** Roughly 120x70 cells is about eight
 * thousand of them, so a frame is eight thousand writes into one
 * `ImageData` and a single `putImageData`. Drawing a rectangle per cell
 * at screen size is the same picture and about forty times the work, on
 * a page that is already playing music.
 *
 * It stops dead under `prefers-reduced-motion`: one frame, drawn, and no
 * loop. A full-screen wave is exactly what that setting is for.
 *
 * **It listens.** Staw: "it would be cool to use a sound animation in a
 * background sometimes that matches the theme song of brixback". The
 * page hands it a box holding how loud the track is right now, read
 * once a frame, and the waves get taller and brighter on a beat. The
 * box is a ref rather than a prop value on purpose: a number in state
 * would re-render the component sixty times a second to draw a canvas
 * that never needed re-rendering.
 */

/* Darker than the wordmark, which is the whole brief. Purple, blue,
   teal and green out of the year's own four, taken down until they are
   something to read words over. */
const RAMP: [number, number, number][] = [
  [6, 7, 12],
  [14, 11, 38],
  [30, 16, 78],
  [46, 20, 108],
  [34, 38, 130],
  [20, 68, 136],
  [16, 112, 144],
  [16, 118, 98],
  [24, 138, 74],
  [52, 170, 92],
  [96, 196, 118],
]

/** How many bands the ramp is cut into. Fewer bands, more poster. */
const BANDS = 14

/** A 4x4 ordered dither, so two bands meet in a chequer rather than a line. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

function rampAt(t: number): [number, number, number] {
  const n = RAMP.length - 1
  const at = Math.max(0, Math.min(n, t * n))
  const i = Math.floor(at)
  const j = Math.min(n, i + 1)
  const f = at - i
  return [
    RAMP[i][0] + (RAMP[j][0] - RAMP[i][0]) * f,
    RAMP[i][1] + (RAMP[j][1] - RAMP[i][1]) * f,
    RAMP[i][2] + (RAMP[j][2] - RAMP[i][2]) * f,
  ]
}

export function PixelWaves({ className, energy }: {
  className?: string
  /** How loud the music is, nought to one. Read every frame. */
  energy?: React.RefObject<number>
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  /* Read through a ref so the effect never restarts when the page
     swaps the box, and so a frame reads the number of the moment
     rather than the one captured when the loop was set up. */
  const loud = useRef(energy)
  loud.current = energy

  useEffect(() => {
    const box = canvas.current
    if (!box) return
    const pen = box.getContext('2d', { alpha: false })
    if (!pen) return

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    /* The cell grid, sized off the window's shape so the waves are not
       stretched on a wide screen. Width is fixed, height follows. */
    const COLS = 86
    let rows = 72
    let image = pen.createImageData(COLS, rows)

    const shape = () => {
      const ratio = window.innerHeight / Math.max(1, window.innerWidth)
      rows = Math.max(30, Math.min(120, Math.round(COLS * ratio)))
      box.width = COLS
      box.height = rows
      image = pen.createImageData(COLS, rows)
    }
    shape()

    let frame = 0
    let last = 0
    let beat = 0

    const draw = (time: number) => {
      /* Thirty frames a second. A wave field does not need sixty and
         this page is also decoding audio. */
      if (time - last < 33) { frame = requestAnimationFrame(draw); return }
      last = time

      const t = time / 1000
      /* Smoothed, because an analyser's reading jumps about and a
         background that flickers on every snare is unreadable. */
      const want = loud.current?.current ?? 0
      beat += (want - beat) * 0.18
      const data = image.data
      const midX = COLS / 2
      const midY = rows / 2

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < COLS; x++) {
          const dx = x - midX
          const dy = (y - midY) * 1.4
          const away = Math.sqrt(dx * dx + dy * dy)

          /* Four waves, none of them a multiple of another, so the
             pattern never visibly repeats inside a sitting. */
          /* One wave running across the whole field decides the shape,
             and three smaller ones break it up, so it reads as water
             rather than as plasma. */
          let h =
            Math.sin((x * 0.11 + y * 0.055) - t * 0.9) * 1.6 +
            Math.sin(y * 0.19 - t * 0.55) * 0.8 +
            Math.sin((x - y) * 0.07 + t * 0.62) * 0.7 +
            Math.sin(away * 0.17 - t * 1.25) * 0.8 +
            /* The music, as one more wave running out of the middle.
               Silent, this term is nothing and the field is what it
               always was. */
            Math.sin(away * 0.26 - t * 3.1) * beat * 1.8

          /* Nought to one, then banded. The band is what makes it read
             as pixel art rather than as a blurry gradient in squares. */
          h = (h + 3.9) / 7.8
          const dither = (BAYER[y & 3][x & 3] / 16 - 0.5) / BANDS
          const step = Math.max(0, Math.min(1, Math.round((h + dither) * BANDS) / BANDS))

          /* The middle is darkest: the words live there. */
          /* The middle sits back so the words win, but not so far
             that the field stops moving where somebody is looking. */
          const dim = (0.78 + 0.22 * Math.min(1, away / (COLS * 0.44))) * (1 + beat * 0.45)
          const [r, g, b] = rampAt(Math.min(1, step * dim))

          const i = (y * COLS + x) * 4
          data[i] = r
          data[i + 1] = g
          data[i + 2] = b
          data[i + 3] = 255
        }
      }

      pen.putImageData(image, 0, 0)
      if (!still) frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)

    const onResize = () => { shape(); last = 0 }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
      style={{ imageRendering: 'pixelated' }}
    />
  )
}
