import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Glyph } from '@/components/brand/Glyph'
import {
  faXmark, faPaperPlane, faHeading, faBold, faItalic, faStrikethrough,
  faQuoteRight, faCode, faListUl, faListOl, faMinus, faCircleInfo, faPaperclip,
  faPlay,
} from '@fortawesome/free-solid-svg-icons'
import { Link } from 'react-router-dom'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { forumImageUrl, uploadForumImage, isForumClip } from '@/lib/api'
import { cn } from '@/lib/cn'

/**
 * Writing something, with pictures.
 *
 * One composer for a topic and for a reply, because they are the same act
 * with a different number of fields, and two of these is two places for
 * "four pictures at most" to be a different number.
 *
 * **The pictures go up before the post does.** A file that is uploaded as
 * part of submitting means a failed upload loses what somebody typed, and
 * a post with half its attachments is worse than one that refused. So each
 * picture is put up as it is chosen, the thumbnail shows what is actually
 * stored rather than a local preview that may never have landed, and the
 * post carries the paths.
 *
 * The ceiling is enforced here *and* in the database. Not belt and braces
 * for its own sake: this one is so somebody is told before they wait for an
 * upload, and that one is because a rule that only exists in a browser is
 * not a rule.
 */
const MOST = 4

/*
 * Forty megabytes, because Staw asked for forty and because a clip is not a
 * picture: two was a sensible ceiling for a screenshot and no ceiling at all
 * for thirty seconds of footage.
 *
 * It is the same number as the `forum` bucket's own limit in 0284, said
 * twice on purpose. This one exists so somebody is told before they wait for
 * an upload; that one is the rule, because a rule that only exists in a
 * browser is not a rule. If they ever disagree, the bucket wins and the
 * composer is the one that is wrong.
 */
const BIGGEST = 40 * 1024 * 1024

/*
 * What a browser can be asked for.
 *
 * `video/quicktime` is in here and in the bucket because a Mac or an iPhone
 * hands `.mov` over by default and refusing it at the door would be refusing
 * most of what gets dragged in. Whether a given `.mov` plays back depends on
 * the codec inside it, which nothing here can see - so it is allowed, it may
 * not play, and the composer shows the frame back rather than a tick so
 * somebody finds out before posting rather than after.
 */
const TAKES = [
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
].join(',')

const megabytes = (bytes: number) => `${Math.round(bytes / (1024 * 1024))}MB`

/*
 * The toolbar.
 *
 * Each of these writes a mark that `Markup` reads back, and that is the
 * whole rule it had to satisfy: a button that produces something nothing
 * renders is a control that implies the runtime does something it does not.
 * The set is small because the renderer's is small, and they are the same
 * list on purpose - the day one grows, the other has to in the same change.
 *
 * `wrap` goes either side of what is selected; `line` goes at the front of
 * the line. A picture is not here: it is an attachment, which goes through
 * our bucket and our size limit rather than a URL somebody pasted, so it
 * keeps the button it already had.
 */
type Mark =
  | { icon: typeof faBold; title: string; wrap: string }
  | { icon: typeof faBold; title: string; line: string }
  | { icon: typeof faBold; title: string; block: string }

const MARKS: Mark[][] = [
  [
    { icon: faHeading, title: 'Heading', line: '## ' },
    { icon: faBold, title: 'Bold', wrap: '**' },
    { icon: faItalic, title: 'Italic', wrap: '*' },
    { icon: faStrikethrough, title: 'Crossed out', wrap: '~~' },
  ],
  [
    { icon: faQuoteRight, title: 'Quote', line: '> ' },
    { icon: faCode, title: 'Code', wrap: '`' },
  ],
  [
    { icon: faListUl, title: 'List', line: '- ' },
    { icon: faListOl, title: 'Numbered list', line: '1. ' },
    { icon: faMinus, title: 'A line across', block: '\n---\n' },
  ],
]

export function Composer({
  placeholder, action, withTitle, busy, onSend, onCancel, autoFocus, compact,
  initial, initialImages, keepOnSend, insert,
}: {
  placeholder: string
  /** What the button says. "Post it", "Reply". */
  action: string
  withTitle?: { value: string; onChange: (next: string) => void }
  busy?: boolean
  onSend: (body: string, images: string[]) => Promise<void> | void
  onCancel?: () => void
  autoFocus?: boolean
  compact?: boolean
  /**
   * What is already in the box: an edit opening on what was written.
   *
   * The initial value of the state and nothing more - it is not watched.
   * Watching it would mean an edit being typed is thrown away the moment
   * the thread reloads underneath it, and a reply box that refills itself
   * from a prop is a reply box that cannot be cleared. Which post is being
   * edited is decided by the caller mounting a different composer, and the
   * `key` on it is what makes a second edit open on the right words.
   */
  initial?: string
  /**
   * What is already attached: an edit opening on the pictures and clips
   * that were posted with it.
   *
   * The initial value of the state and nothing more, for the same reason
   * `initial` is - watching it would throw away an attachment somebody
   * has just taken off the moment the thread reloads underneath them.
   * These are paths already in the bucket, so they are shown and sent the
   * same way a freshly uploaded one is; nothing is re-uploaded.
   */
  initialImages?: string[]
  /**
   * Leave what was typed in place after a send that worked.
   *
   * For an edit, whose box is taken away by the caller the moment the save
   * lands - clearing it first is a flash of an empty box on the way out.
   */
  keepOnSend?: boolean
  /**
   * Something to drop into the box without taking what is already in it:
   * a quoted post.
   *
   * It carries `at` - a counter the caller bumps on every quote - because
   * the text alone cannot say "again": quoting the same post twice is the
   * same string, and an effect watching the string would fire once and
   * then never. That is the shape this project keeps getting wrong in the
   * other direction, and the token is the fix either way.
   *
   * Appended rather than assigned, so a half-written reply survives
   * somebody deciding to quote something.
   */
  insert?: { text: string; at: number } | null
}) {
  const { profile } = useAuth()
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const [body, setBody] = useState(initial ?? '')
  const [images, setImages] = useState<string[]>(initialImages ?? [])
  const [putting, setPutting] = useState(false)

  /*
   * A quote landing in the box. Watched on the counter and nothing else.
   */
  const at = insert?.at ?? 0
  useEffect(() => {
    if (!at || !insert?.text) return
    setBody((had) => (had.trim() ? `${had.replace(/\s*$/, '')}\n\n${insert.text}` : insert.text))
    const box2 = box.current
    if (box2) {
      box2.focus()
      /* The caret after the quote, not before it: the reply goes below. */
      requestAnimationFrame(() => {
        box2.selectionStart = box2.selectionEnd = box2.value.length
        box2.scrollTop = box2.scrollHeight
      })
    }
    /* eslint-disable-next-line react-hooks/exhaustive-deps -- the counter is the event */
  }, [at])

  /*
   * Signed out, this is not a disabled box: a textarea you cannot type in
   * is a thing that looks broken. It is the sentence saying what to do, and
   * the way to do it.
   */
  if (!profile) {
    return (
      <div className="kob-cut-lg border-2 border-white/10 bg-ink-card/60 p-4 text-center">
        <p className="text-sm text-white/60">
          You need an account to post on the forum. Reading it needs nothing.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Button to="/signup" size="sm" variant="yes">Make an account</Button>
          <Button to="/login" size="sm" variant="subtle">Log in</Button>
        </div>
      </div>
    )
  }

  const choose = async (chosen: FileList | null) => {
    if (!chosen?.length) return
    const room = MOST - images.length
    if (room <= 0) {
      toast('Four attachments at most.', 'info')
      return
    }

    setPutting(true)
    try {
      for (const one of Array.from(chosen).slice(0, room)) {
        if (!one.type.startsWith('image/') && !one.type.startsWith('video/')) {
          toast('Pictures and clips only.', 'info')
          continue
        }
        if (one.size > BIGGEST) {
          toast(`${one.name} is ${megabytes(one.size)}; forty is the most.`, 'info')
          continue
        }
        const path = await uploadForumImage(one, profile.id)
        setImages((had) => [...had, path])
      }
    } catch (wrong) {
      toast(wrong instanceof Error ? wrong.message : 'That did not go up.', 'error')
    } finally {
      setPutting(false)
      if (file.current) file.current.value = ''
    }
  }

  /*
   * Applying a mark.
   *
   * It goes through the textarea's own selection rather than keeping a
   * cursor of our own, because the cursor that matters is the one the
   * person can see, and a second one kept in state is a value captured
   * before the thing that decides it - they move the caret, we do not hear
   * about it, and the next button writes in the wrong place.
   */
  const put = (mark: Mark) => {
    const node = box.current
    if (!node) return
    const from = node.selectionStart
    const to = node.selectionEnd
    const chosen = body.slice(from, to)

    let next: string
    let caret: number

    if ('wrap' in mark) {
      next = body.slice(0, from) + mark.wrap + (chosen || '') + mark.wrap + body.slice(to)
      caret = from + mark.wrap.length + chosen.length
    } else if ('block' in mark) {
      next = body.slice(0, from) + mark.block + body.slice(to)
      caret = from + mark.block.length
    } else {
      // At the front of every line the selection touches, not just the first.
      const lineFrom = body.lastIndexOf('\n', from - 1) + 1
      const head = body.slice(0, lineFrom)
      const middle = body.slice(lineFrom, to)
      const tail = body.slice(to)
      const marked = middle.split('\n').map((one) => mark.line + one).join('\n')
      next = head + marked + tail
      caret = head.length + marked.length
    }

    setBody(next)
    /* After React has written the new value, or the caret is set on the old
       one and jumps back the moment it re-renders. */
    requestAnimationFrame(() => {
      node.focus()
      node.setSelectionRange(caret, caret)
    })
  }

  const send = async () => {
    if (!body.trim()) return
    /*
     * Cleared only if it actually went. It used to clear unconditionally,
     * which meant a reply refused by the server - a closed topic, a
     * suspension, a dropped connection - took what somebody had written
     * with it and left a toast where the words had been. So the callers
     * throw after they have said what went wrong, and this keeps the box
     * exactly as it was.
     */
    try {
      await onSend(body.trim(), images)
    } catch {
      return
    }
    if (keepOnSend) return
    setBody('')
    setImages([])
  }

  const titleTooShort = withTitle ? withTitle.value.trim().length < 6 : false

  return (
    <div className={cn(
      'kob-cut-lg border-2 border-white/10 bg-ink-card/60',
      compact ? 'p-3' : 'p-4 sm:p-4',
    )}>
      {withTitle && (
        <input
          value={withTitle.value}
          onChange={(e) => withTitle.onChange(e.target.value)}
          placeholder="What is it about? Say it in one line."
          maxLength={140}
          autoFocus={autoFocus}
          className="mb-3 w-full rounded-xl border-2 border-ink-line bg-ink/40 px-4 py-3 font-display text-lg font-extrabold text-white outline-none transition-colors placeholder:font-bold placeholder:text-white/25 focus:border-brand"
        />
      )}

      {/* Same lid as `Pen`: the house stroke, filled with the stroke's own
          colour. This one runs the width of the box because it is a row of
          mark buttons rather than three pickers, but it is the same shape
          and the same two colours. */}
      <div className="-mb-[2px] flex flex-wrap items-center gap-1 rounded-t-xl border-2 border-b-0 border-ink-line bg-ink-line px-2 py-1.5">
        {MARKS.map((group, at) => (
          <span key={at} className="flex items-center gap-0.5">
            {at > 0 && <span className="mx-1 h-4 w-px bg-white/10" />}
            {group.map((mark) => (
              <button
                key={mark.title}
                type="button"
                title={mark.title}
                aria-label={mark.title}
                onClick={() => put(mark)}
                className="grid h-7 w-7 place-items-center rounded-lg text-white/45 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Glyph icon={mark.icon} className="text-xs" />
              </button>
            ))}
          </span>
        ))}
      </div>

      <textarea
        ref={box}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        rows={compact ? 3 : 7}
        maxLength={12000}
        autoFocus={autoFocus && !withTitle}
        className="w-full resize-y rounded-xl rounded-tl-none border-2 border-ink-line bg-ink/40 px-4 py-3 text-lede leading-relaxed text-white outline-none transition-colors placeholder:text-white/25 focus:border-brand"
      />

      {images.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {images.map((path) => (
            <li key={path}>
              <Thumb path={path} onDrop={() => setImages((had) => had.filter((p) => p !== path))} />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref={file}
          type="file"
          accept={TAKES}
          multiple
          hidden
          onChange={(e) => choose(e.target.files)}
        />
        <Button
          size="sm"
          variant="subtle"
          icon={faPaperclip}
          onClick={() => file.current?.click()}
          disabled={putting || images.length >= MOST}
          loading={putting}
        >
          {images.length ? `${images.length}/${MOST}` : 'Add a picture or clip'}
        </Button>

        <span className="text-xs text-white/30">Up to 40MB each</span>

        <span className="ml-auto flex items-center gap-2">
          {onCancel && (
            <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
          )}
          <Button
            size="sm"
            variant="yes"
            icon={faPaperPlane}
            onClick={send}
            loading={busy}
            disabled={!body.trim() || titleTooShort || putting}
          >
            {action}
          </Button>
        </span>
      </div>

      {withTitle && titleTooShort && withTitle.value.trim().length > 0 && (
        <p className="mt-2 text-xs text-white/40">A title wants at least six characters.</p>
      )}

      {/*
       * What the rules are, before it is posted rather than after.
       *
       * It links the Community Guidelines, which is a page that exists -
       * there is no separate set of forum rules and saying there was would
       * be inventing a page. Kobby reads every post either way, and saying
       * so is fairer than letting somebody find out.
       */}
      {withTitle && (
        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-white/35">
          <Glyph icon={faCircleInfo} className="mt-0.5 shrink-0 text-white/25" />
          <span>
            Kobby reads everything posted here, and the{' '}
            <Link to="/guidelines" className="font-bold text-white/55 underline-offset-2 hover:text-brand-bright hover:underline">
              Community Guidelines
            </Link>{' '}
            apply the same as everywhere else on Kobblon.
          </span>
        </p>
      )}
    </div>
  )
}

function Thumb({ path, onDrop }: { path: string; onDrop: () => void }) {
  return (
    <span className="group relative block h-20 w-20 overflow-hidden rounded-xl border-2 border-white/10 bg-media">
      {/*
        * The thumbnail is what is actually stored rather than a local
        * preview, for a clip as much as for a picture: `preload="metadata"`
        * asks the bucket for the first frame, so a file that went up and
        * cannot be played back shows an empty box here instead of showing a
        * tick and failing in the thread.
        */}
      {isForumClip(path) ? (
        <>
          <video
            src={forumImageUrl(path)}
            preload="metadata"
            muted
            playsInline
            className="h-full w-full object-cover"
          />
          <span className="pointer-events-none absolute inset-0 grid place-items-center bg-ink/30">
            <Glyph icon={faPlay} className="text-xs text-white/90" />
          </span>
        </>
      ) : (
        <img
          src={forumImageUrl(path)}
          alt="Attached"
          className="h-full w-full object-cover"
        />
      )}
      <button
        type="button"
        onClick={onDrop}
        aria-label="Take this picture off"
        className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-lg bg-ink/80 text-white/70 opacity-0 transition-opacity hover:text-white group-hover:opacity-100 focus-visible:opacity-100"
      >
        <Glyph icon={faXmark} className="text-xs" />
      </button>
    </span>
  )
}
