import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  faAward, faBagShopping, faEye, faEyeSlash, faFlag, faLink, faLock, faPen,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import { Picture } from '@/components/brand/Picture'
import { Button } from '@/components/ui/Button'
import { BuyButton } from '@/components/money/BuyButton'
import { BuyDialog } from '@/components/catalog/BuyDialog'
import { Slab } from '@/components/ui/Slab'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { ReportDialog } from '@/components/social/ReportDialog'
import { Badge } from '@/components/ui/Badge'
import { Linkify } from '@/components/ui/Linkify'
import { BackLink } from '@/components/ui/BackLink'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useExactTitle, useSocialCard } from '@/hooks/useTitle'
import { By } from '@/components/brand/By'
import { badgePage, passPage, buyPass, showWorldBadge, showPass } from '@/lib/api'
import type { BadgePage, PassPage } from '@/lib/api'
import { formatCount } from '@/lib/format'
import { worldLink } from '@/lib/links'

const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric',
})

/**
 * A badge, or a gamepass, on its own page.
 *
 * Staw: "make a page for badges & gamepasses (their own item page) like for
 * events, catalog items etc". Both are the same page because they are the
 * same shape of thing: an emblem, a name, the World it belongs to, who made
 * that World, a number, and one button. What the button does is the only
 * real difference - a pass is bought, a badge is earned by playing.
 *
 * The address is the badge's own `content_id`, which is also the number a
 * script uses to award it. One number, one page, one thing to paste.
 */
export default function ThingPage() {
  const { tag = '' } = useParams()
  const { pathname } = useLocation()
  const toast = useToast()
  const { profile } = useAuth()
  /* Which of the two from the address, not from a prop: these pages are
     lazily loaded by the router, which hands components no props. */
  const badge = pathname.startsWith('/badge')
  const kind = badge ? 'badge' : 'pass'

  const number = useMemo(() => Number(tag), [tag])
  const thing = useAsync(
    async () => {
      if (!Number.isFinite(number)) return null
      return badge ? await badgePage(number) : await passPage(number)
    },
    [number, kind],
  )

  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [asking, setAsking] = useState(false)
  const one = thing.data as (BadgePage & Partial<PassPage>) | null

  useExactTitle(one ? `${one.name} on Kobblon` : badge ? 'Badge' : 'Gamepass')
  useSocialCard({
    title: one?.name ?? null,
    description: one?.description ?? (one ? `From ${one.world_name}.` : null),
    image: one?.icon_url ?? null,
  })

  if (thing.loading) return <Page><Skeleton className="h-96 w-full" /></Page>
  if (thing.error) {
    return <Page><ErrorState message={thing.error} onRetry={thing.reload} /></Page>
  }
  if (!one) {
    return (
      <Page>
        <EmptyState
          mood="noResults"
          title="Nothing here!"
          body={badge ? 'That badge has gone.' : 'That gamepass has gone.'}
          action={<Button to="/discover">Find a World</Button>}
        />
      </Page>
    )
  }

  const mine = profile?.id === one.owner_id
  const home = worldLink({ content_id: one.world_tag, slug: one.world_slug, name: one.world_name })
  const free = !badge && (one.price ?? 0) === 0

  const buy = async () => {
    if (!profile) { toast('Sign in first.'); return }
    setBusy(true)
    try {
      // The price the server told us they pay, handed straight back, so a
      // price that moved between the page loading and the press refuses.
      await buyPass(one.id, one.my_price)
      toast(free ? 'Got it!' : 'Bought! It is yours.', 'success')
      thing.reload()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
      setAsking(false)
    }
  }

  /*
   * On your profile or not. Staw wants this from the thing's own page,
   * which is the one place you are already looking at the thing rather
   * than at forty of them.
   */
  const display = async (on: boolean) => {
    setBusy(true)
    try {
      if (badge) await showWorldBadge(one.id, on)
      else await showPass(one.id, on)
      toast(on ? 'Back on your profile!' : 'Off your profile.', 'success')
      thing.reload()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page width="narrow" className="space-y-4">
      <BackLink to={home}>{one.world_name}</BackLink>

      <Slab flush>
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
          {/* The emblem, big, because it is the thing. */}
          <span className="grid h-32 w-32 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-ink-line bg-media">
            {one.icon_url
              ? <Picture src={one.icon_url} alt={one.name} className="h-full w-full object-contain" />
              : <Glyph icon={badge ? faAward : faBagShopping} className="text-3xl text-white/25" />}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {/*
                * Everything that is not the one button, where every other
                * item on Kobblon keeps it. Staw: "a gamepass & badge page
                * needs its 3 dot button for copy link, edit if u are the
                * owner [...] report and remove from my inventory if you
                * have it".
                */}
              <Menu
                label="More"
                align="right"
                className="order-last ml-auto"
                trigger={<MoreButton size="sm" />}
                items={[
                  ...(mine ? [{
                    label: badge ? 'Edit this badge' : 'Edit this gamepass',
                    icon: faPen,
                    to: `/create/worlds/${one.world_tag}?make=${kind}`,
                  }] : []),
                  ...(one.holds ? [{
                    label: one.shown ? 'Remove from my profile' : 'Put back on my profile',
                    icon: one.shown ? faEyeSlash : faEye,
                    onSelect: () => void display(!one.shown),
                  }] : []),
                  {
                    label: 'Copy link',
                    icon: faLink,
                    onSelect: () => {
                      void navigator.clipboard?.writeText(window.location.href)
                      toast('Link copied.', 'success')
                    },
                  },
                  { label: 'See the World', icon: faBagShopping, to: home },
                  { label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) },
                ]}
              />
              <Badge tone={badge ? 'warm' : 'brand'}>
                {badge ? 'Badge' : 'Gamepass'}
              </Badge>
              {one.holds && <Badge tone="brand">You have it</Badge>}
              {!badge && !one.is_for_sale && <Badge tone="neutral">Off sale</Badge>}
              {badge && !one.is_enabled && <Badge tone="neutral">Switched off</Badge>}
            </div>

            <h1 className="mt-1.5 font-display text-2xl font-extrabold">{one.name}</h1>

            <div className="mt-1 text-sm text-muted">
              <Link to={home} className="font-bold text-white hover:underline">
                {one.world_name}
              </Link>
              {' · '}
              <By person={{ username: one.owner_username }} className="inline" />
            </div>

            {one.description && (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                <Linkify>{one.description}</Linkify>
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {/* The same button the Catalog uses, and the same card it
                  asks on. One button for buying anything on Kobblon. */}
              {!badge && !one.holds && one.is_for_sale && !mine && (
                <BuyButton price={one.my_price ?? one.price ?? 0} loading={busy} onClick={() => setAsking(true)} />
              )}
              {/*
                * The Klub offer, and only when it is really an offer: a
                * member already has the lower price on the button beside
                * it, and a pass whose Klub price is its full price has
                * nothing to say. Both numbers come from the server.
                */}
              {!badge && !one.holds && one.is_for_sale && !mine
                /* Falling back to the price they pay, not to zero: a
                   row without the field is a row with no Klub price, and
                   `?? 0` would have offered it to them for nothing. */
                && (one.klub_price ?? one.my_price ?? 0) < (one.my_price ?? 0) && (
                /*
                  * Quiet, and wearing the Klub's own badge. Staw put the
                  * World window beside this page: in there Buy is the one
                  * loud button and the Klub line sits under it in the dark
                  * outline. Two solid buttons side by side were shouting
                  * over each other, and a lightning bolt is not the mark
                  * for Klub Kobblon.
                  */
                <Button to="/klub" variant="subtle">
                  <Icon name="klub-badge" className="h-4 w-4" />
                  Get it for {formatCount(one.klub_price ?? 0)} with Klub Kobblon
                </Button>
              )}
              {!badge && mine && (
                <p className="text-sm text-muted">Your own World sells this one.</p>
              )}
              {badge && !one.holds && (
                <p className="text-sm text-muted">Play the World and earn it!</p>
              )}

              {one.holds && (
                <Button
                  variant="subtle"
                  icon={one.shown ? faEyeSlash : faEye}
                  loading={busy}
                  onClick={() => void display(!one.shown)}
                >
                  {one.shown ? 'Take off my profile' : 'Put on my profile'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </Slab>

      <div className="grid gap-4 sm:grid-cols-3">
        <Fact label={badge ? 'Handed out' : 'Sold'}>
          {formatCount(badge ? one.awarded_count : (one.sold ?? 0))}
        </Fact>
        <Fact label="Number">{one.content_id}</Fact>
        <Fact label="Made">{when(one.created_at)}</Fact>
      </div>

      {/* A badge and a gamepass have no report target of their own yet,
          so a report about one is a report about the World that hands it
          out, which is where a moderator would end up anyway. */}
      <BuyDialog
        open={asking}
        onClose={() => setAsking(false)}
        onBuy={buy}
        busy={busy}
        name={one.name}
        kind="Gamepass"
        price={one.my_price ?? one.price ?? 0}
        klubPrice={one.klub_price}
        picture={one.icon_url}
        balance={profile?.pixels ?? 0}
      />

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="space"
        targetId={one.world_id}
        targetName={one.world_name}
        where={`${badge ? 'Badge' : 'Gamepass'}: ${one.name} (#${one.content_id})`}
      />

      {!badge && !one.is_for_sale && !one.holds && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <Glyph icon={faLock} />
          This one is not for sale right now.
        </p>
      )}
    </Page>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="kob-cut border-2 border-ink-line bg-ink-card p-3.5">
      <p className="text-tiny font-extrabold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 font-display text-lg font-extrabold tabular-nums">{children}</p>
    </div>
  )
}
