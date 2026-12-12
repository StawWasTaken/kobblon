/*
 * Starting a sound a browser will not let you start yet.
 *
 * Staw: "theres a bug that when u arrive on flicks even tho the sound
 * isnt muted the audios dont start". It is not quite a bug in our code
 * and it is absolutely a bug in the experience: a browser refuses to
 * play audio until the person has interacted with the page at all, and
 * `play()` comes back as a rejected promise rather than an error
 * anybody sees. The first version swallowed that rejection, which is
 * why the page sat there silently with the volume showing full.
 *
 * Scrolling does not count as interacting - Chrome wants a press or a
 * key. So the fix is not to try harder up front; it is to **remember
 * that we wanted to play, and start the moment anything is touched.**
 *
 * Why this is a module and not four lines inside the component: the
 * listener has to be taken off again when the flick changes or the page
 * is left, or an audio element nobody can see any more starts playing
 * on the next click. That is the second trap in `CLAUDE.md` wearing a
 * different coat - a guard that exists, is checked, and watches the
 * wrong event - so the cancel is handed back rather than hoped for.
 */

const WAKERS = ['pointerdown', 'keydown', 'touchstart'] as const

/**
 * Play it, or play it the moment the person touches anything.
 *
 * Returns a function that calls the whole thing off: it both pauses
 * what started and takes the waiting listener away.
 */
export function startSound(audio: HTMLAudioElement): () => void {
  let wanted = true

  const stopWaiting = () => {
    for (const event of WAKERS) document.removeEventListener(event, wake)
  }

  function wake() {
    stopWaiting()
    if (!wanted) return
    void audio.play().catch(() => {})
  }

  void audio.play().catch(() => {
    /* Refused, which is the normal answer before anybody has touched
       the page. Wait for them to. */
    if (!wanted) return
    for (const event of WAKERS) {
      document.addEventListener(event, wake, { once: true, passive: true })
    }
  })

  return () => {
    wanted = false
    stopWaiting()
    audio.pause()
  }
}
