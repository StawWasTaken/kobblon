import type { ReactNode } from 'react'
import { Fragment } from 'react'
import { runsOf } from '@/lib/rich'
import { Linkify } from '@/components/ui/Linkify'
import { gifIn } from '@/lib/gifs'
import { flickIn } from '@/lib/flickLinks'
import { FlickEmbed } from '@/components/flicks/FlickEmbed'
import { inlinePicturesIn, pictureUrl, stickerIn, useNamedPictures } from '@/lib/stickers'
import type { NamedPicture } from '@/lib/stickers'
import { mentionBits } from '@/lib/mentions'
import { cn } from '@/lib/cn'
import type { Mark } from '@/lib/rich'

const look: Record<Mark, string> = {
  bold: 'font-bold',
  italic: 'italic',
  underline: 'underline underline-offset-2',
  strike: 'line-through',
}

/*
 * A message, drawn.
 *
 * Nothing here builds markup out of what somebody typed. `runsOf` hands
 * back pieces and the marks each piece wears, and they go into real
 * elements - which is the whole reason the parser returns runs rather than
 * a string of HTML. A platform where anybody can type a message is a
 * platform where somebody types a tag.
 *
 * A mention is drawn as a pill, in blue, and only when it names somebody
 * who is actually in this conversation: an `@word` that is nobody stays
 * the characters somebody typed, because a pill on a name that does not
 * exist is a link to nowhere wearing Kobblon's colour. Your own name is
 * drawn stronger - it is the one worth finding in a wall of text.
 *
 * A message that is one Klipy address is drawn as the picture it is, which
 * is how a GIF sent from the Launcher arrives here. A message that is one
 * sticker token - `:plunk-smug:` and nothing else - is drawn the same way,
 * from the list in `pictures_by_name` rather than from anything written
 * down here: a sticker travels as a name, so this is the side that knows
 * what the name looks like, and the Launcher's side knows its own.
 *
 * With words around it a token stays the characters somebody typed. Same
 * rule as the GIF, and the reason is the same - a picture drawn in place of
 * a sentence hides what was actually said.
 */
export function RichText({ text, people, me, wrapMention, onSticker, className }: {
  text: string
  /** Usernames, lowercased, who may be mentioned here. */
  people?: Set<string>
  me?: string | null
  /**
   * Makes a mention clickable, where the caller can.
   *
   * Not a `<Link>` in here. This component is mounted by the Workspace
   * too, which has no router, and `<Link>` outside one is the third of
   * the three things `CLAUDE.md` says took a panel down. So the website
   * hands over a wrapper and the Workspace hands over nothing, and the
   * pill is the same pill either way.
   */
  wrapMention?: (username: string, pill: ReactNode) => ReactNode
  /**
   * Makes a drawn sticker pressable, where the caller has something to
   * open. Staw: a sticker you see is a sticker you can have - "if u click
   * on it then u can have an option to favourite it as one of ur own".
   *
   * A callback rather than a card in here, for the same reason
   * `wrapMention` is one: this component is mounted by the Workspace, and
   * the card needs the signed-in account.
   */
  onSticker?: (one: NamedPicture) => void
  className?: string
}) {
  const named = useNamedPictures()
  const sticker = stickerIn(text, named)
  const gif = gifIn(text)
  /* The small ones, drawn where they sit. A sticker is the whole message
     and these are part of a sentence; the table says which a picture is. */
  const inline = inlinePicturesIn(named)

  /*
   * Only a made one is pressable. A built-in Plunk belongs to Kobblon and
   * there is nothing to keep: the card the press opens is "have this as
   * one of yours", and offering that for a sticker everybody already has
   * is a button that does nothing.
   */
  const pressable = (one: NamedPicture) => (one.pack === 'made' ? onSticker : undefined)

  if (sticker) return <Sticker one={sticker} onPress={pressable(sticker)} className={className} />
  if (gif) return <Gif url={gif} className={className} />

  /* A flick somebody shared. Same whole-line rule as the two above, and
     the card falls back to drawing nothing while it asks and when there
     is nothing there, so the address below still renders as a link. */
  const flick = flickIn(text)
  if (flick !== null) return <Shared number={flick} words={text} className={className} />

  /*
   * A line at a time, not the whole thing at once.
   *
   * This checked the entire text and nothing else, which was right while
   * a sticker could only ever *be* a message. It stopped being right the
   * moment a post could carry words and a picture: the wall composer puts
   * the attachment on its own line under what was typed, so a post
   * reading "new kobblon sticker feature" with a sticker under it failed
   * the whole-text test and showed somebody the raw token. Staw found it
   * on the forum with his own sticker in front of him.
   *
   * The rule is unchanged and now applied where it belongs: **a line that
   * is nothing but a token is the picture, a token with words around it
   * stays the characters somebody typed.** A GIF attached to a post had
   * exactly the same bug and this fixes both, because both are one test
   * on one line.
   */
  /* What `Words` needs, gathered once so the two paths cannot drift. */
  const rest = { people, me, wrapMention, inline }

  const lines = text.split('\n')
  if (lines.length > 1) {
    return (
      <span className={cn('block', className)}>
        {lines.map((line, at) => {
          const one = stickerIn(line, named)
          if (one) return <Sticker key={at} one={one} onPress={pressable(one)} />

          const address = gifIn(line)
          if (address) return <Gif key={at} url={address} />

          const shared = flickIn(line)
          if (shared !== null) return <Shared key={at} number={shared} words={line} />

          /* A blank line between two paragraphs is a gap, not a run. */
          if (!line.trim()) return <span key={at} className="block h-2" aria-hidden="true" />

          return <span key={at} className="block"><Words text={line} {...rest} /></span>
        })}
      </span>
    )
  }

  return <span className={className}><Words text={text} {...rest} /></span>
}

/**
 * A shared flick: the card, or the address it was before.
 *
 * `FlickEmbed` draws nothing while it is asking and nothing when the
 * flick is gone, and this is what stands behind it in both cases - a
 * link, which is what the message literally says. A card that is a grey
 * box for half a second and then a card is worse than a line of text
 * that becomes a card.
 */
function Shared({ number, words, className }: {
  number: number
  words: string
  className?: string
}) {
  return (
    <span className={cn('block', className)}>
      <FlickEmbed number={number} fallback={<Linkify>{words}</Linkify>} />
    </span>
  )
}

/** One sticker, drawn big, and pressable where the caller gave us a way. */
export function Sticker({ one, onPress, className }: {
  one: NamedPicture
  onPress?: (one: NamedPicture) => void
  className?: string
}) {
  /*
   * Bigger than a GIF and square, because that is what a sticker is:
   * Staw's drawings are 512 and they are the whole message. 128 is the
   * size a GIF settled at after he asked for them smaller, and a sticker
   * beside one should not be the louder of the two.
   */
  /* No `title` on the picture when it is inside the button below: the
     button has one, and two nested titles is two tips on the screen at
     once. Staw: "why we have two hover tips". */
  const picture = (
    <img
      src={pictureUrl(one.picture)}
      alt={one.label}
      title={onPress ? undefined : one.label}
      loading="lazy"
      className={cn('mt-0.5 h-32 w-32 object-contain', className)}
    />
  )

  /* Not a button unless it does something. A pointer over a picture that
     opens nothing is the control `docs/neoclassic.md` forbids. */
  if (!onPress) return picture

  return (
    <button
      type="button"
      onClick={() => onPress(one)}
      title={`${one.label}. Press to keep it.`}
      className="block rounded-xl transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      {picture}
    </button>
  )
}

export function Gif({ url, className }: { url: string; className?: string }) {
  return (
    <img
      src={url}
      alt="A GIF"
      loading="lazy"
      /*
       * Smaller than it was. Staw: "in friends chat we shall make the gifs
       * less big". A GIF at 224 pixels tall filled the dock and pushed the
       * conversation around it off the screen, so it read as the message
       * rather than as a thing inside one. Both bounds are set and the
       * aspect ratio is left to the picture.
       */
      className={cn(
        'mt-0.5 max-h-40 w-auto max-w-[220px] rounded-xl border-2 border-ink-line',
        className,
      )}
    />
  )
}

/** The words of one line: marks, mentions, inline pictures and links. */
function Words({ text, people, me, wrapMention, inline }: {
  text: string
  people?: Set<string>
  me?: string | null
  wrapMention?: (username: string, pill: ReactNode) => ReactNode
  inline: ReturnType<typeof inlinePicturesIn>
}) {
  return (
    <>
      {runsOf(text, inline).map((run, at) => {
        const dressed = run.marks.length
          ? cn(...run.marks.map((mark) => look[mark]))
          : undefined

        if (run.picture) {
          return (
            <img
              key={at}
              src={run.picture.url}
              alt={run.picture.alt}
              title={run.picture.alt}
              loading="lazy"
              /* Sized against the words around it rather than in pixels, so
                 it sits on the line at whatever size the text is. */
              className="inline-block h-[1.35em] w-auto -mt-[0.2em] align-middle"
            />
          )
        }

        const bits = people?.size
          ? mentionBits(run.text, (name) => people.has(name), me)
          : [{ text: run.text }]

        return (
          <Fragment key={at}>
            {bits.map((bit, which) => (
              'at' in bit ? (
                <Fragment key={which}>
                  {(wrapMention ?? ((_: string, pill: ReactNode) => pill))(
                    bit.text.replace(/^@/, ''),
                    <span
                      className={cn(
                        dressed, 'rounded-lg px-[0.2em] font-extrabold',
                        bit.me ? 'bg-brand/35 text-white' : 'bg-brand/20 text-brand-bright',
                      )}
                    >
                      {bit.text}
                    </span>,
                  )}
                </Fragment>
              ) : dressed ? (
                /* Staw: "if its written a link then it should be
                   clickable", everywhere. `Linkify` splits the plain runs
                   and renders the addresses as anchors; it never builds
                   markup, which is the rule this whole file exists for. */
                <span key={which} className={dressed}><Linkify>{bit.text}</Linkify></span>
              ) : (
                <Fragment key={which}><Linkify>{bit.text}</Linkify></Fragment>
              )
            ))}
          </Fragment>
        )
      })}
    </>
  )
}
