import { useEffect, useState } from 'react'

/*
 * Whether this machine has a network at all.
 *
 * `navigator.onLine` is only worth trusting one way round, and happily
 * that is the way round this needs. `false` means the browser has no
 * network interface up, which is a real answer. `true` means only that
 * something is plugged in: a captive portal, a dead router and a
 * tunnel all report `true`, so it is never proof that Kobblon is
 * reachable.
 *
 * So this says "definitely offline" or "no idea", and only the first
 * one is acted on. Anything else is left to `reachable`, which finds
 * out the honest way by failing to fetch.
 */
export function useOnline(): boolean {
  /*
   * Read at the moment of use rather than captured once. The value is
   * decided by the machine and changes under us, and a hook that reads
   * it at import is the oldest bug in this project wearing a new hat.
   */
  const [online, setOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine !== false,
  )

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)

    /*
     * Both events, not just `offline`. Without `online` the page would
     * sit on the offline screen after the wifi came back, waiting for
     * somebody to press Try again, which is the thing the screen is
     * apologising for.
     */
    window.addEventListener('online', up)
    window.addEventListener('offline', down)

    /* In case it changed between the first render and this effect. */
    setOnline(navigator.onLine !== false)

    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  return online
}
