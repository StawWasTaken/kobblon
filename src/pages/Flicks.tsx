import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import {
  faPlus, faFlag, faTrash, faChevronDown, faMusic, faChevronLeft,
  faChevronRight, faVolumeHigh, faVolumeXmark,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/States'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { Confirm } from '@/components/ui/Confirm'
import { useToast } from '@/components/ui/Toast'
import { ReportDialog } from '@/components/social/ReportDialog'
import { PublishFlick } from '@/components/flicks/PublishFlick'
import { Reactions } from '@/components/social/Reactions'
import { useTitle } from '@/hooks/useTitle'
import { useAuth } from '@/hooks/useAuth'
import { profileLink } from '@/lib/links'
import { cn } from '@/lib/cn'
import {
  assetUrl, dropFlick, flickFeed, flickItemPoster, flickItemUrl, oneFlick,
  type Flick,
} from '@/lib/api'

/**
 * Flicks: what people made in a World, one at a time, all the way down.
 *
 * This was the sticker feed for a day. Staw kept the shape and changed
 * what is in it: "i want to turn it into something else rather than
 * deleting it, we could use it, same principle but for media". Keeping a
 * sticker moved to where it belonged - pressing one somebody sent you -
 * and the column it was browsed in turned out to be the right shape for
 * the pictures people were already taking and never showing anybody.
 *
 * The order is a shuffle of what this tab has not shown, not a ranking.
 * A platform a week old has no numbers to rank by honestly, and "most
 * watched first" means a flick posted today is never watched.
 *
 * `/flicks/:id` opens on one, which is what a link to a friend is and
 * what a report hands a moderator.
 */
export default function Flicks() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  useTitle('Flicks')

  const [pile, setPile] = useState<Flick[] | null>(null)
  const [posting, setPosting] = useState(false)
  const [done, setDone] = useState(false)
  /** Loud or not, for the whole column. Off to begin with, always. */
  const [loud, setLoud] = useState(false)
  const seen = useRef<string[]>([])
  const asking = useRef(false)

  const more = useCallback(async () => {
    if (asking.current || done) return
    asking.current = true
    try {
      const next = await flickFeed(seen.current, 8)
      seen.current = [...seen.current, ...next.map((one) => one.id)]
      if (!next.length) setDone(true)
      setPile((had) => [...(had ?? []), ...next])
    } finally {
      asking.current = false
    }
  }, [done])

  useEffect(() => {
    let live = true
    void (async () => {
      const first = id ? await oneFlick(id) : null
      if (!live) return
      if (first) seen.current = [first.id]
      const next = await flickFeed(seen.current, 8)
      if (!live) return
      seen.current = [...seen.current, ...next.map((one) => one.id)]
      setPile([...(first ? [first] : []), ...next])
      if (!next.length) setDone(true)
    })()
    return () => { live = false }
  }, [id])

  const forget = (which: string) =>
    setPile((had) => had?.filter((one) => one.id !== which) ?? had)

  return (
    <Page width="narrow" className="pb-0">
      <div className="mb-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-xl font-black">
            {/* Staw's own mark. One picture for Flicks, wherever Flicks
                is named: the rail, this heading, and the button in the
                Library that posts into it. */}
            <Icon name="flicks" className="h-6 w-6" />
            Flicks!
          </h1>
          <p className="text-note text-muted">
            Everything people made in a World. Scroll on!
          </p>
        </div>

        {/* One switch for the column, not one per flick. Somebody who
            turned the sound on wants it on for the next one too. */}
        <button
          type="button"
          onClick={() => setLoud((on) => !on)}
          aria-label={loud ? 'Turn the sound off' : 'Turn the sound on'}
          title={loud ? 'Sound on' : 'Sound off'}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-ink-line text-sm transition-colors hover:border-brand"
        >
          <Glyph icon={loud ? faVolumeHigh : faVolumeXmark} />
        </button>

        {!!profile && (
          <Button onClick={() => setPosting(true)}>
            <Glyph icon={faPlus} className="mr-1.5 text-mini" />
            Post one
          </Button>
        )}
      </div>

      <div
        onScroll={(e) => {
          const box = e.currentTarget
          if (box.scrollTop + box.clientHeight * 2 >= box.scrollHeight) void more()
        }}
        /* A narrow column rather than a wide box, for the same reason a
           phone is the shape it is: one thing at a time, the next a flick
           away. */
        className="mx-auto h-[min(78vh,42rem)] w-full max-w-sm snap-y snap-mandatory overflow-y-auto rounded-2xl border-2 border-ink-line bg-ink/40 kob-scroll"
      >
        {pile === null && (
          <p className="grid h-full place-items-center text-note text-muted">Looking…</p>
        )}

        {pile?.length === 0 && (
          <div className="grid h-full place-items-center p-6">
            <EmptyState
              mood="letsgo"
              title="Nothing in here yet!"
              body="Take a picture in a World and put it up. First one gets the whole feed."
              action={profile
                ? <Button onClick={() => setPosting(true)}>Post the first one</Button>
                : <Button to="/login">Sign in</Button>}
            />
          </div>
        )}

        {pile?.map((one) => (
          <One key={one.id} one={one} loud={loud} onGone={() => forget(one.id)} />
        ))}

        {!!pile?.length && done && (
          <p className="snap-start py-10 text-center text-note text-muted">
            That is the lot! Post one and it lands in here.
          </p>
        )}
      </div>

      <PublishFlick
        open={posting}
        onClose={() => setPosting(false)}
        onPublished={(made) => navigate(`/flicks/${made}`)}
      />
    </Page>
  )
}

/** One screen of the column. */
function One({ one, loud, onGone }: { one: Flick; loud: boolean; onGone: () => void }) {
  const toast = useToast()
  const [at, setAt] = useState(0)
  const [reporting, setReporting] = useState(false)
  const [asking, setAsking] = useState(false)
  const sound = useRef<HTMLAudioElement | null>(null)

  const item = one.items[Math.min(at, one.items.length - 1)]
  const pictures = one.items.length > 1

  /*
   * The track, under a set of pictures.
   *
   * It follows the switch rather than starting on its own: a page that
   * makes a noise before anybody asked is the page people close. The
   * address is signed at the moment of use because the asset bucket is
   * private - `uploads_read` lets anybody read an approved public one,
   * so it exists but has to be asked for.
   */
  useEffect(() => {
    if (!one.audio_path || !loud) {
      sound.current?.pause()
      sound.current = null
      return
    }
    let live = true
    void assetUrl(one.audio_path).then((url) => {
      if (!live || !url) return
      const audio = new Audio(url)
      audio.loop = true
      sound.current = audio
      void audio.play().catch(() => {})
    })
    return () => {
      live = false
      sound.current?.pause()
      sound.current = null
    }
  }, [one.audio_path, loud])

  if (!item) return null

  return (
    <section className="flex h-full snap-start flex-col gap-3 p-4">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-ink">
        {item.kind === 'clip' ? (
          <video
            src={flickItemUrl(item)}
            poster={flickItemPoster(item) ?? undefined}
            controls
            muted={!loud}
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
          />
        ) : (
          <img
            src={flickItemUrl(item)}
            alt={one.caption ?? 'A picture from a World'}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        )}

        {/* Through the set. Arrows rather than a swipe only: the column
            already owns the vertical gesture, so sideways needs a
            control somebody can see. */}
        {pictures && (
          <>
            <Step
              side="left"
              icon={faChevronLeft}
              off={at === 0}
              onPress={() => setAt((n) => Math.max(0, n - 1))}
            />
            <Step
              side="right"
              icon={faChevronRight}
              off={at >= one.items.length - 1}
              onPress={() => setAt((n) => Math.min(one.items.length - 1, n + 1))}
            />
            <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
              {one.items.map((_, n) => (
                <span
                  key={n}
                  aria-hidden="true"
                  className={cn(
                    'h-1.5 w-1.5 rounded-full transition-colors',
                    n === at ? 'bg-white' : 'bg-white/30',
                  )}
                />
              ))}
            </div>
          </>
        )}

        {!!item.world_name && (
          <span className="absolute left-2 top-2 rounded-lg bg-ink/80 px-2 py-1 text-xs font-bold">
            {item.world_name}
          </span>
        )}
      </div>

      {!!one.caption && <p className="text-note font-bold leading-snug">{one.caption}</p>}

      <div className="flex items-center gap-2">
        <Link
          to={profileLink({ username: one.owner_username })}
          className="flex min-w-0 flex-1 items-center gap-2 text-note text-muted hover:text-white"
        >
          <PersonAvatar
            person={{
              id: one.owner_id,
              display_name: one.owner_display_name || one.owner_username,
              avatar_url: one.owner_avatar_url,
            }}
            size="xs"
          />
          <span className="truncate">{one.owner_display_name || one.owner_username}</span>
        </Link>

        {/* The counts ride in on the row rather than being asked for
            per flick: eight flicks each asking about their own faces is
            eight round trips to draw one screen. */}
        <Reactions
          what={'flick' as 'post'}
          which={one.id}
          counts={one.faces ?? []}
        />

        <Menu
          label="More"
          align="right"
          trigger={<MoreButton size="sm" />}
          items={[
            {
              label: 'Copy its link',
              onSelect: () => {
                void navigator.clipboard.writeText(`${location.origin}/flicks/${one.id}`)
                toast('Link copied!', 'success')
              },
            },
            ...(one.mine
              ? [{ label: 'Take it down', icon: faTrash, danger: true, onSelect: () => setAsking(true) }]
              : [{ label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) }]),
          ]}
        />
      </div>

      {/* The credit stays on the flick, which is half the reason a track
          is a reference and not a copy. */}
      {!!one.audio_name && (
        <p className="flex items-center gap-1.5 truncate text-xs text-muted">
          <Glyph icon={faMusic} />
          {one.audio_name}
          {!!one.audio_maker && ` · ${one.audio_maker}`}
        </p>
      )}

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <Glyph icon={faChevronDown} />
        Keep scrolling!
      </p>

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="flick"
        targetId={one.id}
        targetName={one.caption ?? 'A flick'}
      />

      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title="Take it out of Flicks?"
        lead="Your pictures stay in your Library. Only the post goes."
        confirmText="Take it down"
        tone="danger"
        onConfirm={async () => {
          try {
            await dropFlick(one.id)
            toast('Gone!', 'success')
            onGone()
          } catch (err) {
            toast((err as Error).message, 'error')
          }
        }}
      />
    </section>
  )
}

/** One of the two arrows through a set of pictures. */
function Step({ side, icon, off, onPress }: {
  side: 'left' | 'right'
  icon: typeof faChevronLeft
  off: boolean
  onPress: () => void
}) {
  if (off) return null
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={side === 'left' ? 'The one before' : 'The next one'}
      className={cn(
        'absolute top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-ink/70 text-sm transition-colors hover:bg-ink',
        side === 'left' ? 'left-2' : 'right-2',
      )}
    >
      <Glyph icon={icon} />
    </button>
  )
}
