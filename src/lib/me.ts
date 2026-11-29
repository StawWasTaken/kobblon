import { supabase } from './supabase'

/*
 * Who is signed in, without asking Supabase every time.
 *
 * `auth.getUser()` is a request. It goes to `/auth/v1/user`, waits for the
 * answer, and takes the auth lock on the way, so a page that calls three
 * functions which each begin with `getUser()` pays three round trips
 * *before* the first query is even sent - and they queue behind one
 * another rather than running together. On a slow connection that is the
 * difference between a page that fills in and a page whose layout has been
 * sitting there for twenty seconds, which is exactly what Staw reported.
 *
 * `getSession()` reads the tokens this tab already holds and only goes to
 * the network when they are about to expire, so the common case is local
 * and instant. What it gives back is the id in our own JWT, which is the
 * thing these call sites wanted: an id to filter a query by. **It is not a
 * permission.** Nothing here is trusted by the database - every one of
 * these queries is still decided by row-level security on the server, and
 * a tampered local token buys nothing.
 *
 * The id is remembered after the first ask, and the memory is dropped the
 * moment the session changes - signing in, signing out, a refresh, a
 * switch between accounts. That is the trap this project keeps falling
 * into, so the invalidation is the point: `onAuthStateChange` fires on
 * every one of those events, and this listens to all of them rather than
 * counting one.
 */

let known: string | null | undefined
let watching: { unsubscribe: () => void } | null = null

/*
 * Subscribed on the first ask rather than at import.
 *
 * An application that supplies its own client says so at startup, and a
 * listener built while this module was being imported would have attached
 * itself to the website's client before it had the chance - which is the
 * `export const supabase` bug again, in a smaller coat.
 */
function watch() {
  if (watching) return
  watching = supabase.auth.onAuthStateChange((_event, session) => {
    known = session?.user?.id ?? null
  }).data.subscription
}

/** The signed-in person's id, or null for a stranger. */
export async function myId(): Promise<string | null> {
  watch()
  if (known !== undefined) return known
  try {
    const { data } = await supabase.auth.getSession()
    known = data.session?.user?.id ?? null
  } catch {
    known = null
  }
  return known
}

/** For a test, or for an application handing us a different client. */
export function forgetMyId() {
  known = undefined
  watching?.unsubscribe()
  watching = null
}
