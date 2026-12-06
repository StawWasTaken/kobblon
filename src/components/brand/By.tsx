import { Link } from 'react-router-dom'
import { NameMarks } from '@/components/brand/Verified'
import { communityLink, profileLink } from '@/lib/links'
import { cn } from '@/lib/cn'

/**
 * Who made the thing you are looking at. One shape, everywhere.
 *
 * Staw: *"when theres something 'by someone' like a community, item
 * article, etc its ALWAYS 'by @[username][badges]' and no need for an svg
 * icon"*, and then: *"it must be the same design everywhere (add it to our
 * design system)"*. So this is the design system's byline and the other
 * two were folded into it - the catalog had one that drew a people icon
 * for a Community, Worlds had another that said "By" with a capital.
 *
 * The rules it holds:
 *
 * - **The handle, not the display name.** A display name is a label
 *   somebody changes twice a day and two people can share. The handle is
 *   theirs.
 * - **The marks come from `NameMarks`**, which asks about the person
 *   rather than trusting whatever the row carried.
 * - **No icon.** No face, no crown, no tile.
 * - **The handle is the part that lights up.** Staw: "it should be the
 *   username doing that with an underline too". "by" is grammar; the
 *   handle is the person. The whole row stays pressable, because a
 *   two-character target is a miss.
 *
 * A Community keeps its name rather than a handle, because a Community is
 * a group with a page and not an account - and it links to that page.
 */
export function By({
  person, community, name, to, marks = true, word = 'by', className,
}: {
  person?: {
    id?: string | null
    username?: string | null
    content_id?: number | null
    [key: string]: unknown
  } | null
  /** A Community sells under its own name, not the employee who uploaded it. */
  community?: { name?: string | null; slug?: string | null } | null
  /** When there is no account behind it at all, like Kobblon's own things. */
  name?: string | null
  /** Where the credit goes, when it is not that person's or Community's page. */
  to?: string
  /** Off where the line is too small to hold them, like a dense shelf. */
  marks?: boolean
  /** "by" everywhere. A sentence that already reads "Made by" passes "". */
  word?: string
  className?: string
}) {
  const handle = person?.username ?? null
  const shown = community?.name ?? (handle ? `@${handle}` : name ?? null)
  if (!shown) return null

  const where = to
    ?? (community?.slug ? communityLink({ slug: community.slug }) : null)
    ?? (handle ? profileLink({ username: handle, content_id: person?.content_id ?? null }) : null)

  const inside = (
    <>
      {word && <span>{word}</span>}
      <span className={cn(
        'truncate font-bold text-white/80',
        where && 'transition-colors group-hover:text-white group-hover:underline',
      )}>
        {shown}
      </span>
      {marks && !community && handle && (
        <NameMarks
          id={person?.id as string | undefined}
          username={handle}
          person={person}
          className="text-mark"
        />
      )}
    </>
  )

  const look = cn('inline-flex min-w-0 items-center gap-1 text-sm text-muted', className)

  if (!where) return <span className={look}>{inside}</span>

  return <Link to={where} className={cn('group', look)}>{inside}</Link>
}
