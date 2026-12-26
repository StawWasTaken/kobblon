import { useState } from 'react'
import { Link } from 'react-router-dom'
import { faBolt, faGift } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Icon } from '@/components/brand/Icon'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { CurrencyMark } from '@/components/brand/Currency'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useTitle } from '@/hooks/useTitle'
import {
  claimKlubOffer, klubOffers, klubPlans, myKlub,
  type KlubPlan,
} from '@/lib/api'
import { formatCount } from '@/lib/format'
import { cn } from '@/lib/cn'

/*
 * Klub Kobblon.
 *
 * The prices come from `klub_plans`, the free windows from `klub_offers`,
 * and whether an offer is open to *you* from `my_klub`. Nothing on this
 * page decides any of it: a page that works out its own eligibility offers
 * a free year to somebody who cannot have one, and a page that sends its
 * own price sets it.
 *
 * Cards: there is no processor. The payment card says so where somebody
 * actually looks for it - after they have picked a plan - rather than in a
 * box above the prices.
 */

const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`

/** By the month, which is the number worth comparing two plans on. */
const monthly = (plan: KlubPlan) => euros(Math.round(plan.cents / plan.months))

/**
 * What a membership does. Every one of these is enforced by the server.
 *
 * Nothing aspirational goes in this list. A perk here that the runtime
 * does not actually do is a promise taken in money, which is worse than
 * a short list.
 */
const perks = [
  { title: 'A gold hard hat by your name', mark: true, tone: 'gem' },
  /* The reaction face itself, and with no `tone` it is painted the colour
     of the row rather than its own yellow: the coloured one is what a face
     looks like once somebody has pressed it. */
  { title: 'React to Worlds and clips', face: 'reaction-smile' as const, tone: 'brand' },
  /*
   * 15% off, worked out by `klub_price` in the database and shown on the
   * Gamepass itself as `klub_price`. The number lives in one place, so
   * this line says the share and never the sum.
   */
  { title: '15% off every Gamepass', face: 'discount' as const, tone: 'space' },
] as const

/*
 * The mark's colour, spelled out rather than built, because `cn` is a
 * plain join and Tailwind only keeps a class it can see written down.
 *
 * The square behind it stays the plain raised one. A tinted square under
 * a mark of the same colour is the pair nobody can read: the gold hat on
 * gold came out as a dark shape on mud.
 */
const TONES = {
  gem: 'text-gem-bright',
  brand: 'text-brand-bright',
  space: 'text-space-bright',
} as const

export default function Klub() {
  useTitle('Klub Kobblon')
  const { profile } = useAuth()
  const toast = useToast()

  const plans = useAsync(() => klubPlans(), [])
  const offers = useAsync(() => klubOffers(), [])
  const mine = useAsync(async () => (profile ? myKlub() : null), [profile?.id])

  const [busy, setBusy] = useState(false)

  const here = mine.data
  const running = here && here.tier !== 'none'

  /* Cheapest by the month, worked out from the rows rather than written
     into one of them, so it follows a price change on its own. */
  const best = (plans.data ?? []).reduce<KlubPlan | null>(
    (low, one) => (!low || one.cents / one.months < low.cents / low.months ? one : low), null,
  )?.code

  /* The offers this account can take right now. The server says which. */
  const open = (offers.data ?? []).filter((one) => (here?.offers ?? []).includes(one.code))

  const take = async (code: string) => {
    setBusy(true)
    const answer = await claimKlubOffer(code).catch(() => 'wrong' as const)
    setBusy(false)
    if (answer === 'given') {
      mine.reload()
      toast('In the Klub. Enjoy.', 'success')
    } else if (answer === 'had') {
      toast('You have already had that one.')
    } else if (answer === 'shut') {
      toast('That offer has closed.')
    } else {
      toast('That offer is not for this account.')
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-4 sm:px-4">

      {/* ------------------------------------------------------------ top */}
      <header className="relative overflow-hidden kob-cut-lg border-2 border-ink-line">
        <img
          src="/brand/waves.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        {/*
          * A club card, not a product banner. Staw: "i want it to be a
          * friendly design", so the badge is big, the words speak to the
          * person, and a member sees their own name on it the way a card
          * in a wallet has a name on it.
          */}
        <div className="relative p-4 pb-16 sm:p-7 sm:pb-20">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gem/20 sm:h-20 sm:w-20">
              <Icon name="klub-badge" className="h-10 w-10 sm:h-12 sm:w-12" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-extrabold leading-none sm:text-4xl">
                Klub Kobblon
              </h1>
              <p className="mt-2 text-sm font-bold text-on-art/80">
                {running
                  ? here!.tier === 'life'
                    ? `You are in for life, ${profile?.display_name ?? 'friend'}!`
                    : `You are in${here!.is_trial ? ' free' : ''} until ${day(here!.until!)}!`
                  : 'No adverts, more of everything, and a gold hat by your name!'}
              </p>
            </div>
          </div>

          {/*
            * The question lives in the banner, not above the cards. Put
            * over them it floated in the banner's bottom edge, which is
            * the same fault as a tab drawn inside its own frame.
            */}
          <p className="mt-5 text-center font-display text-lg font-extrabold">
            How long do you want in?
          </p>
        </div>
      </header>

      {/* --------------------------------------------------------- plans */}
      {plans.error && <ErrorState message="The plans did not turn up. Give it a second and try again!" />}
      {plans.loading && <Skeleton className="h-44" />}

      {plans.data && (
        /*
          * The piles, lifted over the banner.
          *
          * Staw: "i want the cards to be similar to the ones on the
          * screenshot and slightly over the banner & background". So the
          * row is pulled up into the bottom of the header and drawn over
          * it, which is also why each tile is opaque: half a tile sitting
          * on a photograph has to cover it.
          */
        /* Pulled up with `top`, not with a negative margin: the page is a
           `space-y-4`, which writes `margin-top` on every child but the
           first and would overwrite it. `-mb-8` takes back the space the
           shift leaves at the bottom. */
        <div className="relative -top-10 z-10 -mb-10 grid gap-3 px-1 sm:grid-cols-2 lg:grid-cols-4">
          {plans.data.map((plan) => {
            const top = best === plan.code
            /* No purple one. Staw: "its ugly the purple thing". The
               longest plan is already the cheapest by the month and
               already wears Top pick; a second colour on top of that was
               the card shouting twice. */
            return (
              <Link
                key={plan.code}
                to={`/klub/pay/${plan.code}`}
                className={cn(
                  'group relative flex flex-col overflow-hidden kob-cut-lg border-2 bg-ink-card shadow-[0_12px_30px_rgba(0,0,0,0.45)] transition-colors',
                  /* Gold, because gold is what the Klub is. A white edge
                     and a white chip were the one pair on this page that
                     belonged to no colour in particular. */
                  top ? 'border-gem hover:border-gem-bright' : 'border-ink-line hover:border-gem/60',
                )}
              >
                {/*
                  * The flag sits on its own line above the name rather
                  * than over the top right corner. Staw circled the
                  * two-year card: a chip pinned to the corner lands on
                  * the words when the name is long, and the card next to
                  * it clipped "Best liked" against its own edge.
                  */}
                {/* The row is there whether or not this card has a flag,
                    so four cards in a line share a baseline instead of
                    two of them sitting lower than the others. */}
                <span className="flex min-h-[1.6rem] px-4 pt-3">
                  {(top || plan.flag) && (
                    <span className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-mark font-extrabold uppercase tracking-wide',
                      top ? 'bg-gem text-gem-ink' : 'bg-ink-raised text-muted',
                    )}>
                      {top && <Glyph icon={faBolt} />}
                      {top ? 'Top pick' : plan.flag}
                    </span>
                  )}
                </span>

                {/* White, whatever the card is. The purple one had a
                    purple name on a purple tint, which is the one pair on
                    this card nobody can read. */}
                <p className="px-4 pb-1 pt-1.5 font-display text-base font-extrabold">
                  {plan.label}
                </p>

                {/*
                  * The price is the big number, not the length.
                  *
                  * The card said "Three months" in words and then "3 mo"
                  * in numerals underneath, with the same badge on all
                  * four so the mark told you nothing. Two of the three
                  * loudest things on the card were the one fact already
                  * in its name.
                  *
                  * You pick a plan by what it costs, so that is what is
                  * set in the big type, with the per-month under it
                  * because that is the figure that compares two plans.
                  */}
                <div className="px-4 pb-3">
                  <span className="block font-display text-3xl font-extrabold leading-none tabular-nums text-white">
                    {euros(plan.cents)}
                  </span>
                  <span className="mt-1 block text-mini text-muted">
                    {monthly(plan)} a month
                  </span>
                </div>

                <span className="mt-auto flex items-center justify-between gap-2 border-t-2 border-ink-line px-4 py-2.5">
                  <span className="text-xs text-muted">or</span>
                  <span className="inline-flex items-center gap-1 text-sm font-extrabold">
                    <CurrencyMark className="h-[0.95em] w-[0.95em]" />
                    {formatCount(plan.brix)}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      )}

      {/* --------------------------------------------------------- offers */}
      {open.map((offer) => (
        <div
          key={offer.code}
          className="flex flex-wrap items-center gap-4 kob-cut-lg border-2 border-space-deep bg-space/15 px-5 py-4"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-space-bright text-on-art">
            <Glyph icon={faGift} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-extrabold">{offer.title}</p>
            <p className="mt-0.5 text-sm text-muted">Open until {day(offer.closes)}.</p>
          </div>
          <Button variant="yes" disabled={busy} onClick={() => void take(offer.code)}>
            {offer.months === 12 ? 'Claim the free year' : `Claim ${offer.months} months`}
          </Button>
        </div>
      ))}

      {!profile && (
        <div className="flex flex-wrap items-center gap-4 kob-cut-lg border-2 border-ink-line bg-ink-card px-5 py-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-raised text-brand-bright">
            <Glyph icon={faGift} />
          </span>
          <p className="min-w-0 flex-1 text-sm font-bold">
            A free year of Klub is going. Log in to claim it.
          </p>
          <Button to="/login" variant="yes">Log in</Button>
        </div>
      )}

      {/* ---------------------------------------------------------- perks */}
      <section>
        <h2 className="kob-stroke font-display text-lg font-extrabold">
          Everybody in the Klub gets
        </h2>
        {/*
          * One strip, not three cards.
          *
          * Each of these is four words. Three of them in tall centred
          * boxes made a row of mostly empty card with a sentence at the
          * bottom of it, which is the shape Staw means by cards piled up
          * with explanations. The mark goes beside the words and the
          * three share one frame.
          */}
        <Card className="mt-3 divide-y-2 divide-ink-line p-0 sm:flex sm:divide-x-2 sm:divide-y-0">
          {perks.map((perk) => (
            <span key={perk.title} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center kob-cut bg-ink-raised">
                {'mark' in perk
                  ? <Icon name="klub-badge" className="h-6 w-6" />
                  : <Icon name={perk.face} className={cn('h-5 w-5', TONES[perk.tone])} />}
              </span>
              <span className="min-w-0 text-sm font-bold">{perk.title}</span>
            </span>
          ))}
        </Card>
        <p className="mt-3 text-center text-sm text-muted">
          More on the way. Tell us what you want in it!
        </p>
      </section>

    </div>
  )
}
