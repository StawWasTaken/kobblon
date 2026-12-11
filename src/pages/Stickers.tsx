import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faBookmark, faPlus, faFlag, faTrash, faChevronDown,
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
import { MakeSticker } from '@/components/stickers/MakeSticker'
import { useTitle } from '@/hooks/useTitle'
import { useAuth } from '@/hooks/useAuth'
import {
  betaState, dropSticker, myStickers, oneSticker, saveSticker, stickerFeed,
  stickerUrl, unsaveSticker, type StickerRow,
} from '@/lib/api'

/**
 * Stickers, one at a time, all the way down.
 *
 * Staw asked for this shape by name: stickers "tiktok style". So it is a
 * column you flick through rather than a grid you scan - one sticker
 * filling the screen, the next one a swipe away, and the only two things
 * to do on each are keep it and look at who made it.
 *
 * The order is a shuffle of what this tab has not shown yet, not a
 * popularity sort. A platform a week old has no numbers to sort by
 * honestly, and "most saved" means a sticker made today is never seen and
 * therefore never saved. 0392 holds the reasoning.
 *
 * `/stickers/:id` opens on one, which is what a report links a moderator
 * to and what somebody pastes to a friend.
 */
export default function Stickers() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const toast = useToast()
  useTitle('Stickers')

  const [beta, setBeta] = useState<{ in_it: boolean; running: boolean } | null>(null)
  const [pile, setPile] = useState<StickerRow[] | null>(null)
  const [mine, setMine] = useState<StickerRow[]>([])
  const [making, setMaking] = useState(false)
  const [done, setDone] = useState(false)
  /** Ids this tab has shown, so the shuffle keeps producing something new. */
  const seen = useRef<string[]>([])
  const asking = useRef(false)

  useEffect(() => { void betaState('stickers').then(setBeta) }, [])

  const more = useCallback(async () => {
    if (asking.current || done) return
    asking.current = true
    try {
      const next = await stickerFeed(seen.current, 12)
      seen.current = [...seen.current, ...next.map((one) => one.id)]
      if (!next.length) setDone(true)
      setPile((had) => [...(had ?? []), ...next])
    } finally {
      asking.current = false
    }
  }, [done])

  /* The first load, and the one it opens on. A sticker named in the
     address goes first and is marked as seen, so the shuffle does not hand
     it back a second time further down. */
  useEffect(() => {
    if (!beta?.in_it) return
    let live = true
    void (async () => {
      const first = id ? await oneSticker(id) : null
      if (!live) return
      if (first) seen.current = [first.id]
      const next = await stickerFeed(seen.current, 12)
      if (!live) return
      seen.current = [...seen.current, ...next.map((one) => one.id)]
      setPile([...(first ? [first] : []), ...next])
      if (!next.length) setDone(true)
    })()
    return () => { live = false }
  }, [beta?.in_it, id])

  const loadMine = useCallback(() => { void myStickers(60).then(setMine) }, [])
  useEffect(() => { if (beta?.in_it) loadMine() }, [beta?.in_it, loadMine])

  const keep = async (one: StickerRow) => {
    const want = !one.kept
    /* Moved before the answer, because a feed you flick through cannot
       wait a round trip to show that you pressed something. */
    setPile((had) => had?.map((row) => (
      row.id === one.id ? { ...row, kept: want, saves: row.saves + (want ? 1 : -1) } : row
    )) ?? had)
    try {
      const now = want ? await saveSticker(one.id) : await unsaveSticker(one.id)
      setPile((had) => had?.map((row) => (row.id === one.id ? { ...row, saves: now } : row)) ?? had)
    } catch (err) {
      setPile((had) => had?.map((row) => (
        row.id === one.id ? { ...row, kept: !want, saves: one.saves } : row
      )) ?? had)
      toast((err as Error).message, 'error')
    }
  }

  if (beta && !beta.in_it) {
    return (
      <Page width="narrow">
        <EmptyState
          mood="construction"
          title={beta.running ? 'Stickers are still in testing!' : 'The sticker beta is over!'}
          body={beta.running
            ? 'Half of Kobblon is trying them out first. Yours are coming.'
            : 'They are being finished off. Back soon!'}
        />
      </Page>
    )
  }

  return (
    <Page width="narrow" className="pb-0">
      {/* Yours, across the top, because the feed below is deliberately
          everybody else's: a column that shows you your own work is a
          column with nothing to find in it. */}
      <div className="mb-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-black">Stickers!</h1>
          <p className="text-note text-muted">
            Flick through, keep the good ones, make your own.
          </p>
        </div>
        <Button onClick={() => setMaking(true)}>
          <Glyph icon={faPlus} className="mr-1.5 text-mini" />
          Make one
        </Button>
      </div>

      {!!mine.length && (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-black uppercase tracking-wide text-muted">
            Yours
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 kob-scroll">
            {mine.map((one) => (
              <Yours key={one.id} one={one} onDropped={loadMine} />
            ))}
          </div>
        </div>
      )}

      {/* One per screen, snapped, so a flick lands on a sticker rather
          than between two. */}
      <div
        onScroll={(e) => {
          const box = e.currentTarget
          if (box.scrollTop + box.clientHeight * 2 >= box.scrollHeight) void more()
        }}
        /* A narrow column rather than a wide box. One sticker fills it,
           the next is a flick away, and a sticker is square so a panel
           twice as wide as it is tall leaves it swimming in nothing. */
        className="mx-auto h-[min(76vh,38rem)] w-full max-w-sm snap-y snap-mandatory overflow-y-auto rounded-2xl border-2 border-ink-line bg-ink/40 kob-scroll"
      >
        {pile === null && (
          <p className="grid h-full place-items-center text-note text-muted">Looking…</p>
        )}

        {pile?.length === 0 && (
          <div className="grid h-full place-items-center p-6">
            <EmptyState
              mood="letsgo"
              title="Nobody has made one yet!"
              body="Be the first. Any picture of yours turns into a sticker."
              action={<Button onClick={() => setMaking(true)}>Make the first one</Button>}
            />
          </div>
        )}

        {pile?.map((one) => (
          <One key={one.id} one={one} me={profile?.id ?? null} onKeep={() => keep(one)} />
        ))}

        {!!pile?.length && done && (
          <p className="snap-start py-10 text-center text-note text-muted">
            That is all of them! Make one and it goes in here.
          </p>
        )}
      </div>

      <MakeSticker
        open={making}
        onClose={() => setMaking(false)}
        onMade={() => { loadMine(); navigate('/stickers') }}
      />
    </Page>
  )
}

/** One of yours, along the strip at the top. */
function Yours({ one, onDropped }: { one: StickerRow; onDropped: () => void }) {
  const toast = useToast()
  const [asking, setAsking] = useState(false)

  return (
    <>
      <div className="group relative shrink-0">
        <img
          src={stickerUrl(one.path)}
          alt={one.label}
          title={one.label}
          className="h-16 w-16 rounded-lg border-2 border-ink-line bg-ink object-contain p-1"
        />
        <button
          type="button"
          onClick={() => setAsking(true)}
          aria-label={`Drop ${one.label}`}
          className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full border-2 border-ink bg-ink-raised text-mini opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger"
        >
          <Glyph icon={faTrash} />
        </button>
      </div>

      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title={`Drop ${one.label}?`}
        lead="It goes for good, and stops drawing in messages you already sent."
        confirmText="Drop it"
        tone="danger"
        onConfirm={async () => {
          try {
            await dropSticker(one.id)
            toast('Gone!', 'success')
            onDropped()
          } catch (err) {
            toast((err as Error).message, 'error')
          }
        }}
      />
    </>
  )
}

/** One screen of the column. */
function One({ one, me, onKeep }: {
  one: StickerRow
  me: string | null
  onKeep: () => void
}) {
  const [reporting, setReporting] = useState(false)

  return (
    <section className="flex h-full snap-start flex-col items-center justify-center gap-4 p-5">
      <img
        src={stickerUrl(one.path)}
        alt={one.label}
        className="max-h-[48%] w-auto max-w-[80%] object-contain drop-shadow-xl"
      />

      <div className="text-center">
        <p className="text-base font-black">{one.label}</p>
        <Link
          to={`/u/${one.maker_username}`}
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
        <Button
          variant={one.kept ? 'yes' : 'brand'}
          onClick={onKeep}
          disabled={!me}
        >
          <Glyph icon={faBookmark} className="mr-1.5 text-mini" />
          {one.kept ? 'Kept!' : 'Keep it'}
          <span className="ml-1.5 opacity-70">{one.saves}</span>
        </Button>

        <Menu
          label="More"
          align="right"
          trigger={<MoreButton size="sm" />}
          items={[
            { label: 'Copy its link', onSelect: () => {
              void navigator.clipboard.writeText(`${location.origin}/stickers/${one.id}`)
            } },
            { label: 'Report it', icon: faFlag, onSelect: () => setReporting(true) },
          ]}
        />
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Glyph icon={faChevronDown} />
        Keep scrolling!
      </p>

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="sticker"
        targetId={one.id}
        targetName={one.label}
      />
    </section>
  )
}
