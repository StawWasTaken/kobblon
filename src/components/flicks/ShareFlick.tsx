import { useEffect, useMemo, useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faLink, faMagnifyingGlass, faCheck, faPaperPlane } from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { peopleList, sendMessage, startConversation, type PersonRow } from '@/lib/api'
import { flickLink } from '@/lib/flickLinks'
import { nameOf } from '@/lib/avatars'
import { cn } from '@/lib/cn'

/**
 * Sending a flick to somebody.
 *
 * Staw: "share can copy link but also send it directly to a user youve
 * friended, like on tiktok, and when u click on somebody it sends it and
 * it goes into their direct message of the chat docks thingy basically
 * it sends the link of it, and the link gets embeded for an image/video".
 *
 * So it sends **the link**, as an ordinary message, and the chat draws
 * the card. Nothing new travels between accounts: the conversation
 * carries the same text anybody could have typed, and `RichText` turns a
 * line that is nothing but a flick's address into the flick. That is the
 * rule a sticker and a GIF already obey, and it is why this needed no
 * new kind of message.
 *
 * Friends only, which is what he asked for and also the only list that
 * makes sense: a send box over everybody on Kobblon is a way to put a
 * link in a stranger's inbox.
 */
export function ShareFlick({ open, onClose, tag, caption }: {
  open: boolean
  onClose: () => void
  /** `FLK-12`, which is what the address carries. */
  tag: string
  caption: string | null
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const [mates, setMates] = useState<PersonRow[] | null>(null)
  const [term, setTerm] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const address = flickLink(tag)

  useEffect(() => {
    if (!open || !profile) return
    let live = true
    void peopleList(profile.id, 'friends').then((all) => { if (live) setMates(all) })
    return () => { live = false }
  }, [open, profile?.id])

  useEffect(() => {
    if (open) return
    setTerm(''); setSent([]); setCopied(false); setBusy(null)
  }, [open])

  const shown = useMemo(() => {
    const want = term.trim().toLowerCase()
    return (mates ?? []).filter((one) => (
      !want
      || one.username.toLowerCase().includes(want)
      || (one.display_name ?? '').toLowerCase().includes(want)
    ))
  }, [mates, term])

  const send = async (who: PersonRow) => {
    if (!profile || busy) return
    setBusy(who.id)
    try {
      const chat = await startConversation(who.id)
      await sendMessage(chat, profile.id, address)
      setSent((had) => [...had, who.id])
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Send this flick"
      description={caption ? `"${caption}"` : 'Pick a friend, or take the link.'}
      size="sm"
    >
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(address)
            setCopied(true)
            toast('Link copied!', 'success')
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border-2 border-ink-line px-3 py-2.5 text-left transition-colors hover:border-brand"
        >
          <Glyph icon={copied ? faCheck : faLink} className="text-sm text-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-note font-bold">
              {copied ? 'Copied!' : 'Copy the link'}
            </span>
            <span className="block truncate text-xs text-muted">{address}</span>
          </span>
        </button>

        {!!mates?.length && (
          <div className="flex items-center gap-2 rounded-lg border-2 border-ink-line bg-ink/40 px-2.5 py-1.5">
            <Glyph icon={faMagnifyingGlass} className="text-mini text-muted" />
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search your friends"
              aria-label="Search your friends"
              className="min-w-0 flex-1 bg-transparent text-note placeholder:text-muted focus:outline-none"
            />
          </div>
        )}

        <div className="max-h-64 space-y-1 overflow-y-auto kob-scroll">
          {!mates && <p className="py-6 text-center text-note text-muted">Looking…</p>}

          {mates && !mates.length && (
            <p className="py-6 text-center text-note text-muted">
              No friends yet! Go and add somebody on People.
            </p>
          )}

          {mates && !!mates.length && !shown.length && (
            <p className="py-6 text-center text-note text-muted">Nobody by that name.</p>
          )}

          {shown.map((one) => {
            const gone = sent.includes(one.id)
            return (
              <div
                key={one.id}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 transition-colors',
                  gone ? 'border-yes/40 bg-yes/10' : 'border-transparent hover:bg-ink-hover',
                )}
              >
                <PersonAvatar person={one} size="sm" />
                <span className="min-w-0 flex-1 truncate text-note font-bold">{nameOf(one)}</span>
                <Button
                  size="sm"
                  variant={gone ? 'yes' : 'subtle'}
                  disabled={gone || busy === one.id}
                  onClick={() => void send(one)}
                >
                  <Glyph icon={gone ? faCheck : faPaperPlane} className="mr-1.5 text-mini" />
                  {gone ? 'Sent' : busy === one.id ? 'Sending…' : 'Send'}
                </Button>
              </div>
            )
          })}
        </div>
      </div>
    </Dialog>
  )
}
