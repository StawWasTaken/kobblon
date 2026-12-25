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
import { Linkify } from '@/components/ui/Linkify'
import { useNavigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import {
  faShirt, faCube, faImage, faClock, faStore, faUser,
  faBasketShopping, faCheck, faTrash, faCircleCheck, faLink, faFlag,
  faPen,
  faStar,
  faUsers,
  faCircleInfo, faGem,
  faGift,
} from '@fortawesome/free-solid-svg-icons'
import { Page } from '@/components/layout/AppShell'
import { Button, buttonLook } from '@/components/ui/Button'
import { BackLink } from '@/components/ui/BackLink'
import { Menu } from '@/components/ui/Menu'
import { MoreButton } from '@/components/ui/MoreButton'
import { BuyDialog } from '@/components/catalog/BuyDialog'
import { Confirm } from '@/components/ui/Confirm'
import { dropOwnedItem } from '@/lib/api'
import { ReportDialog } from '@/components/social/ReportDialog'
import { formatCount } from '@/lib/format'
import { EmptyState, Skeleton } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { BuyButton } from '@/components/money/BuyButton'
import { Resale } from '@/components/catalog/Resale'
import { FreeCorner } from '@/components/brand/FreeBadge'
import { NameMarks } from '@/components/brand/Verified'
import {
  KindTag, MakerLine, PriceHero, FactGrid, FactTile, viewerFrame,
} from '@/components/catalog/ItemSkin'
import { ViewSwitch } from '@/components/avatar/ViewSwitch'
import { Recommended } from '@/components/catalog/Recommended'
import { AvatarStage, type AvatarLook } from '@/components/avatar/AvatarStage'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { Folder } from '@/components/ui/Tabs'
import { useTitle } from '@/hooks/useTitle'
import {
  avatarItemPage, buyAvatarItem, wearAvatarItem, cardFor, catalogUrl, assetUrl,
  removeAvatarItem, lookOf, saleNow, priceNow,
  mannequinFace, favouriteAvatarItem,
  resaleOffers, resalePrices, buyResale,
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
  const navigate = useNavigate()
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
  const [binning, setBinning] = useState(false)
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

  /*
   * The market in it, for a limited: who is selling one, and what it has been
   * going for. Only a limited has a market - everything else is still on sale
   * from the Catalog - so this asks for nothing unless `sells_until` is set.
   * Read here as well as in the Resale panel so the Buy button can go gold and
   * buy the cheapest reseller once the shop itself has stopped.
   */
  const market = useAsync(
    async () => (item?.sells_until ? resaleOffers(item.id, 20).catch(() => []) : []),
    [item?.id, item?.sells_until],
  )
  const resale = useAsync(
    async () => (item?.sells_until ? resalePrices(item.id).catch(() => null) : null),
    [item?.id, item?.sells_until],
  )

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
  /* Which half of the folder is open: what the maker wrote, or what
     other people will pay. */
  const [leaf, setLeaf] = useState<'about' | 'market'>('about')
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

  /*
   * Won, not bought.
   *
   * Staw: the button should send you to Brixback if you do not own it,
   * because everybody who watches their year back gets this one free.
   * Read off `earned_by` rather than the item's number, so the next one
   * of these needs no change here and the applications can see it too.
   */
  const won = item?.earned_by === 'brixback'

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
        <div className="mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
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

  /*
   * The resale state, decided once. A limited that has closed is bought from
   * a reseller rather than from Kobblon, so the Buy button goes gold and takes
   * the cheapest standing offer by default - Staw: "the buy button turns
   * golden instead of green but only when theres resellers ... its always the
   * cheapest by default". Picking a particular reseller is still a press away
   * in the market panel below.
   */
  const offers = market.data ?? []
  const cheapestResale = offers[0]?.price ?? null
  const buyable = offers.find((one) => !one.mine) ?? null
  const resaleWorth = resale.data?.average ?? null
  const resaleMode = closed && !owned

  const buyCheapest = async () => {
    if (!buyable || !profile) return
    setBusy(true)
    try {
      await buyResale(buyable.id)
      setOwned(true)
      say(`Bought for ${buyable.price} Brix.`, 'success')
      thing.reload(); market.reload(); resale.reload()
    } catch (error) {
      say(error instanceof Error ? error.message : 'That did not work.', 'error')
    } finally {
      setBusy(false)
    }
  }

  /* One width for whatever the buy button is: full across on a phone, a
     sensible button and no wider on a desktop. Staw: the button "width is too
     large". */
  /*
   * The buy button takes the frame, and the basket is the square
   * beside it. It used to stop at 11rem in the middle of the panel,
   * which is what Staw meant by "the buttons wrongly placed".
   */
  const buyWide = 'flex-1'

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
      <div className="mx-auto grid w-full max-w-5xl items-start gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        {/*
          * The thing, and everything about the thing, down the left - so the
          * space under the viewer is filled rather than left empty under a
          * taller panel. Staw: "lets make the about it under the image ... so
          * that the resale ... can come under and theres no big empty ugly
          * space".
          */}
        <div className="space-y-3">
          <ItemView item={item} free={forSaleFree} />


        </div>

        <div className="space-y-3">
          {/*
            * No card round this.
            *
            * Staw wanted this page nearer the Creator Hub's, "cuz its
            * simpler", and the Hub's right-hand column is not in one.
            * The name, the maker and the facts are the page itself, so
            * a panel round them is a box drawn round everything, and
            * then the price box inside it is a box in a box.
            *
            * What keeps its edge is what you act on: the price and its
            * buttons. That is the rule the rest of the site already
            * follows.
            */}
          {/*
            * One frame beside the picture, holding all of it.
            *
            * Staw: "the infos are taking too much space and they need
            * to be into a frame next to the thumbnail with the about
            * and market onto the same frame (market stays into a
            * tab)". The facts were loose rows down the page and the
            * description was a second box under them, so an item with
            * five facts and one line of writing filled a screen.
            *
            * The card is the panel the tabs attach to, which is why
            * the folder runs in `seam`: one wall round the lot.
            */}
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <KindTag>{KIND_WORDS[item.kind] ?? item.kind}</KindTag>
                <h1 className="font-display text-2xl font-extrabold leading-tight">
                  {item.name}
                </h1>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {owned && (
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-space/40 bg-space/15 px-2.5 text-mini font-bold text-space-bright">
                    <Glyph icon={faCircleCheck} />
                    Yours
                  </span>
                )}

                {/* The same button as the more one beside it - Staw: "the
                    favourite thing should be like the more button". A square
                    when it is just the star, a pill when it carries a count,
                    and gold once it is starred. */}
                <button
                  type="button"
                  aria-label={starred ? 'Take the star off' : 'Star it'}
                  aria-pressed={starred}
                  disabled={!profile || profile.is_guest}
                  onClick={() => void star()}
                  className={cn(
                    buttonLook('subtle', 'sm'),
                    /* `!px-2.5` and `!px-0` because `cn` only joins:
                       `buttonLook`'s `px-3` outranks either of them on
                       source order alone, and squeezed the star to four
                       pixels. */
                    stars > 0 ? 'gap-1.5 !px-2.5' : 'w-8 !px-0',
                    'disabled:cursor-not-allowed disabled:opacity-40',
                    starred && 'border-gem/50 bg-gem/15 text-gem-bright hover:bg-gem/20',
                  )}
                >
                  {/* Drawn a size up from the button's own text.
                      `buttonLook('subtle','sm')` sets `text-note` for a
                      label, and a star at label size in a 32px square is a
                      speck - Staw: "the star icon is too smal when not
                      pressed". An ellipsis survives being that small
                      because it is three dots either way; a star has an
                      outline to read. */}
                  <Glyph icon={faStar} on={starred} className="text-sm" />
                  {stars > 0 && <span className="text-note">{formatCount(stars)}</span>}
                </button>

                {/* Everything that is not buying it. */}
                <Menu
                  label="More"
                  align="right"
                  trigger={<MoreButton size="sm" />}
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
                    /* Staw: "remove from my inventory if you have it".
                       A real delete with no refund, so it asks first. */
                    ...(owned && !itsMine ? [{
                      label: 'Remove from my inventory',
                      icon: faTrash,
                      danger: true,
                      onSelect: () => setBinning(true),
                    }] : []),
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
            <MakerLine to={madeBy.to} name={madeBy.name} community={madeBy.community}>
              {!madeBy.community && (
                <NameMarks id={item.creator_id} className="text-mini" />
              )}
            </MakerLine>

            {/*
              * Tabs on top, and the frame hangs off them.
              *
              * Staw: "the tabs arent being tabs rn theyre INSIDE OF THE
              * FUCKING FRAME, the infos dont go well witht the about it
              * CUZ THE ABOUT IT MUST BE APART OF THE INFOS".
              *
              * Both halves of that are one mistake. I had put a tab row
              * inside a card, which is not a tab row, and I had made the
              * description its own tab as if it were a second subject.
              * It is not: what it costs, what it is, where it is worn
              * and what the maker wrote are all the same answer to
              * "what is this". They live in the About panel together.
              *
              * The market is the other subject, and it keeps its tab.
              */}
            <Folder
              label="About this item"
              value={leaf}
              onChange={setLeaf}
              bodyClassName="space-y-3.5"
              options={[
                { value: 'about' as const, label: 'About it', icon: faCircleInfo },
                ...(item.sells_until
                  ? [{ value: 'market' as const, label: 'Market', icon: faGem }]
                  : []),
              ]}
            >
            {leaf === 'market' ? (
              <Resale
                bare
                itemId={item.id}
                original={item.price}
                owned={owned}
                canTrade={!!profile && !profile.is_guest}
                cheapestId={buyable?.id}
                onChanged={() => { thing.reload(); market.reload(); resale.reload() }}
              />
            ) : (
            <>
            {/*
              * A limited says which of its two states it is in, because they
              * are not the same sentence. Still selling and closing soon is
              * a reason to hurry; closed is a reason to stop looking for a
              * button. Hiding the second one is what makes somebody press a
              * button the server is about to refuse.
              */}
            {item.sells_until && (
              /* No wall: it is already inside the frame the tabs
                 hang off, and a bordered box in there is the box in a
                 box all over again. A warning still gets its colour. */
              <p className={cn(
                'flex items-start gap-2 text-xs leading-relaxed',
                closed ? 'text-white/65' : 'font-bold text-warn-bright',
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
              <p className="text-xs leading-relaxed text-white/65">
                This is not in the Catalog. You can see it because you made it.
              </p>
            )}

            {/*
              * Price and the thing you do about it, as one block - the shop
              * leads with what it costs and the button to get it, rather than
              * a button and a price footnoted five facts down. The basket is
              * the square beside the buy, the same act deferred; everything
              * else is behind the dots in the corner.
              */}
            <FactGrid>
            <PriceHero
              now={resaleMode ? (cheapestResale ?? 0) : costs}
              was={!resaleMode && reduced ? item.price : undefined}
              free={!resaleMode && item.is_public && costs <= 0}
              notForSale={resaleMode ? cheapestResale == null : !item.is_public}
              resale={resaleMode && cheapestResale != null}
              worth={resaleMode && resaleWorth != null ? resaleWorth : undefined}
              /* On a resale, what the house charged - so the gold number
                 can be read as up or down rather than as a number. */
              original={resaleMode && item.price > 0 ? item.price : undefined}
            >
              <div className="flex items-center gap-2">
                {owned ? (
                  /* Yours already - the maker's own item, or a limited you
                     hold - so the button wears it rather than buys it. */
                  <BuyButton
                    className={buyWide}
                    price={0}
                    owned
                    ownedLabel="Wear it"
                    loading={busy}
                    disabled={!profile || profile.is_guest}
                    onClick={() => void take()}
                  />
                ) : won ? (
                  /* Not for sale at any price. The button goes to the
                     place that hands it out instead of pretending there
                     is something to buy. */
                  <Button
                    className={buyWide}
                    variant="shine"
                    icon={faGift}
                    onClick={() => navigate('/brixback')}
                  >
                    Win it in Brixback
                  </Button>
                ) : resaleMode ? (
                  /* Closed, so the shop is shut and the market is open. Gold,
                     and it takes the cheapest reseller by default. */
                  buyable ? (
                    <BuyButton
                      className={buyWide}
                      variant="gem"
                      price={buyable.price}
                      loading={busy}
                      disabled={!profile || profile.is_guest}
                      onClick={() => void buyCheapest()}
                    />
                  ) : (
                    <Button className={buyWide} disabled>No sellers yet</Button>
                  )
                ) : (
                  /* On sale from Kobblon, the ordinary way. */
                  <BuyButton
                    className={buyWide}
                    price={costs}
                    freeLabel="Take it"
                    loading={busy}
                    disabled={!profile || profile.is_guest || !item.is_public}
                    onClick={() => (costs <= 0 ? void take() : setConfirming(true))}
                  />
                )}

                {!owned && !won && !resaleMode && !closed && item.is_public && (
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
            </PriceHero>

            {/*
              * The facts, as tiles. What somebody wants to know before
              * spending Brix - what it is, where it goes, how old it is and
              * how many people already have it - each a little pressed panel
              * rather than a row in a list.
              */}
              {/* An ID, which is what it is. "Number" was describing the
                  digits rather than naming the thing. */}
              <FactTile label="ID" value={avatarTag(item.kind, item.content_id)} />
              <FactTile label="Type" value={KIND_WORDS[item.kind] ?? item.kind} />
              <FactTile label="Worn" value={WHERE_WORDS[item.slot] ?? item.slot} wide />
              {item.created_at && (
                <FactTile
                  label="Made"
                  value={new Date(item.created_at).toLocaleDateString(undefined, {
                    day: 'numeric', month: 'short', year: 'numeric',
                  })}
                />
              )}
              <FactTile
                label="Taken"
                value={typeof item.taken === 'number' && item.taken > 0
                  ? (item.taken === 1 ? '1 person has it' : `${item.taken} people have it`)
                  : 'Nobody yet'}
              />
            </FactGrid>

            {/*
              * What the maker wrote, with the facts rather than away
              * from them. A description is one more thing known about
              * the item, not a second place to go.
              */}
            {item.description ? (
              /* Plain text: a description is written by whoever made
                 the item, and user writing is never rendered as
                 trusted markup. */
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                <Linkify>{item.description}</Linkify>
              </p>
            ) : (
              <p className="text-sm text-muted">Nothing written about this one yet.</p>
            )}
            </>
            )}
            </Folder>
          </div>
        </div>
      </div>

      {/*
        * The market across the whole width, when there is one.
        *
        * It spent a round in the left column under the picture, which filled
        * the space under the viewer and opened a worse one beside itself: a
        * half-width panel with the rest of the row empty. Staw: "id rather it
        * to be more consistent and centered". The description is what fills
        * the left column; a market is a table of other people and wants the
        * room.
        */}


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

      <Confirm
        open={binning}
        onClose={() => setBinning(false)}
        onConfirm={async () => {
          try {
            await dropOwnedItem(item.id)
            say('Out of your inventory.', 'success')
            setBinning(false)
            setOwned(false)
            thing.reload()
          } catch (error) {
            say(error instanceof Error ? error.message : 'That did not work.', 'error')
          }
        }}
        tone="danger"
        icon={faTrash}
        title={`Remove ${item.name}?`}
        lead="It goes out of your inventory."
        points={[
          'You are not paid back. The Brix are gone.',
          'It comes off your avatar if you are wearing it.',
          'You can buy it again if it is still on sale.',
        ]}
        confirmText="Remove it"
      />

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
  /*
   * Whether the rig has ever been opened. Once it has, it stays mounted -
   * hidden behind the flat card rather than torn down - so switching back to
   * 3D shows the same thing at once instead of rebuilding the whole scene.
   * Staw: "why does 3d images always have to reload while we just keep the
   * same thing as long as the thing we want to put in image didnt change".
   */
  const [everRigged, setEverRigged] = useState(false)
  useEffect(() => { if (mode !== 'picture') setEverRigged(true) }, [mode])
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

  const showing = mode === 'me' ? (onMe ?? look) : look

  const WAYS = [
    /*
     * 2D for everything that can be put on a body now, not just garments and
     * saved cards. An accessory's flat view is drawn from its model here - a
     * front shot of the thing, no mannequin around it - which is the view
     * Staw asked for: "a front shot of the dummy wearing that accessory ...
     * but without the dummy and focused on that accessory".
     */
    { value: 'picture' as const, icon: faImage, label: '2D', on: !!flat || drawable || canRig },
    { value: 'body' as const, icon: faCube, label: '3D', on: canRig },
    { value: 'me' as const, icon: faUser, label: 'On me', on: canRig && !!profile && !profile.is_guest },
  ].filter((one) => one.on)

  return (
    <div className={viewerFrame}>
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
        {/* The flat card, in 2D. `WornPicture` draws it from the model when
            no card is saved, so an accessory has a front of its own here. */}
        {mode === 'picture' && (
          (flat || drawable || canRig) ? (
            <WornPicture item={item} alt={item.name} className="select-none p-4" />
          ) : (
            <p className="max-w-[18rem] px-4 text-center text-sm leading-relaxed text-muted">
              <Glyph icon={faShirt} className="mb-2 block text-2xl text-white/20" />
              No picture of this one yet. Its maker's card is drawn the next
              time they open Things to Wear.
            </p>
          )
        )}

        {/* The rig, kept alive once opened and only hidden in 2D, so coming
            back to 3D never rebuilds it. */}
        {everRigged && (
          <div className={cn('absolute inset-0', mode === 'picture' && 'invisible')}>
            {waiting
              ? <Skeleton className="h-full w-full" />
              : <AvatarStage look={showing} turning={false} handled className="h-full w-full" />}
          </div>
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
