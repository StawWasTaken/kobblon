/*
 * Stickers, and the custom emoji that share their road.
 *
 * A sticker travels as a name. `:plunk-smug:` is in the message; the
 * picture is looked up by whoever draws it. The applications' round 57
 * asked for this decision and it is the only form that survives the three
 * places Staw wants stickers in - the World chat, the friends chat and a
 * community wall - because the Launcher resolves its own pictures through
 * `app://kobblon/...` and the website resolves the same picture from an
 * ordinary path. One picture already has two true addresses, so an address
 * in a message is an address that was only true where it was typed.
 *
 * The list is `public.pictures_by_name`, read once per tab. Nothing here
 * hard-codes a path or a name: the day Staw draws a tenth Plunk it is one
 * row and no build.
 *
 * Two kinds, one namespace, because a name must mean exactly one thing:
 * `alone` is a sticker, drawn large and only when it is the whole message,
 * and `inline` is a custom emoji, drawn inside a sentence. The row says
 * which, so neither side decides it twice.
 */

import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { asset } from './asset'

export type NamedPicture = {
  name: string
  pack: string
  label: string
  /** The 512px source, from the site root. What a message is drawn from. */
  picture: string
  /** ~256px WebP, for a picker that opens two dozen at once. */
  small: string | null
  draws: 'alone' | 'inline'
  sort: number
}

/**
 * A path from the table, against wherever this bundle is served from.
 *
 * An address that is already whole is handed back untouched. A built-in
 * sticker is a path - `/stickers/plunk/smug.png` - and one somebody made
 * is a file in a bucket, which is a whole `https://` address. Both arrive
 * here through the same column, and running `asset()` over the second one
 * would glue the site root onto the front of it. One line, and every
 * drawing site on both sides keeps working without knowing which kind of
 * sticker it has.
 */
export const pictureUrl = (path: string) =>
  /^(https?:|data:|blob:)/.test(path) ? path : asset(path)

/* ------------------------------------------------------------- the list */

/*
 * Held for the tab, and the listeners exist for one reason: the drawing is
 * synchronous and the list is not. A message drawn before the list arrives
 * would show the characters `:plunk-smug:` and then become a picture, so
 * whatever is on screen is told when the answer lands.
 */
let held: NamedPicture[] | null = null
let asking: Promise<NamedPicture[]> | null = null
const waiting = new Set<(rows: NamedPicture[]) => void>()

export const namedHeld = () => held

export function loadNamedPictures(): Promise<NamedPicture[]> {
  if (held) return Promise.resolve(held)
  if (asking) return asking
  asking = (async () => {
    const { data } = await supabase
      .from('pictures_by_name')
      .select('name, pack, label, picture, small, draws, sort')
      .order('pack')
      .order('sort')
    held = (data as NamedPicture[] | null) ?? []
    for (const tell of waiting) tell(held)
    return held
  })()
  return asking
}

/** What is in hand, asking for it the first time anything wants it. */
export function useNamedPictures(): NamedPicture[] | null {
  const [rows, setRows] = useState<NamedPicture[] | null>(held)

  useEffect(() => {
    if (held) { setRows(held); return }
    waiting.add(setRows)
    void loadNamedPictures()
    return () => { waiting.delete(setRows) }
  }, [])

  return rows
}

/* ------------------------------------------------- the ones people make */

/*
 * A sticker somebody made travels as its own id: `:3f2a1b9c-…:`.
 *
 * That is a legal token under the rule 0316 set - letters, digits and
 * hyphens between colons - so neither side's parser changes. What changes
 * is the lookup, and it has to: the built-in list is nine rows and is read
 * whole, and the made ones are a pile that grows for ever. Nobody
 * downloads all of them to draw one message.
 *
 * So made stickers are asked for by id, in batches, and held for the tab.
 * `null` in the map means "asked, and there is no such sticker" - a
 * misspelling, or one a moderator took down - and that is remembered too,
 * or a message carrying a dead token asks about it on every render.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const mades = new Map<string, NamedPicture | null>()
let wanted = new Set<string>()
let asking_made = false

/** How a made one is fetched. Set once, by whoever has an API to call. */
let lookUp: ((ids: string[]) => Promise<NamedPicture[]>) | null = null

/**
 * Teach this module how to fetch made stickers.
 *
 * It is handed in rather than imported, for the reason three things in
 * this project have already been bitten by: `@/lib/api` decides its
 * Supabase client at the moment of the call, and an application with its
 * own session calls `setSupabaseClient` first. A static import here would
 * be fine, but it would also drag the whole API module into the Launcher's
 * chat bundle to resolve one picture. `@/lib/api` calls this itself when
 * it loads, so nothing on either side has to remember to.
 */
export function teachMadeLookup(how: (ids: string[]) => Promise<NamedPicture[]>) {
  lookUp = how
}

/** The ones already in hand. Synchronous, because drawing is. */
export const madeHeld = (id: string) => mades.get(id)

function tellEveryone() {
  /* A new array on purpose. The listener is a `setState` and React skips
     an identical reference, so handing back the same `held` would resolve
     the sticker and never redraw it. */
  const now = held ? [...held] : []
  for (const tell of waiting) tell(now)
}

/** Ask for one, in the next batch. Does nothing if it is already in hand. */
export function wantMade(id: string) {
  if (mades.has(id) || !lookUp) return
  wanted.add(id)
  if (asking_made) return
  asking_made = true
  /* A tick later, so a wall of twenty posts is one request rather than
     twenty. */
  setTimeout(() => {
    const batch = [...wanted]
    wanted = new Set()
    asking_made = false
    if (!batch.length || !lookUp) return
    void lookUp(batch).then((rows) => {
      /* Every id asked for is written, found or not: a token nobody has is
         a fact worth remembering. */
      for (const id of batch) mades.set(id, null)
      for (const row of rows) mades.set(row.name, row)
      tellEveryone()
    }).catch(() => {
      /* Not remembered as missing. A request that failed is not an answer,
         and a dropped connection should not turn a real sticker into
         characters for the rest of the tab. */
      for (const id of batch) mades.delete(id)
    })
  }, 0)
}

/* ------------------------------------------------------------ in a message */

const TOKEN = /^:([a-z0-9]+(?:-[a-z0-9]+)*):$/

/**
 * The sticker, if this message is one token and nothing else.
 *
 * The same rule `gifIn` already carries, and for the same reason: a token
 * with words around it is a sentence somebody wrote, and drawing it as a
 * picture would hide what they actually said. Their round 57 asked whether
 * a sticker may sit in a sentence - no, and the World chat has to agree or
 * one message reads two ways in two places.
 *
 * A name that is not in the list stays the characters somebody typed. That
 * is deliberate too: a retired sticker is still drawn where it was sent,
 * and a name that never existed is not a broken picture.
 */
export function stickerIn(text: string, list: NamedPicture[] | null): NamedPicture | null {
  if (!list) list = []
  const hit = TOKEN.exec(text.trim())
  if (!hit) return null

  const found = list.find((one) => one.name === hit[1])
  if (found) return found.draws === 'alone' ? found : null

  /* Not a built-in. If it is shaped like an id it is one somebody made:
     draw it if it is in hand, and ask for it if it is not. Asking tells
     whatever is on screen when the answer lands, so the characters become
     the picture rather than staying as text. */
  if (UUID.test(hit[1])) {
    const made = mades.get(hit[1])
    if (made) return made
    if (made === undefined) wantMade(hit[1])
  }
  return null
}

/** The ones a picker offers, which is the sets in the order they were drawn. */
export function stickersToOffer(list: NamedPicture[] | null): NamedPicture[] {
  return (list ?? []).filter((one) => one.draws === 'alone')
}

/** What goes in the box to send one. */
export const tokenFor = (one: NamedPicture) => `:${one.name}:`

/* ------------------------------------------------- one inside a sentence */

const INLINE = /^:([a-z0-9]+(?:-[a-z0-9]+)*):/

/**
 * The ones that are drawn *in* the writing rather than instead of it.
 *
 * `draws` has said `alone` or `inline` since the table was written and
 * only `alone` was ever read, so an inline picture was a token somebody
 * saw the characters of. The applications session asked for the run type
 * that fixes it - `rich.ts` carries a picture run now - and this is the
 * website's answer to "is there a picture at this point in the text".
 *
 * It matches at a position rather than over the whole string, because a
 * token in a sentence is the entire point of it; `stickerIn` keeps the
 * whole-message rule for the big ones, and the two do not overlap because
 * a picture is one or the other and the table says which.
 *
 * A name nobody has is not a picture: the characters stay as they were
 * typed, which is what keeps a retired sticker readable and stops a
 * misspelling becoming a broken frame.
 */
export function inlinePicturesIn(list: NamedPicture[] | null) {
  if (!list?.length) return undefined
  const byName = new Map(
    list.filter((one) => one.draws === 'inline').map((one) => [one.name, one]),
  )
  if (!byName.size) return undefined

  return (input: string, at: number) => {
    if (input[at] !== ':') return null
    const hit = INLINE.exec(input.slice(at))
    if (!hit) return null
    const found = byName.get(hit[1])
    if (!found) return null
    return { length: hit[0].length, url: pictureUrl(found.picture), alt: found.label }
  }
}
