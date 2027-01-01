import { Link, Navigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons'
import { StoryPage } from '@/components/layout/StoryPage'
import { Button } from '@/components/ui/Button'
import { AboutShell } from '@/components/layout/AboutShell'
import { Kobby } from '@/components/brand/Kobby'
import { Slab } from '@/components/ui/Slab'
import { PageHeader } from '@/components/ui/PageHeader'
import { policies, policyBySlug } from '@/content/policies'
import { useAtTitle } from '@/hooks/useTitle'

const readable = (day: string) =>
  new Date(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

/** One rule, at its own address, so support can point at it. */
export function PolicyPage() {
  const { slug = '' } = useParams()
  const policy = policyBySlug(slug)
  useAtTitle(policy?.title ?? 'Policies')

  if (!policy) return <Navigate to="/policies" replace />

  return (
    <StoryPage
      eyebrow={policy.eyebrow}
      title={policy.title}
      intro={policy.intro}
      updated={policy.updated}
      sections={policy.sections}
      footnote={policy.footnote}
    />
  )
}

/**
 * Every rule in one place, which is the thing a policy hub is for.
 *
 * It was a washed opening, a band, a `BandHead` with an eyebrow over it and
 * then nine cards in a grid, three thousand pixels tall and mostly air.
 * Staw, twice: too corporate, simplify, and make the pages look like each
 * other. Then: "way simpler and more basic, and more like the rest of the
 * Kobblon pages (keep the actual topbar tho)".
 *
 * So the decoration is gone. No tilted panels, no squiggle between them, no
 * mascot stuck to a corner, no bar for Kobby to answer in. A `PageHeader`
 * and `Slab`s, which is what every other page on Kobblon is built from, and
 * the shell for the topbar and the foot.
 *
 * The nine documents stay one list. A list is run down with an eye; a grid
 * of nine cards is read across, which is the wrong motion for "find the one
 * I came for".
 */
export default function PolicyHub() {
  useAtTitle('Policies')

  return (
    <AboutShell
      top={
        /*
          * The padding has to beat the bar, not merely be generous.
          *
          * The shell gives the Ribbon marginBottom: -barHigh whenever
          * a `top` is passed, so this block is pulled up by the bar's
          * whole height on purpose, the way a hero is. Measured, the
          * bar runs to 149px, so pt-32 at 128px still left the title
          * behind the wordmark. AtTop carried its own clearance for
          * exactly this; a PageHeader has none.
          */
        <div className="mx-auto max-w-4xl px-5 pb-2 pt-48 sm:px-8 sm:pt-52">
          {/*
            * Above the words, centred, which is where every other page
            * on Kobblon puts one: EmptyState, NotFound and the Brix
            * code screen all read mascot, then heading, then body.
            *
            * It was an `aside` first, beside the title. Staw did not
            * like the placement and he was right: nothing else on the
            * site does that, and next to a centred title it shoved
            * the words off the middle and left the face hanging in
            * the air.
            */}
          <div className="flex flex-col items-center text-center">
            <Kobby mood="style" size="md" />
            <div className="mt-5 w-full">
              <PageHeader
                title="The rules. All of them!"
                lead="Nine of them. Written to be read, not to be agreed to."
              />
            </div>
          </div>
        </div>
      }
    >
      <div className="mx-auto max-w-4xl space-y-6 px-5 pb-14 sm:px-8">
        <Slab title="Everything written down" flush>
          <ul className="divide-y-2 divide-ink-line">
            {policies.map((policy) => (
              <li key={policy.slug}>
                <Link
                  to={`/policies/${policy.slug}`}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink-hover"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-extrabold leading-tight">
                      {policy.title}
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted">{policy.blurb}</span>
                  </span>
                  <span className="hidden shrink-0 text-mini font-bold uppercase tracking-wide text-muted sm:block">
                    {readable(policy.updated)}
                  </span>
                  <Glyph
                    icon={faArrowRight}
                    className="shrink-0 text-link transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Slab>

        {/* The two doors that matter when a rule is about you. Side by
            side and square, rather than two panels leaning opposite ways. */}
        <div className="grid gap-6 sm:grid-cols-2">
          <Slab title="Where you stand">
            <p className="text-sm leading-relaxed text-muted">
              Every decision against your account, what it switched off, and how
              to argue with it.
            </p>
            <div className="mt-4"><Button to="/standing" variant="subtle">Have a look</Button></div>
          </Slab>

          <Slab title="Write to a person!">
            <div className="flex items-start gap-4">
              <Kobby mood="wave" size="sm" className="hidden shrink-0 sm:block" />
              <div className="min-w-0">
                <p className="text-sm leading-relaxed text-muted">
                  Not a bot, and not a form that goes nowhere. The reply lands in
                  your Kobblon inbox.
                </p>
                <div className="mt-4"><Button to="/support/tickets" variant="yes">Say something</Button></div>
              </div>
            </div>
          </Slab>
        </div>

        <Slab title="The honest bit">
          <p className="text-sm leading-relaxed text-muted">
            These say what actually happens. They have not been through a lawyer
            yet, and they will be before Kobblon opens widely. We would rather
            tell you that than pretend.
          </p>
        </Slab>
      </div>
    </AboutShell>
  )
}

/*
 * The three addresses people linked to before the hub existed still answer,
 * by sending the reader to the one copy. A second rendering of the same
 * wording at a second address is how two privacy pages start disagreeing.
 */
export function Terms() { return <Navigate to="/policies/terms" replace /> }
export function Guidelines() { return <Navigate to="/policies/guidelines" replace /> }
export function Privacy() { return <Navigate to="/policies/privacy" replace /> }
