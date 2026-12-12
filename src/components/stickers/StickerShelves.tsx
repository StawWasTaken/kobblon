import { useState } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faTrash, faBookmark, faUser } from '@fortawesome/free-solid-svg-icons'
import { Button } from '@/components/ui/Button'
import { Confirm } from '@/components/ui/Confirm'
import { EmptyState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MakeSticker } from '@/components/stickers/MakeSticker'
import { forgetOwnStickers } from '@/components/chat/StickerCard'
import {
  dropSticker, stickerUrl, unsaveSticker, type StickerRow,
} from '@/lib/api'

/**
 * Your stickers, in the Library.
 *
 * Staw: "u can add to the library all of the stickers youve saved". The
 * picker holds the same two piles - Yours and Kept - and a picker is
 * for reaching for one, not for managing them. This is where you drop
 * one of your own or let go of one you kept, and it is the only place
 * that does both.
 */
export function StickerShelves({ mine, kept, onChanged }: {
  mine: StickerRow[]
  kept: StickerRow[]
  onChanged: () => void
}) {
  const [making, setMaking] = useState(false)

  if (!mine.length && !kept.length) {
    return (
      <>
        <EmptyState
          mood="letsgo"
          title="No stickers yet!"
          body="Make one out of any picture, or keep one somebody sends you."
          action={<Button onClick={() => setMaking(true)}>Make one</Button>}
        />
        <MakeSticker
          open={making}
          onClose={() => setMaking(false)}
          onMade={() => { forgetOwnStickers(); onChanged() }}
        />
      </>
    )
  }

  return (
    <div className="space-y-6">
      <Shelf
        title="Yours"
        icon={faUser}
        lead="Made by you. Dropping one takes it off everybody who kept it."
        rows={mine}
        own
        onChanged={onChanged}
        action={<Button size="sm" variant="subtle" onClick={() => setMaking(true)}>Make one</Button>}
      />

      <Shelf
        title="Kept"
        icon={faBookmark}
        lead="Stickers you pressed and kept. They go if their maker drops them."
        rows={kept}
        onChanged={onChanged}
      />

      <MakeSticker
        open={making}
        onClose={() => setMaking(false)}
        onMade={() => { forgetOwnStickers(); onChanged() }}
      />
    </div>
  )
}

function Shelf({ title, icon, lead, rows, own, action, onChanged }: {
  title: string
  icon: typeof faUser
  lead: string
  rows: StickerRow[]
  /** Yours, so the button drops it rather than letting it go. */
  own?: boolean
  action?: React.ReactNode
  onChanged: () => void
}) {
  if (!rows.length && !own) return null

  return (
    <section className="space-y-3">
      <header className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-black">
            <Glyph icon={icon} className="text-sm text-muted" />
            {title}
            <span className="text-xs font-bold text-muted">{rows.length}</span>
          </h2>
          <p className="text-xs text-muted">{lead}</p>
        </div>
        {action}
      </header>

      {!rows.length ? (
        <p className="text-note text-muted">Nothing here yet!</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2.5">
          {rows.map((one) => (
            <One key={one.id} one={one} own={own} onChanged={onChanged} />
          ))}
        </div>
      )}
    </section>
  )
}

function One({ one, own, onChanged }: {
  one: StickerRow
  own?: boolean
  onChanged: () => void
}) {
  const toast = useToast()
  const [asking, setAsking] = useState(false)

  return (
    <>
      <div className="group relative">
        <img
          src={stickerUrl(one.path)}
          alt={one.label}
          title={`${one.label}${own ? '' : ` · by ${one.maker_display_name || one.maker_username}`}`}
          loading="lazy"
          draggable={false}
          className="aspect-square w-full rounded-xl border-2 border-ink-line bg-ink object-contain p-1.5"
        />
        <button
          type="button"
          onClick={() => setAsking(true)}
          aria-label={own ? `Drop ${one.label}` : `Let go of ${one.label}`}
          className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-ink-raised text-mini opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 hover:text-danger"
        >
          <Glyph icon={faTrash} />
        </button>
        <p className="mt-1 truncate text-center text-[0.65rem] text-muted">{one.label}</p>
      </div>

      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title={own ? `Drop ${one.label}?` : `Let go of ${one.label}?`}
        lead={own
          ? 'It goes for good, off everybody who kept it, and stops drawing in messages already sent.'
          : 'It comes out of your picker. The maker keeps theirs.'}
        confirmText={own ? 'Drop it' : 'Let it go'}
        tone="danger"
        onConfirm={async () => {
          try {
            if (own) await dropSticker(one.id)
            else await unsaveSticker(one.id)
            forgetOwnStickers()
            toast(own ? 'Gone!' : 'Let go.', 'success')
            onChanged()
          } catch (err) {
            toast((err as Error).message, 'error')
          }
        }}
      />
    </>
  )
}
