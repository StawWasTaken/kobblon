import { Link, Navigate, useParams } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons'
import { StoryPage } from '@/components/layout/StoryPage'
import { Button } from '@/components/ui/Button'
import { AboutShell } from '@/components/layout/AboutShell'
import { AtTop } from '@/components/about/AtTop'
import { AskKobby } from '@/components/about/AskKobby'
import { Panel, Squiggle, StuckFace } from '@/components/about/Panel'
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
 * Staw, on the whole At Kobblon side: too corporate, simplify, and make the
 * pages look like each other.
 *
 * So: the shared `AtTop`, the bar Kobby answers in straight away, and the
 * nine documents as **one list**. A list is run down with an eye; a grid of
 * nine cards is read across, which is the wrong motion for "find the one I
 * came for".
 */
export default function PolicyHub() {
  useAtTitle('Policies')

  return (
    <AboutShell
      top={
        <AtTop
          title={<>The rules. All of them!</>}
          says="Nine of them. Written to be read, not to be agreed to."
          /* Room under the opening for the first panel, which starts on
             top of it. Without this the panel lands on Kobby's bar. */
          className="pb-24"
        >
          <AskKobby className="mt-7 max-w-xl text-left" />
          <StuckFace face="sunglasses" turn={-12} className="bottom-8 right-10 hidden sm:block" size="h-16 w-16" />
        </AtTop>
      }
    >
      {/* The page starts on top of the opening, not under it. */}
      <div className="relative z-10 -mt-12 sm:-mt-16">
        <div className="mx-auto max-w-5xl space-y-7 px-5 pb-12 sm:px-8">

          {/*
           * Nine documents as one list rather than nine panels. A list is
           * run down with an eye; nine boxes are read across, which is the
           * wrong motion for "find the one I came for". The panel around
           * it is what makes it part of this side of the site.
           */}
          <Panel name="Everything written down" tone="brand" lean={-2} shape={0} className="mr-auto w-full sm:w-[95%]">
            <ul className="divide-y-2 divide-ink-line overflow-hidden rounded-[1.2rem] border-2 border-ink-line">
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
          </Panel>

          <Squiggle />

          {/* The two doors that matter when a rule is about you. */}
          <div className="grid gap-7 sm:grid-cols-2">
            <Panel name="Where you stand" tone="gold" lean={-2.5} shape={2} className="sm:mt-3">
              <p className="text-sm leading-relaxed text-muted">
                Every decision against your account, what it switched off, and how
                to argue with it.
              </p>
              <div className="mt-4"><Button to="/standing" variant="subtle">Have a look</Button></div>
            </Panel>

            <Panel name="Write to a person!" tone="green" lean={2.5} shape={1} className="sm:-mt-2">
              <StuckFace face="shocked" turn={10} className="-top-9 right-8" size="h-12 w-12" />
              <p className="text-sm leading-relaxed text-muted">
                Not a bot, and not a form that goes nowhere. The reply lands in
                your Kobblon inbox.
              </p>
              <div className="mt-4"><Button to="/support/tickets" variant="yes">Say something</Button></div>
            </Panel>
          </div>

          <Panel name="The honest bit" tone="violet" lean={1.5} shape={0} className="ml-auto w-full sm:w-[92%]">
            <p className="text-sm leading-relaxed text-muted">
              These say what actually happens. They have not been through a lawyer
              yet, and they will be before Kobblon opens widely. We would rather
              tell you that than pretend.
            </p>
          </Panel>
        </div>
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
