import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { faBars, faXmark } from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Button } from '@/components/ui/Button'
import { UserMenu } from '@/components/layout/UserMenu'
import { useAuth } from '@/hooks/useAuth'
import { asset } from '@/lib/asset'
import { cn } from '@/lib/cn'

/**
 * The At Kobblon bar, hung off a ribbon.
 *
 * The pill bar this replaces was a good pill bar and it was the wrong
 * idea: a floating rounded rectangle with five words centred in it is
 * what every site built since about 2018 has across the top, and these
 * pages are meant to feel like a sign over a playground.
 *
 * So it is Staw's ribbon - a wide curved banner, drawn, with the wordmark
 * sitting half on it and half above it the way a painted sign does, and
 * the links set along the curve rather than on a straight line. The two
 * end links are dropped a few pixels because the ribbon is highest in the
 * middle; that offset is the whole trick and it is why the words look
 * placed by a person rather than laid out by a grid.
 *
 * It keeps everything the pill did:
 *
 *  - it floats over the page's opening rather than sitting on a band of
 *    its own, so `AboutShell` still pulls the opening up by its measured
 *    height and no page starts with a black strip;
 *  - it sticks, because a sign-up button that scrolls away at the top of
 *    a page whose job is signing somebody up is a button that is not
 *    there;
 *  - signed in it shows the account menu rather than telling somebody
 *    with an account to make one.
 *
 * Below `sm` there is no ribbon. A banner 1200px wide drawn at 360 is a
 * blue smear with unreadable words on it, so the phone keeps the plain
 * bar and the burger.
 */
export type AboutLink = { to: string; label: string }

export const ABOUT_NAV: AboutLink[] = [
  { to: '/about', label: 'What is Kobblon' },
  { to: '/forum', label: 'Forum' },
  { to: '/support', label: 'Support' },
  { to: '/policies', label: 'Policies' },
  { to: '/download', label: 'Download' },
]

/** Flat, for anything that wants every page on this side in order. */
export const ABOUT_LINKS: AboutLink[] = ABOUT_NAV

/*
 * How far each link sits off the straight line, in pixels, left to right.
 *
 * The ribbon rises towards its middle, so the words have to as well. Read
 * off the art rather than guessed: the ends sit nine pixels low, the two
 * either side of centre two, and the middle one two high.
 */
const CURVE = [9, 2, -2, 2, 9]

export function Ribbon({ className, measure, style }: {
  className?: string
  /** The shell pulls the opening up with this. */
  style?: React.CSSProperties
  /** The shell holds this so it can pull its opening up by exactly the
   *  bar's height, rather than by a number written down once. */
  measure?: React.Ref<HTMLElement>
}) {
  const { profile } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  // A link followed with the menu open leaves the menu open over the new page.
  useEffect(() => setOpen(false), [pathname])

  const here = (to: string) => pathname.startsWith(to)

  return (
    <header ref={measure} style={style} className={cn('sticky top-0 z-40', className)}>
      {/* ------------------------------------------------- the phone bar */}
      <div className="px-3 pt-3 sm:hidden">
        <div className={cn(
          'relative mx-auto flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5',
          'border-white/10 bg-ink/90 shadow-pop backdrop-blur-xl',
          open && 'rounded-b-none',
        )}>
          <button
            type="button"
            onClick={() => setOpen((was) => !was)}
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            aria-expanded={open}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10"
          >
            <Glyph icon={open ? faXmark : faBars} className="text-lg" />
          </button>

          <Link to="/" className="shrink-0">
            <img src={asset('/brand/wordmark.png')} alt="Kobblon" className="h-6 select-none" />
          </Link>

          <span className="ml-auto flex items-center gap-2">
            {profile ? <UserMenu trigger="avatar" /> : <Button to="/signup" size="sm" variant="yes">Sign up</Button>}
          </span>
        </div>

        {open && (
          <nav className="mx-auto rounded-b-2xl border-2 border-t-0 border-white/10 bg-ink/90 px-3 pb-3 pt-2 shadow-pop backdrop-blur-xl">
            {ABOUT_NAV.map((one) => (
              <Link
                key={one.to}
                to={one.to}
                className={cn(
                  'block rounded-xl px-4 py-3 text-sm font-bold transition-colors',
                  here(one.to) ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white',
                )}
              >
                {one.label}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {/* ---------------------------------------------------- the ribbon */}
      <div className="pointer-events-none hidden px-4 pt-4 sm:block">
        <div className="relative mx-auto max-w-5xl">
          <div className="relative z-20 flex justify-center">
            <Link to="/" className="pointer-events-auto">
              <img
                src={asset('/brand/wordmark.png')}
                alt="Kobblon"
                className="h-12 select-none drop-shadow-[0_4px_0_rgba(0,0,0,0.5)] sm:h-16"
              />
            </Link>
          </div>

          {/* The ribbon slides up under the wordmark's lower half. */}
          <div className="relative z-10 -mt-7 sm:-mt-9">
            <img
              src={asset('/brand/nav-ribbon.webp')}
              alt=""
              aria-hidden="true"
              className="w-full select-none drop-shadow-[0_5px_0_rgba(0,0,0,0.35)]"
            />
            {/*
             * The links are the middle of the banner and nothing else is,
             * so they are centred on it and evenly spaced - the sign reads
             * as one row of words on a curve rather than five chips.
             * The page you are on is marked by a bar under the word, not
             * by a filled pill: a pill on a curve sits at an angle to it
             * and reads as a sticker somebody dropped on the sign.
             */}
            {/*
             * Five equal cells across the banner, so the middle word sits
             * on the middle of the sign.
             *
             * Two versions of "centred" were wrong before this. Centring
             * the row on the banner put the row's middle there, which is
             * between two words, and centring it in the space the account
             * leaves moved the whole thing left. Staw drew a line down the
             * middle of the banner to show it: what has to be on that line
             * is the third link.
             *
             * So the links are not spaced by a gap at all - they are five
             * equal-width cells, which puts the third one's centre on the
             * nav's centre, and the nav's centre on the banner's. The
             * account is taken out of the flow for the same reason: in it,
             * it would push all five off that line.
             */}
            <div className="absolute inset-0 flex items-center">
            {/*
             * Symmetric padding, because anything else moves the middle
             * cell off the middle - and wide enough that the last word
             * stops before the account rather than under it.
             *
             * The width is the same whoever is looking, and that is the
             * point. Widening it for the signed-out account made the
             * cells narrower than the longest word - "What is Kobblon" -
             * and a cell that cannot hold its word stops being equal to
             * the others, which pushed the middle word off the middle.
             * Staw caught it within the minute.
             *
             * So the padding stays at a width every cell can hold, and
             * the signed-out controls are made narrower instead.
             */}
            <nav className="flex flex-1 items-center px-[17%]">
              {ABOUT_NAV.map((one, i) => (
                <Link
                  key={one.to}
                  to={one.to}
                  className={cn(
                    'pointer-events-auto relative flex-1 whitespace-nowrap text-center',
                    /* A step smaller than it was: five cells, each wide
                       enough to hold its own word, have to fit between
                       two paddings wide enough to clear the account. */
                    'font-display text-sm font-extrabold lg:text-base',
                    'drop-shadow-[0_2px_0_rgba(0,0,0,0.45)] transition-colors',
                    here(one.to) ? 'text-on-art' : 'text-on-art/80 hover:text-on-art',
                  )}
                  style={{ transform: `translateY(${CURVE[i] ?? 0}px)` }}
                >
                  {one.label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      /* Under the word, not under the cell the word sits
                         in, which is wider than it. */
                      'absolute inset-x-[12%] -bottom-1.5 h-[3px] rounded-full bg-on-art transition-opacity',
                      here(one.to) ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                </Link>
              ))}
            </nav>

            {/*
             * The account sits on the ribbon's right end, on the banner
             * itself rather than floating above it, and takes the same
             * drop as the link nearest it so it follows the curve.
             */}
            {/*
             * Inset from the end rather than at it: the banner tapers to
             * a point, so a button at the very edge hangs off the thin
             * part of it and reads as stuck to the outside of the sign.
             */}
            <span
              className="pointer-events-auto absolute right-[4%] top-1/2 z-30 flex -translate-y-1/2 items-center gap-2.5"
              style={{ marginTop: CURVE[CURVE.length - 1] }}
            >
              {profile ? <UserMenu trigger="avatar" /> : (
                <>
                  {/*
                   * Log in is a word rather than a button. Two buttons
                   * here are as wide as two of the links, and that width
                   * has to come out of the links - which is what bent the
                   * row the first time. Of the two actions this bar is
                   * for one of them.
                   */}
                  <Link
                    to="/login"
                    className="hidden text-sm font-bold text-on-art/85 drop-shadow-[0_2px_0_rgba(0,0,0,0.45)] hover:text-on-art lg:inline"
                  >
                    Log in
                  </Link>
                  <Button to="/signup" size="sm" variant="yes">Sign up</Button>
                </>
              )}
            </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
