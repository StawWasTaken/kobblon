/*
 * One thing from the Catalog, on its own page.
 *
 * The Catalog answers "what is for sale"; this answers "what is this". The
 * difference matters for one reason above the rest: this is the only place
 * where somebody can look at a thing properly before spending Brix on it -
 * on a body, from any angle, rather than as a square on a shelf.
 *
 * Flat first and three-dimensional on a press, everywhere, which is Staw's
 * rule and the right one: a picture is instant and a rig is a model, a
 * texture and a WebGL context. The difference between the kinds is what the
 * two views mean. Clothes are on a body in both, because a shirt laid flat
 * is its template. A face and an accessory are themselves flat - a face
 * *is* its picture - and go onto a body only when somebody asks for 3D.
 */
import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faShirt, faCube, faImage, faClock, faStore, faUser,
  faBasketShopping, faCheck, faTrash, faCircleCheck, faEllipsis, faLink, faFlag,
  faPen,
  faStar,
  faUsers,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { BackLink } from '@/components/ui/BackLink'
import { Menu } from '@/components/ui/Menu'
import { BuyDialog } from '@/components/catalog/BuyDialog'
import { ReportDialog } from '@/components/social/ReportDialog'
import { formatCount } from '@/lib/format'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { BuyButton } from '@/components/money/BuyButton'
import { Resale } from '@/components/catalog/Resale'
import { FreeCorner } from '@/components/brand/FreeBadge'
import { NameMarks } from '@/components/brand/Verified'
import { CurrencyMark } from '@/components/brand/Currency'
import { ViewSwitch } from '@/components/avatar/ViewSwitch'
import { Recommended } from '@/components/catalog/Recommended'
import { AvatarStage, type AvatarLook } from '@/components/avatar/AvatarStage'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  avatarItemPage, buyAvatarItem, wearAvatarItem, cardFor, catalogUrl, assetUrl,
  removeAvatarItem, lookOf, saleNow, priceNow,
  mannequinFace, favouriteAvatarItem,
} from '@/lib/api'
import { avatarTag, avatarNumber, avatarKindLabels } from '@/lib/kinds'
import { communityLink } from '@/lib/links'
import { MANNEQUIN_BODY } from '@/lib/mannequin'
import { useBasket, putInBasket, takeOutOfBasket } from '@/hooks/useBasket'
import type { AvatarItem } from '@/types/db'
import { WornPicture } from '@/components/catalog/WornPicture'
import { cn } from '@/lib/cn'

/** Where a thing is worn, said as somebody would say it. */
const WHERE_WORDS: Record<string, string> = {
  shirt: 'Over the torso and arms',
  trousers: 'Over the torso and legs',
  tdecal: 'On the front of the torso',
  face: 'On the face',
  hair: 'On the head',
  hat: 'On the head',
  front: 'On the chest',
  back: 'On the back',
  neck: 'Round the neck',
  waist: 'Round the waist',
  leftHand: 'In the left hand',
  rightHand: 'In the right hand',
  // A body part is not worn over anything; it is the part itself.
  torso: 'It is the torso',
}

// One list for the whole site, in `@/lib/kinds`, where the words live.
const KIND_WORDS = avatarKindLabels

/**
 * The slots that hold one thing, so trying something on knows what it
 * replaces and what it joins.
 *
 * The same list the database keeps in `one_at_a_time`. Two copies of a rule
 * is how they drift, and this one is only about what a preview shows - the
 * server decides what wearing actually does.
 */
const ONE_AT_A_TIME = new Set([
  'shirt', 'trousers', 'tdecal', 'face', 'hair',
  // A part of the body, which replaces the one that is there. The server's
  // `one_at_a_time` says the same; this is the page agreeing with it.
  'torso',
])

export default function CatalogItem() {
  const { tag = '' } = useParams()
  const { profile } = useAuth()
  const say = useToast()

  const wanted = avatarNumber(tag)
  const thing = useAsync(
    async () => (wanted ? avatarItemPage(wanted) : null),
    [wanted],
  )
  const item = thing.data ?? null

  /*
   * Who it is by, decided once. A Community's item is by the Community, and
   * every place on this page that names a maker reads this rather than
   * reaching for `creator_username` and quietly disagreeing with the others.
   */
  const madeBy = {
    community: !!(item?.community_id && item.community_slug),
    name: item?.community_id && item.community_slug
      ? (item.community_name ?? 'A Community')
      /* The handle, like every byline on the platform since round 350. */
      : (item?.creator_username ? `@${item.creator_username}` : (item?.creator_display_name ?? '')),
    to: item?.community_id && item.community_slug
      ? communityLink({ slug: item.community_slug })
      : `/u/${item?.creator_username ?? ''}`,
  }

  useTitle(item ? item.name : 'Catalog')

  const [busy, setBusy] = useState(false)
  const [owned, setOwned] = useState(false)
  const basket = useBasket()
  /*
   * Taking something down, for Kobblon. Offered on what the page can see and
   * refused by the server for anybody else, as always. Two presses, because
   * it spends Kobblon's Brix and cannot be undone - everybody who bought it
   * is paid 40% back the moment it goes.
   */
  /*
   * Whatever sale is on, and what this costs because of it. Asked once and
   * handed to every place that says a price, so the buy button, the facts
   * table, the basket and the are-you-sure card cannot disagree about what
   * somebody is about to be charged.
   */
  const sale = useAsync(async () => saleNow(), [])
  const costs = item ? priceNow(item, sale.data ?? null) : 0
  const reduced = !!item && costs < item.price

  const canRemove = !!profile?.is_admin || !!profile?.is_moderator
  /** Whether this is theirs to change. The maker, and only the maker. */
  const itsMine = !!profile && item?.creator_id === profile.id
  const [sureRemove, setSureRemove] = useState(false)
  const [reporting, setReporting] = useState(false)
  /*
   * Buying asks first. It spends Brix and cannot be undone, and the one
   * thing worse than a slow purchase is a fast one somebody did not mean -
   * a card with the price in it is half a second against that.
   */
  const [confirming, setConfirming] = useState(false)
  /*
   * The star, held here so a press shows immediately and the count comes
   * from the server's answer rather than from this page adding one to a
   * number it was given a minute ago.
   */
  const [stars, setStars] = useState(0)
  const [starred, setStarred] = useState(false)
  useEffect(() => {
    setStars(item?.stars ?? 0)
    setStarred(!!item?.starred)
  }, [item?.id, item?.stars, item?.starred])

  const star = async () => {
    if (!item || !profile) return
    const want = !starred
    try {
      setStarred(want)
      setStars(await favouriteAvatarItem(item.id, want))
    } catch (error) {
      setStarred(!want)
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    }
  }
  const put = !!item && basket.some((one) => one.id === item.id)
  useEffect(() => { setOwned(!!item?.owned) }, [item?.id, item?.owned])

  const closed = !!item?.sells_until
    && new Date(item.sells_until).getTime() <= Date.now()

  const take = async () => {
    if (!item || !profile) return
    setBusy(true)
    try {
      if (!owned) {
        await buyAvatarItem(item.id)
        setOwned(true)
        say(item.price > 0 ? `Bought for ${item.price} Brix.` : 'It is yours.', 'success')
      }
      await wearAvatarItem(item.id)
      say('On.', 'success')
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (thing.loading) {
    return (
      <Page className="space-y-5">
        <Skeleton className="h-6 w-40 rounded-lg" />
        <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
          <Skeleton className="aspect-square rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </Page>
    )
  }

  if (!item) {
    return (
      <Page className="space-y-5">
        <BackLink to="/catalog">Back to the Catalog</BackLink>
        <EmptyState
          mood="noResults"
          title="Nothing here yet!"
          body="This was never screened, or it has been taken away. The Catalog has plenty else."
          action={<Button to="/catalog" icon={faStore}>The Catalog</Button>}
        />
      </Page>
    )
  }

  /*
   * Only a thing you could actually take for nothing is "free". An item that
   * is not in the Catalog is not on sale at all, so its price of zero is not
   * a price - Staw: "dont put free when its just not on sale". A closed
   * limited is not on sale either. So: public, open, and nothing to pay.
   */
  const forSaleFree = item.is_public && !closed && costs <= 0

  return (
    <Page className="space-y-4">
      <BackLink to="/catalog">Back to the Catalog</BackLink>

      {/*
        * Capped and centred rather than "as wide as the page".
        *
        * It was a `1fr` square: on a wide screen that drew a 670-pixel box
        * around a thing the size of a hat, with the panel squeezed into a
        * corner and half the page empty underneath. A viewer is as big as it
        * needs to be to see the item, and the panel reads beside it.
        */}
      <div className="mx-auto grid w-full max-w-5xl items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <ItemView item={item} free={forSaleFree} />

        <div className="space-y-3">
          <Card className="space-y-3.5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-tiny uppercase tracking-wider text-muted">
                  {KIND_WORDS[item.kind] ?? item.kind}
                </p>
                <h1 className="mt-1 font-display text-2xl font-extrabold leading-tight">
                  {item.name}
                </h1>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {owned && (
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-b-4 border-space/40 bg-space/15 px-2.5 text-mini font-bold text-space-bright">
                    <Glyph icon={faCircleCheck} />
                    Yours
                  </span>
                )}

                <button
                  type="button"
                  aria-label={starred ? 'Take the star off' : 'Star it'}
                  aria-pressed={starred}
                  disabled={!profile || profile.is_guest}
                  onClick={() => void star()}
                  className={cn(
                    'kob-press inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-b-4 px-2.5 text-xs font-bold',
                    'disabled:cursor-not-allowed disabled:opacity-40',
                    starred
                      ? 'kob-chosen border-gem/50 bg-gem/15 text-gem-bright'
                      : 'border-ink-line bg-ink-raised text-white/60 hover:text-white',
                  )}
                >
                  <Glyph icon={faStar} on={starred} />
                  {stars > 0 && <span>{formatCount(stars)}</span>}
                </button>

                {/* Everything that is not buying it. */}
                <Menu
                  label="More"
                  align="right"
                  trigger={
                    <span className="kob-press grid h-8 w-8 place-items-center rounded-lg border-2 border-b-4 border-ink-line bg-ink-raised text-white/60 hover:bg-ink-hover hover:text-white">
                      <Glyph icon={faEllipsis} />
                    </span>
                  }
                  items={[
                    /*
                     * In the order somebody reaches for them, which is what
                     * Staw meant by "its a bit of a mess rn": what you do
                     * with the thing, then what you do with its address,
                     * then what you do about it. Two rules under that -
                     * anything that changes the thing sits above anything
                     * that only reads it, and the two that cannot be undone
                     * are last, apart, and red.
                     */
                    ...(owned ? [{ label: 'Wear it on my avatar', icon: faUser, to: '/avatar' }] : []),
                    ...(itsMine ? [{
                      // Only its maker, and it goes to the card for this
                      // one rather than to a drawer of everything they made.
                      label: 'Edit it',
                      icon: faPen,
                      to: `/create/avatar?item=${item.content_id}`,
                    }] : []),
                    {
                      label: 'Copy link',
                      icon: faLink,
                      onSelect: () => {
                        void navigator.clipboard?.writeText(window.location.href)
                        say('Link copied.', 'success')
                      },
                    },
                    {
                      label: madeBy.community ? 'See the Community' : 'See who made it',
                      icon: madeBy.community ? faUsers : faUser,
                      to: madeBy.to,
                    },
                    { label: 'Report it', icon: faFlag, danger: true, onSelect: () => setReporting(true) },
                    ...(canRemove ? [{
                      label: sureRemove ? 'Really take it down' : 'Take it down',
                      icon: faTrash,
                      danger: true,
                      onSelect: () => {
                        if (!sureRemove) { setSureRemove(true); return }
                        void (async () => {
                          setBusy(true)
                          try {
                            const back = await removeAvatarItem(item.id, 'Taken down by Kobblon.')
                            say(back > 0
                              ? `Taken down. ${back} Brix paid back.`
                              : 'Taken down.', 'success')
                            thing.reload()
                          } catch (error) {
                            say(error instanceof Error ? error.message : 'That did not work.', 'error')
                          } finally {
                            setBusy(false)
                            setSureRemove(false)
                          }
                        })()
                      },
                    }] : []),
                  ]}
                />
              </div>
            </div>

            {/*
              * By the Community when a Community sells it, and by the person
              * otherwise. Staw: "i want it to be said to be 'by [community]'
              * rather by the guy who uploaded it" - the maker is an employee
              * there, and a shop that credits them publishes the staff rota.
              */}
            <Link
              to={madeBy.to}
              className="flex items-center gap-2 text-sm text-white/75 transition-colors hover:text-white"
            >
              <span className="text-muted">By</span>
              {madeBy.community && <Glyph icon={faUsers} className="text-xs" />}
              <span className="truncate font-semibold text-white/90">
                {madeBy.name}
              </span>
              {!madeBy.community && (
                <NameMarks id={item.creator_id} className="text-mini" />
              )}
            </Link>

            {/*
              * A limited says which of its two states it is in, because they
              * are not the same sentence. Still selling and closing soon is
              * a reason to hurry; closed is a reason to stop looking for a
              * button. Hiding the second one is what makes somebody press a
              * button the server is about to refuse.
              */}
            {item.sells_until && (
              <p className={cn(
                'flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed',
                closed
                  ? 'border-2 border-ink-line bg-ink-raised text-white/65'
                  : 'border-2 border-warn/40 bg-warn/10 text-warn-bright',
              )}>
                <Glyph icon={faClock} className="mt-0.5" />
                <span>
                  {closed ? (
                    <>This limited has closed. It still exists and everybody
                    who has one keeps it, but nobody can buy it now.</>
                  ) : (
                    <>A limited. It can be bought until{' '}
                    <span className="font-bold">
                      {new Date(item.sells_until).toLocaleString()}
                    </span>, and not after.</>
                  )}
                </span>
              </p>
            )}

            {!item.is_public && (
              <p className="kob-cut border-2 border-b-4 border-ink-line bg-ink-raised p-3 text-xs leading-relaxed text-white/65">
                This is not in the Catalog. You can see it because you made it.
              </p>
            )}

            {/*
              * One row: the thing you came to do, and the basket beside it.
              *
              * It was three stacked full-width buttons with a red one under
              * them, which made a shopping page read as a form. Buying is
              * the sentence; the basket is a square beside it because it is
              * the same act deferred; everything else is behind the dots in
              * the corner, which is where everything else goes.
              */}
            <div className="flex items-center gap-2">
              {closed && !owned ? (
                <Button className="flex-1" disabled>Closed</Button>
              ) : (
                <BuyButton
                  className="flex-1"
                  price={costs}
                  owned={owned}
                  ownedLabel="Wear it"
                  freeLabel="Take it"
                  loading={busy}
                  // The maker can always wear what they made, listed or not;
                  // only buying an unlisted item is off the table.
                  disabled={!profile || profile.is_guest || (!owned && !item.is_public)}
                  onClick={() => (owned || costs <= 0
                    ? void take()
                    : setConfirming(true))}
                />
              )}

              {!owned && !closed && item.is_public && (
                <button
                  type="button"
                  aria-label={put ? 'Take it out of your basket' : 'Put it in your basket'}
                  aria-pressed={put}
                  disabled={!profile || profile.is_guest}
                  onClick={() => (put
                    ? takeOutOfBasket(item.id)
                    : putInBasket({
                      id: item.id,
                      name: item.name,
                      kind: item.kind,
                      price: costs,
                      picture: cardFor(item),
                    }))}
                  className={cn(
                    'grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 transition-colors',
                    'disabled:cursor-not-allowed disabled:opacity-40',
                    put
                      ? 'border-brand bg-brand/15 text-white'
                      : 'border-ink-line bg-ink-raised text-white/60 hover:border-brand/60 hover:text-white',
                  )}
                >
                  <Glyph icon={put ? faCheck : faBasketShopping} />
                </button>
              )}
            </div>

            {/*
              * The facts, as a table.
              *
              * Staw put our page beside two others that have one and ours
              * next to them read like a stub. What somebody wants to know
              * before spending Brix is what it is, where it goes, how long
              * it has been around and how many people already have it -
              * every one of those is a row we already hold and were not
              * showing.
              */}
            <dl className="divide-y divide-ink-line border-t border-ink-line text-sm">
              {/* An ID, which is what it is. "Number" was describing the
                  digits rather than naming the thing. */}
              <Fact label="ID" value={avatarTag(item.kind, item.content_id)} />
              <Fact label="Type" value={KIND_WORDS[item.kind] ?? item.kind} />
              <Fact label="Worn" value={WHERE_WORDS[item.slot] ?? item.slot} />
              {item.created_at && (
                <Fact
                  label="Made"
                  value={new Date(item.created_at).toLocaleDateString(undefined, {
                    day: 'numeric', month: 'short', year: 'numeric',
                  })}
                />
              )}
              <Fact
                label="Taken"
                value={typeof item.taken === 'number' && item.taken > 0
                  ? (item.taken === 1 ? '1 person has it' : `${item.taken} people have it`)
                  : 'Nobody yet'}
              />
              <Fact
                label="Price"
                value={!item.is_public
                  ? 'Not for sale'
                  : costs > 0
                  ? (
                    <span className="inline-flex items-center gap-1.5">
                      {/* The old price stays, struck through: a sale is only
                          a sale if you can see what it was. */}
                      {reduced && (
                        <span className="text-muted line-through">
                          <CurrencyMark />{item.price}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5">
                        <CurrencyMark />{costs}
                      </span>
                    </span>
                  )
                  : 'Free'}
              />
            </dl>
          </Card>

          {item.description && (
            <Card className="space-y-2 p-4">
              <p className="font-display text-tiny uppercase tracking-wider text-muted">
                About it
              </p>
              {/*
                * Plain text, deliberately. A description is written by
                * whoever made the item, and user writing is never rendered
                * as trusted markup - `whitespace-pre-wrap` keeps their line
                * breaks without keeping anything else.
                */}
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                {item.description}
              </p>
            </Card>
          )}
        </div>
      </div>

      {/*
        * Picked for whoever is looking, rather than "more of the same
        * kind". Staw: "i want the Recommended thing to be instead of the
        * more [type of asset] under every kind of assets". Six more hats
        * under a hat is a correct list and a dead end; what somebody has
        * no trousers for is a reason to keep looking.
        */}
      <Recommended className="mx-auto w-full max-w-5xl" />

      {/*
        * Asked before the Brix move, and only when there are Brix to move:
        * confirming a free thing is a dialog that teaches somebody to press
        * through dialogs.
        */}
      <BuyDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onBuy={async () => { setConfirming(false); await take() }}
        busy={busy}
        name={item.name}
        kind={KIND_WORDS[item.kind] ?? item.kind}
        price={costs}
        item={item}
        balance={profile?.pixels ?? 0}
        note={item.sells_until && !closed
          ? `A limited: it stops selling on ${new Date(item.sells_until).toLocaleDateString()}.`
          : undefined}
      />

      {/*
        * A market, and only for a limited. Everything else is still on sale
        * from the Catalog, and a second-hand price for a thing you can buy
        * new is a number with nothing behind it.
        */}
      {!!item.sells_until && (
        <Resale
          itemId={item.id}
          owned={owned}
          canTrade={!!profile && !profile.is_guest}
          onChanged={() => thing.reload()}
        />
      )}

      <ReportDialog
        open={reporting}
        onClose={() => setReporting(false)}
        targetType="avatar_item"
        targetId={item.id}
        targetName={item.name}
      />
    </Page>
  )
}

/** One row of the facts table. */
function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </dt>
      <dd className="min-w-0 truncate text-right font-semibold text-white/85">{value}</dd>
    </div>
  )
}


/**
 * The thing itself, flat or on a body.
 *
 * Which of those "flat" means depends on the kind, and that is Staw's rule
 * rather than a simplification: clothes are shown on a body even flat,
 * because the picture of a shirt is the template it was painted into and
 * reads as a jumble of rectangles. A face and an accessory are their own
 * picture flat, and go on a body only in 3D.
 */
function ItemView({ item, free }: { item: AvatarItem; free?: boolean }) {
  const { profile } = useAuth()

  /*
   * Three ways of looking at it, which is Staw's spec and not a flourish:
   *
   *   picture  - the drawn card. Flat, instant, and what a shelf shows.
   *   body     - on a plain mannequin, so two people comparing the same
   *              shirt are comparing the same picture.
   *   me       - on the person looking at it, over what they already wear,
   *              which is the only view that answers "does this suit me".
   *
   * `me` is offered only to somebody signed in, because there is nobody to
   * put it on otherwise. It had regressed to a two-way switch that
   * disappeared entirely for clothes and faces - I gated it on having a
   * mesh, and a shirt has none.
   */
  const [mode, setMode] = useState<'picture' | 'body' | 'me'>('picture')
  // The face the mannequin wears, so every rig on the site is the same one.
  const [face, setFace] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void mannequinFace().then((picture) => { if (live) setFace(picture) })
    return () => { live = false }
  }, [])
  const [model, setModel] = useState<{ mesh: string | null; skin: string | null } | null>(null)

  const flat = cardFor(item) ?? null
  /*
   * A garment always has a 2D view even with no card saved, because one can
   * be drawn here from its texture. What it never has is its template shown
   * flat - that is the thing being sold, and `cardFor` returns null for it.
   */
  /*
   * A body part is on this list too, and Staw found it missing: "body parts
   * dont have 2d previews". It has no picture of its own - it is a shape
   * the engine builds - so `cardFor` is null for it and the switch had
   * nothing to offer, which left the one kind of thing whose 2D view has to
   * be drawn as the one kind that could not be looked at flat. `wornCard`
   * has drawn these from the shape since the mannequin cards went in.
   */
  const drawable = item.kind === 'shirt' || item.kind === 'trousers'
    || item.kind === 'tdecal' || item.kind === 'bodypart'

  /**
   * Whether it can be put on a body at all: a model, a picture to lay on,
   * or a shape the body is built to.
   */
  const canRig = !!item.mesh_path || !!item.image_path || !!item.shape

  /*
   * The model is fetched the first time somebody asks to see it worn, not on
   * the way in. A signed address is a request each, and most people look at
   * the picture and leave.
   */
  useEffect(() => {
    if (mode === 'picture' || model || !item.mesh_path) return
    let live = true
    void (async () => {
      const [mesh, skin] = await Promise.all([
        assetUrl(item.mesh_path!).catch(() => null),
        item.texture_path ? assetUrl(item.texture_path).catch(() => null) : null,
      ])
      if (live) setModel({ mesh, skin })
    })()
    return () => { live = false }
  }, [mode, model, item.mesh_path, item.texture_path])

  /** This item as a piece, whichever body it is going on. */
  const asPiece = useMemo(() => ({
    slot: item.slot,
    kind: item.kind,
    name: item.name,
    imageUrl: item.mesh_path
      ? null
      : catalogUrl(item.image_path, item.image_bucket ?? undefined),
    meshUrl: model?.mesh ?? null,
    meshFormat: item.mesh_format ?? null,
    textureUrl: model?.skin ?? null,
    /** Which shape in the engine, for a body part. */
    shape: item.shape ?? null,
    // Where its maker put it, not where the measuring did.
    fit: item.fit ?? null,
  }), [item, model])

  /*
   * The viewer's own avatar, fetched the first time they ask to see it on
   * themselves. Their colours and everything they wear, with this item put
   * on top - so a hat replaces the hat they have on rather than sitting
   * beside it, which is what the slot does for free.
   */
  /*
   * `lookOf` rather than `avatarOf`, which is the whole of the fix for
   * "when u wanna try something on u, i want to keep my accessories on":
   * this used to drop every piece with a model, so trying a shirt on took
   * your hat, your hair and everything else off to show it to you. It did
   * that because a model needs signing for and this did not sign anything -
   * and `lookOf` is the one place on the site that assembles a look with
   * its models signed, which is exactly why it exists.
   */
  const mine = useAsync(
    async () => (mode === 'me' && profile ? lookOf(profile.id) : null),
    [mode, profile?.id],
  )

  const onMe = useMemo<AvatarLook | null>(() => {
    if (!mine.data) return null
    /*
     * Everything they have on except what this would replace. A one-per-slot
     * slot is replaced; a socket is not, because somebody wearing three
     * accessories is trying a fourth on beside them, not instead of them.
     */
    const worn = mine.data.pieces
      .filter((piece) => (
        ONE_AT_A_TIME.has(piece.slot) ? piece.slot !== item.slot : true
      ))
      .map((piece) => ({ ...piece, kind: piece.kind ?? '' }))
    return {
      body: mine.data.body ?? MANNEQUIN_BODY,
      pieces: [...worn, asPiece],
    }
  }, [mine.data, asPiece, item.slot])

  const look = useMemo<AvatarLook>(
    () => ({
      body: MANNEQUIN_BODY,
      pieces: [
        ...(face ? [{ slot: 'face', kind: 'face', imageUrl: face }] : []),
        asPiece,
      ],
    }),
    [asPiece, face],
  )

  const waiting = (!!item.mesh_path && !model?.mesh) || (mode === 'me' && mine.loading)

  /*
   * Opening on a body when there is no flat picture to open on. An accessory
   * whose card has not been drawn had nothing to show, and a shirt icon in
   * the middle of an enormous empty square reads as broken. 2D stays the
   * default wherever a picture exists, which is Staw's rule.
   */
  useEffect(() => {
    if (!flat && !drawable && canRig) setMode('body')
  }, [flat, drawable, canRig])

  const showing = mode === 'me' ? (onMe ?? look) : look

  const WAYS = [
    { value: 'picture' as const, icon: faImage, label: '2D', on: !!flat || drawable },
    { value: 'body' as const, icon: faCube, label: '3D', on: canRig },
    { value: 'me' as const, icon: faUser, label: 'On me', on: canRig && !!profile && !profile.is_guest },
  ].filter((one) => one.on)

  return (
    <div className="relative kob-cut-lg border-2 border-b-4 border-ink-line bg-ink-card">
      {/*
        * Outside the box that clips, which is where it has to be.
        *
        * `FreeCorner` sits half on and half off a corner, and its own
        * comment says the card must not clip its overflow - and I put it
        * inside a `overflow-hidden` media frame, so a third of it was sawn
        * off. Bigger here than on a shelf card too: this is the page about
        * one thing, and the badge is the headline on it.
        */}
      {/*
        * Only when it is actually for sale for nothing. A thing that is not
        * in the Catalog has no price because it is not on sale - not because
        * it is free - so a FREE starburst on it is a lie. Staw: "dont put
        * free when its just not on sale".
        */}
      {free && (
        <FreeCorner size="page" />
      )}
      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-ink-raised">

        {mode !== 'picture' ? (
          waiting
            ? <Skeleton className="h-full w-full" />
            : <AvatarStage look={showing} turning={false} handled className="h-full w-full" />
        ) : flat || drawable ? (
          <WornPicture item={item} alt={item.name} className="select-none p-6" />
        ) : (
          <p className="max-w-[18rem] px-6 text-center text-sm leading-relaxed text-muted">
            <Glyph icon={faShirt} className="mb-2 block text-2xl text-white/20" />
            No picture of this one yet. Its maker's card is drawn the next
            time they open Things to Wear.
          </p>
        )}
      </div>

      {/*
        * The three ways, in the corner `MeshView` puts its switch. A row of
        * them rather than one cycling button: with three states a single
        * button cannot say where it will take you.
        *
        * The control itself lives in `ViewSwitch` now, because the profile
        * wanted the same one and a second copy of it came out looking
        * nearly-but-not-quite the same.
        */}
      <ViewSwitch ways={WAYS} value={mode} onChange={setMode} />

    </div>
  )
}
