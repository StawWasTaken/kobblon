import { asset } from '@/lib/asset'

/**
 * Brixback: the year, looked back at.
 *
 * Staw's own word, from Brix and playback. The art and the music live
 * under `public/brixback/<year>/`, a folder per year, because the whole
 * point of the thing is that it comes back - and a 2027 with 2026's
 * wordmark in it would be the one mistake everybody notices.
 *
 * Named here rather than written into a page, so the year moves in one
 * place.
 */
export const BRIXBACK_YEAR = 2026

const art = (file: string) => asset(`/brixback/${BRIXBACK_YEAR}/${file}`)

export const brixback = {
  year: BRIXBACK_YEAR,
  /** The K, in the year's gradient. */
  mark: art('mark.png'),
  /** "kobblon", in the year's gradient. */
  wordmark: art('wordmark.png'),
  /** A Brix, in the year's gradient. */
  brix: art('brix.png'),
  /** The particle cloud the whole thing happens in front of. */
  background: art('background.png'),
  /** What plays over it. Staw's own track. */
  theme: art('theme.mp3'),
}
