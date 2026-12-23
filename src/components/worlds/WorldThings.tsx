import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faPlus, faAward, faBagShopping, faCheck } from '@fortawesome/free-solid-svg-icons'
import { EmptyState } from '@/components/ui/States'
import { Card } from '@/components/ui/Card'
import { formatCount } from '@/lib/format'
import { CurrencyMark } from '@/components/brand/Currency'
import type { WorldBadge, WorldPass } from '@/lib/api'
import { buyPass } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import { BuyButton } from '@/components/money/BuyButton'
import { BuyDialog } from '@/components/catalog/BuyDialog'
import { useAuth } from '@/hooks/useAuth'

/**
 * The tile that makes one.
 *
 * A dashed ring with a plus in it, and the name's place taken by what
 * pressing it does. Drawn only for whoever owns the World - an add tile a
 * stranger cannot use is a button that lies - and it goes to the World's
 * own configuration with the card already asked for, rather than dropping
 * somebody on a settings page to find it.
 */
function AddTile({ to, says }: { to: string; says: string }) {
  return (
    <Link
      to={to}
      className="group flex w-32 flex-col items-center gap-3 kob-cut-lg border-2 border-transparent p-4 text-center outline-none transition-colors hover:border-ink-line focus-visible:border-brand"
    >
      <span className="flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-dashed border-ink-line text-2xl text-muted transition-colors group-hover:border-brand group-hover:text-brand">
        <Glyph icon={faPlus} />
      </span>
      <span className="text-sm font-semibold text-muted transition-colors group-hover:text-white">
        {says}
      </span>
    </Link>
  )
}

/** One badge or pass: its picture, its name, and what it costs if anything. */
function Thing({
  name, picture, under, fallback, to, buy,
}: {
  name: string
  picture: string | null
  under?: React.ReactNode
  fallback: typeof faAward
  /** Its own page. Staw asked for one for each of these. */
  to: string
  /** The one button, for a gamepass on sale. Staw: "u should be able to
      buy gamepasses from its store itself too" - walking to a page to
      press a button is a walk nobody wants for a 25 Brix pass. */
  buy?: React.ReactNode
}) {
  return (
    <Link
      to={to}
      className="flex w-32 flex-col items-center gap-3 rounded-2xl p-4 text-center transition-colors hover:bg-ink-hover"
    >
      <span className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-ink-line bg-ink">
        {picture ? (
          <img src={picture} alt="" className="h-full w-full object-cover" />
        ) : (
          <Glyph icon={fallback} className="text-2xl text-muted" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-white">{name}</span>
        {under}
      </span>
      {buy}
    </Link>
  )
}

/*
 * Wrapping from the left. Tried centred first and Staw preferred these
 * left: a row of tiles that starts where every other row on the page
 * starts is easier to read down than one that drifts with its own count.
 */
const GRID = 'flex flex-wrap justify-start gap-2'

/**
 * Both tabs are the same shape, so they are the same component with
 * different words. They were two copies of an empty state before, and the
 * two drifted the moment one of them gained anything.
 */
/**
 * The buy button on a gamepass tile.
 *
 * Every refusal is still the database's - owner, already held, off sale,
 * too poor - so this only has to show the price and say what happened.
 * `held` is what the World page already knows about you, so a pass you
 * have says so instead of offering itself twice.
 */
function BuyPass({ pass, held, onBought }: {
  pass: WorldPass
  held?: boolean
  onBought?: () => void
}) {
  const toast = useToast()
  const { profile } = useAuth()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)

  if (held) {
    return (
      <span className="mt-2 inline-flex items-center gap-1 text-mini font-extrabold text-space">
        <Glyph icon={faCheck} /> Yours
      </span>
    )
  }
  if (!pass.is_for_sale) {
    return <span className="mt-2 block text-mini font-bold text-muted">Off sale</span>
  }

  const take = async () => {
    if (!profile) { toast('Sign in first.'); return }
    setBusy(true)
    try {
      // What the server says this person pays, handed back as the price
      // they agreed to. A price that moved in between now refuses.
      await buyPass(pass.id, pass.my_price)
      toast(pass.price > 0 ? 'Bought! It is yours.' : 'Got it!', 'success')
      onBought?.()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
      setAsking(false)
    }
  }

  return (
    <>
      {/* The platform's own buy button, not a second one drawn here.
          Staw: "it should be the same button used for catalog items and
          then same one also used in the item page of the gamepass". */}
      <BuyButton
        size="sm"
        className="mt-2 w-full"
        price={pass.my_price ?? pass.price}
        loading={busy}
        onClick={(e) => {
          /* The tile is a link to the pass's page, so the button has to
             stop the press getting there. */
          e.preventDefault()
          e.stopPropagation()
          if (!profile) { toast('Sign in first.'); return }
          setAsking(true)
        }}
      />

      {/* And the same card every purchase on Kobblon asks on. */}
      <span onClick={(e) => { e.preventDefault(); e.stopPropagation() }}>
        <BuyDialog
          open={asking}
          onClose={() => setAsking(false)}
          onBuy={take}
          busy={busy}
          name={pass.name}
          kind="Gamepass"
          price={pass.my_price ?? pass.price}
          klubPrice={pass.klub_price}
          picture={pass.icon_url}
          balance={profile?.pixels ?? 0}
        />
      </span>
    </>
  )
}

export function WorldThings({
  kind, badges, passes, mine, worldId, worldNumber, held, onBought,
}: {
  kind: 'badges' | 'shop'
  badges?: WorldBadge[]
  passes?: WorldPass[]
  mine: boolean
  worldId: string
  /** `WLD-1069`, which is how the Hub addresses a World now. */
  worldNumber?: string
  /** The passes you already hold, so a tile does not offer one twice. */
  held?: Set<string>
  /** Told when something was bought, so the page can ask again. */
  onBought?: () => void
}) {
  const badge = kind === 'badges'
  const made = badge ? (badges ?? []) : (passes ?? [])
  const to = `/create/worlds/${worldNumber || worldId}?make=${badge ? 'badge' : 'pass'}`
  const says = badge ? 'Create a badge' : 'Create a gamepass'

  /*
   * Nothing made and not the owner: the ordinary empty state, which is the
   * true answer for most Worlds and should not look like a failure.
   */
  if (!made.length && !mine) {
    return (
      <Card>
        <EmptyState
          mood="noResults"
          title={badge ? 'No badges yet' : 'Nothing for sale'}
          body={badge
            ? 'Badges are things this World hands out for doing something in it. Whoever built it has not made any.'
            : 'Passes and items this World sells would be here. This one sells nothing.'}
        />
      </Card>
    )
  }

  return (
    <Card className="p-3">
      <div className={GRID}>
        {badge
          ? (badges ?? []).map((one) => (
            <Thing
              key={one.id}
              to={`/badge/${one.content_id}`}
              name={one.name}
              picture={one.icon_url}
              fallback={faAward}
              under={
                <span className="mt-0.5 block text-xs text-muted">
                  {formatCount(one.awarded_count)} earned
                </span>
              }
            />
          ))
          : (passes ?? []).map((one) => (
            <Thing
              key={one.id}
              to={`/pass/${one.content_id}`}
              name={one.name}
              picture={one.icon_url}
              fallback={faBagShopping}
              buy={mine ? undefined : <BuyPass pass={one} held={held?.has(one.id)} onBought={onBought} />}
              under={
                <span className="mt-0.5 block text-xs font-bold text-muted">
                  {one.price > 0
                    ? <>
                        {/* Struck through only when this person really is
                            paying less. For everybody else the list price
                            is the price, with no theatre over it. */}
                        {(one.my_price ?? one.price) < one.price && (
                          <span className="mr-1 text-muted/60 line-through">
                            {formatCount(one.price)}
                          </span>
                        )}
                        <CurrencyMark className="mr-0.5" />
                        {formatCount(one.my_price ?? one.price)}
                      </>
                    : 'Free'}
                </span>
              }
            />
          ))}

        {mine && <AddTile to={to} says={says} />}
      </div>
    </Card>
  )
}
