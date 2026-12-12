import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faBookmark, faFlag, faTrash } from '@fortawesome/free-solid-svg-icons'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { useToast } from '@/components/ui/Toast'
import { Confirm } from '@/components/ui/Confirm'
import { ReportDialog } from '@/components/social/ReportDialog'
import { forgetOwnStickers } from '@/components/chat/StickerCard'
import { profileLink } from '@/lib/links'
import {
  dropSticker, oneSticker, saveSticker, stickerUrl, unsaveSticker, type StickerRow,
} from '@/lib/api'

/**
 * A sticker somebody sent you, and the offer to keep it.
 *
 * Staw, after seeing the browse feed: "thats not what i meant by keep
 * them, its like if somebody uses a sticker in a chat like group chat,
 * Direct message chat, even launcher chat, community wall post, profile
 * post, etc, so u basically have access to it if u see it, well if u
 * click on it then u can have an option to favourite it".
 *
 * So this is where keeping happens now. Not a page you browse - a sticker
 * in front of you, pressed. The row is fetched by id rather than passed
 * in, because what a message carries is a token and nothing else: how
 * many people have kept it, whether you have, and who made it are facts
 * about the sticker and not about the message.
 *
 * **Kept, not copied.** His words: "ofc if the original one gets deleted
 * then urs too, since its basically the same one". That is what the data
 * already does - a save is a row pointing at the sticker, and the maker
 * dropping theirs takes every save with it on the cascade. There is no
 * second file and no copy to go stale.
 */
export function StickerPeek({ id, open, onClose }: {
  /** The sticker's id, which is the token the message carried. */
  id: string | null
  open: boolean
  onClose: () => void
}) {
  const toast = useToast()
  const [one, setOne] = useState<StickerRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [dropping, setDropping] = useState(false)

  useEffect(() => {
    if (!open || !id) return
    let live = true
    setOne(null)
    void oneSticker(id).then((got) => { if (live) setOne(got) })
    return () => { live = false }
  }, [open, id])

  const keep = async () => {
    if (!one || busy) return
    const want = !one.kept
    setBusy(true)
    try {
      const now = want ? await saveSticker(one.id) : await unsaveSticker(one.id)
      setOne({ ...one, kept: want, saves: now })
      /* The picker holds both lists for the tab, so it has to be told. */
      forgetOwnStickers()
      toast(want ? 'Kept! It is in your sticker picker now.' : 'Dropped from yours.', 'success')
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} title={one?.label ?? 'A sticker'} size="sm">
        <div className="flex flex-col items-center gap-4 py-2">
          {!one && <p className="py-10 text-note text-muted">Looking…</p>}

          {!!one && (
            <>
              <img
                src={stickerUrl(one.path)}
                alt={one.label}
                className="h-40 w-40 object-contain drop-shadow-xl"
              />

              <div className="text-center">
                <p className="text-base font-black">{one.label}</p>
                <Link
                  to={profileLink({ username: one.maker_username })}
                  onClick={onClose}
                  className="mt-1 inline-flex items-center gap-1.5 text-note text-muted hover:text-white"
                >
                  <PersonAvatar
                    person={{
                      id: one.maker_id,
                      display_name: one.maker_display_name || one.maker_username,
                    }}
                    size="xs"
                  />
                  {one.maker_display_name || one.maker_username}
                </Link>
              </div>

              <div className="flex items-center gap-2">
                {/*
                  * Yours already, so there is nothing to keep - and this
                  * is now the only place to drop one, because the page
                  * that had a strip of your own became the Flicks feed.
                  * Pressing your own sticker in a post is how you reach
                  * it, which is where you were looking at it anyway.
                  */}
                {one.mine ? (
                  <Button variant="danger" onClick={() => setDropping(true)}>
                    <Glyph icon={faTrash} className="mr-1.5 text-mini" />
                    Drop it
                  </Button>
                ) : (
                  <Button variant={one.kept ? 'yes' : 'brand'} onClick={keep} disabled={busy}>
                    <Glyph icon={faBookmark} className="mr-1.5 text-mini" />
                    {one.kept ? 'Kept!' : 'Keep it'}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setReporting(true)}>
                  <Glyph icon={faFlag} className="mr-1.5 text-mini" />
                  Report
                </Button>
              </div>

              <p className="text-xs text-muted">
                {one.saves === 0 ? 'Nobody has kept this one yet!'
                  : `${one.saves} ${one.saves === 1 ? 'person has' : 'people have'} kept it.`}
              </p>
            </>
          )}
        </div>
      </Dialog>

      {!!one && (
        <Confirm
          open={dropping}
          onClose={() => setDropping(false)}
          title={`Drop ${one.label}?`}
          lead="It goes for good, and stops drawing in messages you already sent."
          confirmText="Drop it"
          tone="danger"
          onConfirm={async () => {
            try {
              await dropSticker(one.id)
              forgetOwnStickers()
              toast('Gone!', 'success')
              onClose()
            } catch (err) {
              toast((err as Error).message, 'error')
            }
          }}
        />
      )}

      {!!one && (
        <ReportDialog
          open={reporting}
          onClose={() => setReporting(false)}
          targetType="sticker"
          targetId={one.id}
          targetName={one.label}
        />
      )}
    </>
  )
}

/**
 * The state a page needs to open one, so four call sites do not each
 * invent the same two lines.
 */
export function useStickerPeek() {
  const [id, setId] = useState<string | null>(null)
  return {
    /* Handed straight to `RichText`'s `onSticker`. A made sticker's name
       is its id, which is what the token carried. */
    onSticker: (one: { name: string }) => setId(one.name),
    dialog: <StickerPeek id={id} open={!!id} onClose={() => setId(null)} />,
  }
}
