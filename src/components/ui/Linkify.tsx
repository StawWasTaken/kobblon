/*
 * Text with its links made clickable, and nothing else made anything.
 *
 * Staw: "if theres a link in it then u can CLICK on the link". The way that
 * is usually done is to turn the text into HTML, and that is the way this
 * does not do it: a notification body is written by somebody, and anything
 * that renders somebody's words as markup is one bad day from rendering
 * somebody's script.
 *
 * So the text is split on anything that looks like an address and the pieces
 * are rendered as text and as anchors. React escapes every piece, as it
 * always does. There is no `dangerouslySetInnerHTML` here and there must
 * never be.
 *
 * Only `https://` and plain `kobblon.com/...` are made into links. `http://`
 * is left as text - it is 2026 - and nothing else is touched at all, which
 * is what keeps `javascript:` from ever being one.
 */
import { Link, useInRouterContext } from 'react-router-dom'

/*
 * Bare addresses count too.
 *
 * Staw: "we should make every link displayed on our profile clickable".
 * Nobody types `https://` into a bio - they type `discord.gg/kobblon` or
 * `youtube.com/@them` - so a finder that only knew the full form left most
 * of the links on the site as grey text. The endings are a list rather
 * than "any word with a dot in it", because the second one turns "3.5" and
 * the end of a sentence into links.
 */
const ENDINGS = 'com|net|org|gg|io|tv|co|me|dev|app|xyz|gl|be|link|page|site|fr|uk|de|es|it|nl|pl|br|ca|au'
const FINDER = new RegExp(
  `(https://[^\\s<>"']+`
  + `|(?:^|\\s)(?:www\\.)?[a-z0-9][a-z0-9-]*(?:\\.[a-z0-9-]+)*\\.(?:${ENDINGS})(?:/[^\\s<>"']*)?)`,
  'gi',
)

/** Our own addresses become in-site links, so they do not reload the site. */
const ourPath = (address: string): string | null => {
  try {
    const url = new URL(address.startsWith('http') ? address : `https://${address}`)
    if (url.hostname !== 'kobblon.com' && url.hostname !== 'www.kobblon.com') return null
    return `${url.pathname}${url.search}${url.hash}` || '/'
  } catch {
    return null
  }
}

export function Linkify({ children, className }: { children: string; className?: string }) {
  const pieces = children.split(FINDER)

  /*
   * Whether there is a router to hand.
   *
   * There is not, in the Workspace and the Launcher: this is reached
   * through `RichText`, which both of them mount in their chat panel,
   * and a `<Link>` outside a router does not degrade - it throws, and
   * the panel goes blank. `CLAUDE.md` names that as one of three bugs
   * that have already taken a panel down, and this was a fourth,
   * shipped: a Kobblon address typed into a chat would have done it.
   *
   * Found by mounting `RichText` on a bare page in `tools/site/`, which
   * is the whole reason those pages exist.
   *
   * `useInRouterContext` answers false rather than throwing, so the
   * website keeps its in-page navigation and everywhere else gets an
   * ordinary anchor to the same place.
   */
  const routed = useInRouterContext()

  return (
    <>
      {pieces.map((piece, at) => {
        if (!piece) return null
        const trimmed = piece.trim()
        const looksLikeOne = new RegExp(`^(https://|(?:www\\.)?[a-z0-9][a-z0-9-]*(?:\\.[a-z0-9-]+)*\\.(?:${ENDINGS})(?:[/?#]|$))`, 'i').test(trimmed)
        if (!looksLikeOne) return <span key={at}>{piece}</span>

        const lead = piece.slice(0, piece.indexOf(trimmed[0]))
        /* A full stop at the end of a sentence is not part of the address.
           It is given back as text, so "see kobblon.com." links the site
           and keeps the stop. */
        const tail = trimmed.match(/[.,!?;:)]+$/)?.[0] ?? ''
        const address = tail ? trimmed.slice(0, -tail.length) : trimmed
        const inside = ourPath(address)

        return (
          <span key={at}>
            {lead}
            {inside && routed ? (
              <Link to={inside} className={className ?? 'font-bold text-link hover:underline'}>
                {address}
              </Link>
            ) : (
              <a
                /* Built rather than copied: a bare address gets `https://`
                   put on the front here, which is also what stops anything
                   with a scheme of its own ever reaching `href`. */
                href={address.startsWith('https://') ? address : `https://${address}`}
                target="_blank"
                rel="noreferrer noopener nofollow"
                className={className ?? 'font-bold text-link hover:underline'}
              >
                {address}
              </a>
            )}
            {tail}
          </span>
        )
      })}
    </>
  )
}
