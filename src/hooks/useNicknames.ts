import { useEffect, useState } from 'react'
import { myFriendNicknames, setFriendNickname } from '@/lib/api'

/**
 * The names only you call people, held for the tab.
 *
 * Staw: a nickname "calls ur friend like that everywhere you are with
 * them instead of their displayname but only you sees this". So it has to
 * be in hand wherever a name is drawn - a friends list, a chat row, a
 * party roster, their profile - and asking per name would be forty
 * requests for one small map.
 *
 * One request, a module-level map, and listeners so that setting one
 * redraws every name on the page rather than the one you were looking at.
 * The same shape as `useNameMarks`, for the same reason.
 *
 * **It is emptied on sign-out and asked again on sign-in.** A map of
 * private notes left behind by the last account is the worst possible
 * thing to leave in a tab somebody else then signs into, and it is also
 * the trap this project keeps falling into: a value read once, kept, and
 * never told that the thing which decided it has changed.
 */

const names = new Map<string, string>()
const listeners = new Set<() => void>()
/** Whose map this is, so a different account cannot inherit it. */
let heldFor: string | null = null
let asking = false

function tellEverybody() {
  listeners.forEach((tell) => tell())
}

/** Ask for them once per signed-in person. */
export function loadNicknames(me: string | null) {
  if (me === heldFor) return
  heldFor = me
  names.clear()
  tellEverybody()
  if (!me || asking) return

  asking = true
  void myFriendNicknames()
    .then((rows) => {
      /* The answer is only wanted if it is still the same person's. */
      if (heldFor !== me) return
      for (const row of rows) names.set(row.about_id, row.name)
      tellEverybody()
    })
    .catch(() => {
      /* No nicknames rather than wrong ones: every name falls back to the
         display name, which is what somebody who has set none sees. */
    })
    .finally(() => { asking = false })
}

/** What you call them, or nothing. Safe to call outside React. */
export function nicknameOf(id?: string | null): string | undefined {
  return id ? names.get(id) : undefined
}

/**
 * Subscribe to the map.
 *
 * Returns the nickname for one person when given an id, and otherwise
 * exists to redraw a component that calls `nameOf` underneath.
 */
export function useNickname(id?: string | null): string | undefined {
  const [, bump] = useState(0)

  useEffect(() => {
    const tell = () => bump((n) => n + 1)
    listeners.add(tell)
    return () => { listeners.delete(tell) }
  }, [])

  return nicknameOf(id)
}

/**
 * Set one, or clear it with null, and redraw everything at once.
 *
 * The map is written before the request comes back and put back if it
 * fails: this is a note in your own tab, and a name that waits for a
 * round trip to change reads as a page that did not hear you.
 */
export async function putNickname(about: string, name: string | null) {
  const before = names.get(about)
  if (name) names.set(about, name)
  else names.delete(about)
  tellEverybody()

  try {
    await setFriendNickname(about, name)
  } catch (wrong) {
    if (before) names.set(about, before)
    else names.delete(about)
    tellEverybody()
    throw wrong
  }
}

/**
 * Put names in the map without asking anybody.
 *
 * For a test or a bare page under `tools/site`, which has no database
 * behind it and still has to draw a list of people as they would look to
 * somebody who has named them.
 */
export function rememberNicknames(given: Record<string, string>) {
  for (const [id, name] of Object.entries(given)) names.set(id, name)
  tellEverybody()
}

/** For a test or a bare page. */
export function forgetNicknames() {
  names.clear()
  heldFor = null
  tellEverybody()
}
