import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import { faPlay } from '@fortawesome/free-solid-svg-icons'
import { Icon } from '@/components/brand/Icon'
import { flickItemPoster, oneFlick, type Flick } from '@/lib/api'
import { flickTag } from '@/lib/kinds'
import { cn } from '@/lib/cn'

/*
 * A flick somebody sent, drawn in the conversation.
 *
 * Staw: share "can copy link but also send it directly to a user youve
 * friended, like on tiktok ... it sends the link of it, and the link
 * gets embeded for an image/video".
 *
 * Held for the tab, because a conversation scrolls and a card that
 * refetches every time it comes back into view is a card that flickers.
 * `null` means asked and gone - a flick taken down leaves the address as
 * an ordinary link rather than a grey box.
 */
const held = new Map<number, Flick | null>()
const asking = new Map<number, Promise<void>>()

export function FlickEmbed({ number, fallback, className }: {
  number: number
  /**
   * What to draw instead while it is being asked for, and for good if
   * the flick is gone. The address, normally - which is what the
   * message literally says, and better than a card's worth of grey that
   * turns into a card half a second later.
   */
  fallback?: ReactNode
  className?: string
}) {
  const [one, setOne] = useState<Flick | null | undefined>(held.get(number))

  useEffect(() => {
    if (held.has(number)) { setOne(held.get(number)); return }
    let live = true
    const work = asking.get(number) ?? (async () => {
      const got = await oneFlick(String(number)).catch(() => null)
      held.set(number, got)
      asking.delete(number)
    })()
    asking.set(number, work)
    void work.then(() => { if (live) setOne(held.get(number)) })
    return () => { live = false }
  }, [number])

  /* Still asking, or asked and gone. Either way the words stand. */
  if (!one) return <>{fallback}</>

  const first = one.items[0]
  const still = first ? flickItemPoster(first) : null

  return (
    <a
      /*
       * A plain anchor, not a `<Link>`. This is mounted in the chat
       * panel, which has no router - the third of the three things
       * `CLAUDE.md` says took a panel down.
       */
      href={`/flicks/${flickTag(one.content_id)}`}
      className={cn(
        /* Staw: "when u send a flick to somebody then the embed is too
           big". It filled the dock the way the GIFs did before he asked
           for those smaller, and for the same reason it reads as the
           message rather than as a thing inside one. */
        'mt-1 flex w-fit max-w-[150px] flex-col overflow-hidden rounded-xl border-2 border-ink-line bg-ink-card transition-colors hover:border-brand',
        className,
      )}
    >
      <span className="relative block aspect-[4/5] w-[150px] max-w-full bg-ink">
        {still && (
          <img
            src={still}
            alt={one.caption ?? 'A flick'}
            loading="lazy"
            draggable={false}
            className="h-full w-full select-none object-cover"
          />
        )}

        {/* A clip says so, because a still frame cannot. */}
        {first?.kind === 'clip' && (
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-black/55 text-sm text-white/90">
              <Glyph icon={faPlay} />
            </span>
          </span>
        )}

        <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-lg bg-ink/80 px-1.5 py-1 text-[0.65rem] font-black">
          <Icon name="flicks" className="h-3 w-3" />
          {flickTag(one.content_id)}
        </span>
      </span>

      <span className="block px-2 py-1.5">
        {!!one.caption && (
          <span className="block truncate text-xs font-bold">{one.caption}</span>
        )}
        <span className="block truncate text-[0.65rem] text-muted">
          by {one.owner_display_name || one.owner_username}
        </span>
      </span>
    </a>
  )
}
