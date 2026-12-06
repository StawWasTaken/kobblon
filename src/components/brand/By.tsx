import { Link } from 'react-router-dom'
import { NameMarks } from '@/components/brand/Verified'
import { profileLink } from '@/lib/links'
import { cn } from '@/lib/cn'

/**
 * Who made the thing you are looking at.
 *
 * One shape for the whole platform, because it was five: a World said "By"
 * with a little face beside it, an item said "By" with a tick, a Community
 * said it with a crown, a clip said it with nothing. Staw: *"when theres
 * something 'by someone' like a community, item article, etc its ALWAYS
 * 'by @[username][badges]' and no need for an svg icon"*.
 *
 * So: the word, the handle, the marks. No picture, no crown, no tile. The
 * handle is what is actually theirs - a display name is a label they can
 * change this afternoon - and the marks come from `NameMarks`, which asks
 * about the person rather than trusting whatever the row happened to carry.
 */
export function By({ person, to, className }: {
  person: {
    id?: string | null
    username?: string | null
    display_name?: string | null
    content_id?: number | null
    is_verified?: boolean | null
    [key: string]: unknown
  } | null
  /** Where the handle goes, when it is not that person's own page. */
  to?: string
  className?: string
}) {
  if (!person?.username) return null

  const words = (
    <>
      by <span className="font-bold text-white/80">@{person.username}</span>
      <NameMarks person={person} className="text-mark" />
    </>
  )

  const look = cn('inline-flex items-center gap-1 text-sm text-muted', className)

  return (
    <Link
      to={to ?? profileLink({ username: person.username, content_id: person.content_id ?? null })}
      className={cn(look, 'transition-colors hover:text-white')}
    >
      {words}
    </Link>
  )
}
