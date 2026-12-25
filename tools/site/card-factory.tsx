/**
 * The page `scripts/render-cards.mjs` drives to draw every card.
 *
 * Why a page at all: `drawItemCard` is the site's own drawing, and it
 * needs a canvas, WebGL and the browser's image decoding. Writing a
 * second renderer in Node would be the thing this project keeps being
 * bitten by - two sides building their own version of one idea - and the
 * first time the two disagreed, a card would say one thing and the page
 * it links to another.
 *
 * So the real drawing runs in a real browser and the script just asks it.
 *
 * It mounts nothing. No provider, no router, no page around it: the
 * script loads this and calls `window.makeCard`.
 */
/*
 * Set before the drawing is imported, because `SIDE` is read once when
 * the module loads. Setting it afterwards would be this project's
 * oldest trap: a value captured before the thing that decides it exists.
 */
;(globalThis as { KOB_CARD_SIDE?: number }).KOB_CARD_SIDE = 1536

const { drawItemCard } = await import('@/lib/portrait')

type Ask = Parameters<typeof drawItemCard>[0]

async function asBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  let binary = ''
  const bytes = new Uint8Array(buffer)
  /* In chunks: one spread of a 300 KB array is an argument list long
     enough to throw. */
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  }
  return btoa(binary)
}

declare global {
  interface Window {
    makeCard: (item: Ask) => Promise<string | null>
    factoryReady: boolean
  }
}

/**
 * Down to the size a card is actually served at.
 *
 * The drawing is asked for at 1536 and kept at 512, so nine drawn
 * pixels land in each one that ships. That is the antialiasing the
 * software GL on the build machine will not do for us, done by hand and
 * on any machine: `antialias: true` is honoured by a real GPU and
 * quietly ignored here, which is why the first batch of baked cards had
 * stair-stepped shoulders.
 *
 * `imageSmoothingQuality: 'high'` so the shrink is a real filter rather
 * than dropping eight pixels in nine.
 */
async function shrink(blob: Blob, to: number): Promise<Blob> {
  const big = await createImageBitmap(blob)
  const small = document.createElement('canvas')
  small.width = to
  small.height = to
  const brush = small.getContext('2d')!
  brush.imageSmoothingEnabled = true
  brush.imageSmoothingQuality = 'high'
  brush.drawImage(big, 0, 0, to, to)
  big.close()
  return new Promise((done) => small.toBlob((out) => done(out!), 'image/png'))
}

window.makeCard = async (item) => {
  const blob = await drawItemCard(item)
  return blob ? asBase64(await shrink(blob, 512)) : null
}

window.factoryReady = true
document.getElementById('say')!.textContent = 'Ready. Waiting for cards.'
