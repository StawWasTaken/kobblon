import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faPaperPlane, faTrash, faFlag } from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { NameMarks } from '@/components/brand/Verified'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { useAuth } from '@/hooks/useAuth'
import { profileLink } from '@/lib/links'
import { timeAgo } from '@/lib/format'
import {
  commentOnFlick, flickTalk, removeFlickComment, type FlickComment,
} from '@/lib/api'

/**
 * What people said under a flick.
 *
 * One level, like a wall post's replies: a reply to a reply is a thread,
 * and a thread under a flick is a forum, which this platform has.
 *
 * A card rather than a panel beside the column, because the column is a
 * phone's width on purpose and a conversation squeezed in beside it
 * would make both of them worse.
 */
export function FlickTalk({ open, onClose, flick, ownerId, onCount }: {
  open: boolean
  onClose: () => void
  flick: string
  /** The flick's owner, who may remove a comment on their own flick. */
  ownerId: string
  /** Told when the number changes, so the button's count stays true. */
  onCount: (how_many: number) => void
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<FlickComment[] | null>(null)
  const [saying, setSaying] = useState('')
  const [busy, setBusy] = useState(false)
  const foot = useRef<HTMLDivElement>(null)

  const load = async () => {
    const all = await flickTalk(flick)
    setRows(all)
    onCount(all.length)
  }

  useEffect(() => {
    if (!open) { setRows(null); setSaying(''); return }
    void load()
  }, [open, flick])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!saying.trim() || busy) return
    setBusy(true)
    try {
      await commentOnFlick(flick, saying)
      setSaying('')
      await load()
      foot.current?.scrollIntoView({ behavior: 'smooth' })
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={rows ? `${rows.length} ${rows.length === 1 ? 'comment' : 'comments'}` : 'Comments'}
      size="sm"
    >
      <div className="space-y-3">
        <div className="max-h-[22rem] space-y-3 overflow-y-auto kob-scroll">
          {!rows && <p className="py-8 text-center text-note text-muted">Looking…</p>}

          {rows && !rows.length && (
            <p className="py-8 text-center text-note text-muted">
              Nothing yet! Say the first thing.
            </p>
          )}

          {rows?.map((one) => (
            <Line
              key={one.id}
              one={one}
              canRemove={one.mine || profile?.id === ownerId}
              onGone={load}
            />
          ))}
          <div ref={foot} />
        </div>

        {profile ? (
          <form onSubmit={send} className="flex items-center gap-2">
            <input
              value={saying}
              onChange={(e) => setSaying(e.target.value.slice(0, 400))}
              placeholder="Say something nice!"
              aria-label="Say something"
              className="min-w-0 flex-1 rounded-xl border-2 border-ink-line bg-ink/40 px-3 py-2 text-note placeholder:text-muted focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={!saying.trim() || busy}
              aria-label="Send"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-onbrand transition-opacity disabled:opacity-40"
            >
              <Glyph icon={faPaperPlane} />
            </button>
          </form>
        ) : (
          <p className="text-center text-note text-muted">Sign in to join in!</p>
        )}
      </div>
    </Dialog>
  )
}

/** One comment. */
function Line({ one, canRemove, onGone }: {
  one: FlickComment
  canRemove: boolean
  onGone: () => void
}) {
  const toast = useToast()
  const [reporting, setReporting] = useState(false)

  return (
    <div className="flex gap-2.5">
      <Link to={profileLink({ username: one.author_username })} className="shrink-0">
        <PersonAvatar
          person={{
            id: one.author_id,
            display_name: one.author_display_name || one.author_username,
            avatar_url: one.author_avatar_url,
          }}
          size="sm"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs">
          <Link
            to={profileLink({ username: one.author_username })}
            className="truncate font-extrabold hover:text-link"
          >
            {one.author_display_name || one.author_username}
          </Link>
          <NameMarks id={one.author_id} username={one.author_username} className="text-mini" />
          <span className="shrink-0 text-muted">{timeAgo(one.created_at)}</span>
        </p>
        <p className="break-words text-note leading-snug">{one.body}</p>
      </div>

      <Menu
        label="More"
        align="right"
        trigger={<MoreButton variant="ghost" size="sm" />}
        items={[
          ...(canRemove
            ? [{
                label: 'Take it down',
                icon: faTrash,
                danger: true,
                onSelect: () => void (async () => {
                  try {
                    await removeFlickComment(one.id)
                    onGone()
                  } catch (err) { toast((err as Error).message, 'error') }
                })(),
              }]
            : []),
          ...(one.mine
            ? []
            : [{ label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) }]),
        ]}
      />

      {/* A comment has no report target of its own, so a report about one
          is filed against whoever wrote it, carrying the words. The same
          thing a wall post does. */}
      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="profile"
        targetId={one.author_id}
        targetName={one.author_display_name ?? one.author_username}
        where={`Comment on a flick: ${one.body.slice(0, 120)}`}
      />
    </div>
  )
}
