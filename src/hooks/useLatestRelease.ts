/*
 * The Launcher's newest build, asked for rather than written down.
 *
 * Staw: "we'll also upload or update the releases for when we'll have
 * new updates on the launcher soo yeah consider that". So the version
 * is never in the source. A page that says 0.1.13 is a page somebody
 * has to remember to edit, and the one time it is forgotten the site
 * is handing out an old build and saying it is current.
 *
 * It asks GitHub for whichever release is latest and reads the
 * installer out of it. If that fails for any reason the door still
 * works, because the fallback is the releases page itself, which is
 * always right.
 */
import { useEffect, useState } from 'react'

/** Where the Launcher is published. */
export const LAUNCHER_REPO = 'StawWasTaken/kobblon'

/** The releases page. Always correct, so it is what every fallback uses. */
export const LAUNCHER_RELEASES = `https://github.com/${LAUNCHER_REPO}/releases/latest`

export type Release = {
  /** As tagged, with the v removed: "0.1.13". */
  version: string
  /** Straight at the installer. */
  url: string
  /** Megabytes, rounded, for the line under the button. */
  megabytes: number
  /** When it went up. */
  when: string
}

type Asset = { name: string; size: number; browser_download_url: string }

/*
 * Which file a person actually wants.
 *
 * A release carries three things and only one of them is for a human.
 * `launcher.yml` and the `.blockmap` are how the Launcher updates
 * itself, and handing somebody a 342KB blockmap because it sorted
 * first would be a download that does nothing.
 *
 * Matched by what the file IS rather than by its name, because its
 * name carries the version and every release renames it.
 */
function installerIn(assets: Asset[]): Asset | undefined {
  return assets.find((one) => /\.exe$/i.test(one.name) && !/\.blockmap$/i.test(one.name))
}

export function useLatestRelease(): { release: Release | null; asked: boolean } {
  const [release, setRelease] = useState<Release | null>(null)
  const [asked, setAsked] = useState(false)

  useEffect(() => {
    /*
     * The usual trap: the answer can land after this page has gone.
     * `alive` is read at the moment of use rather than captured.
     */
    let alive = true
    const stop = new AbortController()

    void (async () => {
      try {
        const answer = await fetch(
          `https://api.github.com/repos/${LAUNCHER_REPO}/releases/latest`,
          { signal: stop.signal, headers: { Accept: 'application/vnd.github+json' } },
        )
        if (!answer.ok) throw new Error(String(answer.status))
        const body = (await answer.json()) as {
          tag_name?: string
          published_at?: string
          assets?: Asset[]
        }
        const file = installerIn(body.assets ?? [])
        if (!alive) return
        if (file && body.tag_name) {
          setRelease({
            version: body.tag_name.replace(/^v/i, ''),
            url: file.browser_download_url,
            megabytes: Math.round(file.size / 1048576),
            when: body.published_at ?? '',
          })
        }
      } catch {
        /*
         * Rate limited, offline, or GitHub having a moment. Nothing is
         * shown about it: the door falls back to the releases page,
         * which is a working download either way.
         */
      } finally {
        if (alive) setAsked(true)
      }
    })()

    return () => { alive = false; stop.abort() }
  }, [])

  return { release, asked }
}
