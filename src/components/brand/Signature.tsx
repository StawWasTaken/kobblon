import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { cn } from '@/lib/cn'
import { asset } from '@/lib/asset'

/**
 * Staw's signature, signing itself.
 *
 * It used to be a still PNG that this component wiped in from the left
 * with a clip-path, which was a stand-in for the real thing: a wipe
 * reveals a finished signature left to right, and a hand does not write
 * that way. There is a real animation now, so the drawing does the work
 * and the component only decides when it starts.
 *
 * It starts when it is looked at, not when the page loads, because the
 * signature is at the bottom of the Landing page: a gif that has played
 * itself out above the fold is a still by the time anybody reaches it.
 * Mounting the image on the first intersection is what makes it play
 * then, since a gif begins at its first frame when it is loaded.
 *
 * Asked for less motion, the still is drawn instead. And if the file is
 * missing nothing renders, rather than a made-up signature standing in
 * for a real one.
 */
const MOVING = '/brand/signature-animation.gif'
const STILL = '/brand/staw-signature.png'

export function Signature({ className }: { className?: string }) {
  const reduced = useReducedMotion()
  const want = reduced ? STILL : MOVING

  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [seen, setSeen] = useState(false)
  /*
   * Bumped on a click, and spliced into the URL as a query, which is how
   * a gif is played again.
   *
   * Two things were needed and the first draft only had one. A new
   * element is necessary, because the frames live in the file and
   * nothing can rewind them - that is the `key`. But a new element
   * pointing at a URL the browser already holds draws the image it
   * already has, finished, so the key alone did nothing: Staw clicked it
   * and it sat there. A query the browser has not seen is a different
   * resource, so it is decoded again and starts at frame one. The
   * fragment the first version used is not: a fragment never reaches the
   * cache key.
   */
  const [play, setPlay] = useState(0)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setState('loading')
    const picture = new Image()
    picture.src = asset(want)
    picture.onload = () => setState('ready')
    picture.onerror = () => setState('missing')
  }, [want])

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (reduced) {
      setSeen(true)
      return
    }
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSeen(true)
        watch.disconnect()
      }
    }, { threshold: 0.4 })
    watch.observe(node)
    return () => watch.disconnect()
  }, [reduced])

  if (state === 'missing') return null

  return (
    <div ref={ref} className={cn('min-h-[5rem]', className)}>
      {seen && state === 'ready' && (
        /* A button, not a bare image: it does something when it is
           pressed, so it has to be reachable by a keyboard too. */
        <button
          type="button"
          onClick={() => setPlay((n) => n + 1)}
          aria-label="Play Staw's signature again"
          className="cursor-pointer"
        >
          <img
            key={play}
            src={`${asset(want)}${play ? `?replay=${play}` : ''}`}
            alt="Staw"
            className="h-20 w-auto select-none"
          />
        </button>
      )}
    </div>
  )
}
