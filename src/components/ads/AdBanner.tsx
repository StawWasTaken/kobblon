import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faRectangleAd, faArrowRight, faFlag } from '@fortawesome/free-solid-svg-icons'
import { ReportDialog } from '@/components/social/ReportDialog'
import { useAuth } from '@/hooks/useAuth'
import { assetUrl, pickAd, recordAdClick } from '@/lib/api'
import type { AdSize, ShownAd } from '@/lib/api'
import { AD_SIZES } from '@/lib/ads'
import { cn } from '@/lib/cn'
import { overlayChip, overlayButton } from '@/lib/overlay'

/*
 * Ads on a page.
 *
 * A page can hold more than one, and two slots showing the same picture reads
 * as one ad repeated rather than as advertising. So the asking is done in one
 * place: requests are taken in turn, each one is told what is already on the
 * page, and the database passes over those while it has anything else to
 * show. Slots still ask for themselves, which keeps each one honest about
 * what it is showing.
 */
type Asker = (size: AdSize, spaceId?: string | null) => Promise<ShownAd | null>

const AdsOnPage = createContext<Asker>(
  (size, spaceId) => pickAd(size, spaceId ?? null),
)

/*
 * A room with no advertising in it.
 *
 * The applications session, round 117: the Launcher mounts our `Discover`
 * and Staw wants it "without the ad". They were hiding the slot from
 * outside with a stylesheet, and said so plainly: "that works and it is
 * rude. We are overruling a page from the outside, and the slot still
 * mounts, still asks for an ad, and still counts whatever it counts - it
 * just is not drawn."
 *
 * They were right that it is our job. With this round a slot, so nothing
 * is asked for, nothing is counted and nothing is drawn: the page says
 * there are no ads here in its own words, and `AdBanner` returns null
 * before it reaches the database.
 */
export function AdsOff({ children }: { children: React.ReactNode }) {
  return <NoAds.Provider value>{children}</NoAds.Provider>
}

const NoAds = createContext(false)

/** Whether this part of the tree shows advertising at all. */
export const useAdsAllowed = () => !useContext(NoAds)

export function AdsProvider({ children }: { children: React.ReactNode }) {
  const shown = useRef<Set<string>>(new Set())
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  const ask = useMemo<Asker>(() => (size, spaceId) => {
    const next = queue.current.then(async () => {
      const found = await pickAd(size, spaceId ?? null, [...shown.current])
      if (found) shown.current.add(found.id)
      return found
    })
    // One slot failing must not jam the queue behind it.
    queue.current = next.catch(() => null)
    return next
  }, [])

  return <AdsOnPage.Provider value={ask}>{children}</AdsOnPage.Provider>
}

/*
 * A slot with nothing in it.
 *
 * It used to be a dashed outline with grey text in the middle, which reads as
 * a page that has not finished loading rather than as space somebody can buy.
 * So it is a card like every other card here - same edge, same lift - and it
 * says what the space is and what to do about it. A wide slot sets it out in
 * a row; a tall or a box one is 160 or 300 across, so there it stacks.
 */
export function EmptySlot({ wide, frame }: { wide: boolean; frame: React.CSSProperties }) {
  return (
    <Link
      to="/create/ads"
      style={frame}
      className={cn(
        'group mx-auto flex w-full items-center rounded-xl border-2 border-ink-line',
        'bg-ink-card px-4 transition-colors hover:border-brand/60 hover:bg-ink-hover',
        wide ? 'gap-3 text-left' : 'flex-col justify-center gap-2 py-4 text-center',
      )}
    >
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand',
          wide ? 'h-10 w-10 text-base' : 'h-9 w-9 text-sm',
        )}
      >
        <Glyph icon={faRectangleAd} />
      </span>

      <span className={cn('min-w-0', wide && 'flex-1')}>
        <span className="block text-sm font-bold leading-tight">This space is for an ad</span>
        <span className="mt-0.5 block text-mini leading-tight text-muted">
          {wide ? 'Put your work in front of players on Kobblon' : 'Reach players on Kobblon'}
        </span>
      </span>

      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-ink-line px-2.5 py-1',
          'text-mini font-bold text-link transition-colors group-hover:border-brand/60',
        )}
      >
        {wide ? 'Put your work here' : 'Start an ad'}
        <Glyph icon={faArrowRight} className="text-mark transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}

/**
 * The one ad for a slot of this size, and the link to its picture. Asking is
 * what counts a view, so it happens once per slot and never in a loop.
 */
export function useAd(size: AdSize, spaceId?: string | null) {
  const ask = useContext(AdsOnPage)
  const allowed = useAdsAllowed()
  const [ad, setAd] = useState<ShownAd | null>(null)
  const [picture, setPicture] = useState<string | null>(null)
  const [asked, setAsked] = useState(false)

  useEffect(() => {
    let live = true
    /* Inside an `AdsOff`, nothing is asked for, so nothing is counted. */
    if (!allowed) { setAsked(true); return }

    ask(size, spaceId)
      .then(async (found) => {
        if (!live) return
        setAsked(true)
        if (!found) return
        const url = await assetUrl(found.file_path, 3600).catch(() => null)
        if (!live || !url) return
        setAd(found)
        setPicture(url)
      })
      .catch(() => { if (live) setAsked(true) })

    return () => { live = false }
  }, [ask, size, spaceId, allowed])

  return { ad, picture, asked }
}

/**
 * An ad in a page.
 *
 * It sits in the page rather than beside it, in a frame that says what it is:
 * a thin panel, a small word above it, and the thing itself. Nothing about it
 * pretends to be part of what the page is for.
 */
export function AdBanner({
  size = 'banner', className, quiet, fill, spaceId,
}: {
  size?: AdSize
  className?: string
  /** Leave nothing behind when there is no ad, rather than inviting one. */
  quiet?: boolean
  /** Take the shape of whatever holds it, for a slot in a grid. */
  fill?: boolean
  /** The Space this slot sits in, which is what earns a share of the view. */
  spaceId?: string | null
}) {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [reporting, setReporting] = useState(false)
  const allowed = useAdsAllowed()
  const { ad, picture, asked } = useAd(size, spaceId)

  const shape = AD_SIZES[size]
  /*
   * A tall one is six hundred pixels high, which is taller than plenty of
   * screens. Capping its height against the window keeps the whole of it on
   * screen: the shape is held, so it simply comes out smaller rather than
   * losing its bottom.
   */
  const frame = fill
    ? { width: '100%', height: '100%' }
    : {
        maxWidth: shape.w,
        aspectRatio: `${shape.w} / ${shape.h}`,
        ...(shape.h > 300 ? { maxHeight: 'calc(100dvh - 6rem)' } : {}),
      }

  /* An `AdsOff` means nothing here, not even the slot that invites one. */
  if (!allowed) return null
  if (!asked || (!ad && quiet)) return null

  return (
    <aside
      className={cn('mx-auto w-full', fill && 'h-full', className)}
      aria-label="Advertisement"
    >
      <div
        className={cn('group relative mx-auto', fill && 'h-full')}
        style={fill ? undefined : { maxWidth: shape.w }}
      >
        {ad && picture ? (
          <>
            <button
              onClick={async () => {
                await recordAdClick(ad.id).catch(() => {})
                if (/^https?:\/\//i.test(ad.target_path)) {
                  window.open(ad.target_path, '_blank', 'noopener,noreferrer')
                } else {
                  navigate(ad.target_path)
                }
              }}
              style={frame}
              className="relative block w-full overflow-hidden rounded-xl border-2 border-ink-line bg-ink-card transition-colors hover:border-brand/60"
            >
              <img
                src={picture}
                alt={ad.name}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />

              {/* The word sits on the ad rather than over the page, so it is
                  plain what it belongs to. */}
              {/* A picture can be any colour and so can the page, so the
                  mark is a soft dark pill with a light edge: it reads on
                  anything rather than becoming a black square on a light
                  page. */}
              <span className={cn('absolute left-1.5 top-1.5', overlayChip)}>Ad</span>
            </button>

            {/* Anybody who is shown an ad can say something about it. */}
            {profile && (
              <button
                onClick={() => setReporting(true)}
                aria-label={`Report the ad ${ad.name}`}
                title="Report this ad"
                className={cn(
                  'absolute right-1.5 top-1.5 h-6 w-6 text-tiny opacity-0',
                  'focus-visible:opacity-100 group-hover:opacity-100 sm:opacity-70',
                  overlayButton,
                )}
              >
                <Glyph icon={faFlag} />
              </button>
            )}

            <ReportDialog
              open={reporting}
              onClose={() => setReporting(false)}
              targetType="ad"
              targetId={ad.id}
              targetName={`the ad "${ad.name}"`}
            />
          </>
        ) : (
          <EmptySlot wide={size === 'banner'} frame={frame} />
        )}
      </div>
    </aside>
  )
}
