/*
 * A flick's address, recognised wherever one is written.
 *
 * Staw asked that sharing a flick into a chat put the thing itself in
 * the conversation: "it sends the link of it, and the link gets embeded
 * for an image/video". So a message that is nothing but a flick's
 * address is drawn as the flick, the same way a message that is nothing
 * but a Klipy address is drawn as the GIF and a message that is nothing
 * but a token is drawn as the sticker.
 *
 * **The same whole-line rule as the other two**, and for the same
 * reason: an address inside a sentence is a link somebody wrote, and
 * drawing a card over it hides what they actually said.
 *
 * What is recognised is the *number*, never the address, and that is the
 * decision worth writing down. The Launcher resolves its own pictures
 * and may not be served from `kobblon.com` at all, so a card built from
 * the address in the message would be a card that only works where it
 * was typed - the mistake 0316 was written to avoid. The number is
 * looked up, and whoever draws it uses their own addresses.
 */

/** Hosts whose `/flicks/...` we trust to be ours. */
const OURS = ['kobblon.com', 'www.kobblon.com', 'kobbleston.github.io']

/**
 * The flick number this line is a link to, if it is nothing else.
 *
 * Takes `/flicks/FLK-12` and `/flicks/12`. Not the uuid form: that is
 * what the page builds for itself and nobody pastes, and accepting it
 * would mean a second lookup shape for no one's benefit.
 */
export function flickIn(text: string): number | null {
  const one = text.trim()
  if (!one || /\s/.test(one)) return null

  let url: URL
  try {
    url = new URL(one)
  } catch {
    return null
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const here = typeof location !== 'undefined' ? location.hostname : ''
  if (!OURS.includes(url.hostname) && url.hostname !== here) return null

  const bits = url.pathname.split('/').filter(Boolean)
  /* `/flicks/<ref>`, and a site served from a subfolder puts its own
     folder in front - so the last two parts are what is read. */
  if (bits.length < 2 || bits[bits.length - 2] !== 'flicks') return null

  const number = Number(bits[bits.length - 1].replace(/^[Ff][Ll][Kk]-/, ''))
  return Number.isFinite(number) && number > 0 ? number : null
}

/** The address to send somebody, built here rather than copied. */
export const flickLink = (tag: string) =>
  `${typeof location !== 'undefined' ? location.origin : 'https://kobblon.com'}/flicks/${tag}`
