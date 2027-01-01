import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faArrowUp } from '@fortawesome/free-solid-svg-icons'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { AboutShell } from './AboutShell'
import { Slab } from '@/components/ui/Slab'
import { PageHeader } from '@/components/ui/PageHeader'
import { Kobby } from '@/components/brand/Kobby'
import { Reveal } from '@/components/about/Reveal'
import { cn } from '@/lib/cn'

export type StorySection = {
  id: string
  heading: string
  body: string[]
  /** Optional lines that read as a list rather than as prose. */
  points?: { label: string; note?: string; tone?: 'done' | 'building' | 'next' }[]
}

const toneLook: Record<string, string> = {
  done: 'border-space/40 bg-space/15 text-space-bright',
  building: 'border-brand-bright/50 bg-brand/20 text-white',
  next: 'border-white/15 bg-white/[0.06] text-white/60',
}

const toneWord: Record<string, string> = {
  done: 'Built',
  building: 'Being built',
  next: 'Next',
}

/**
 * The pages that are a rule rather than a pitch: the terms, the
 * guidelines, the nine policies.
 *
 * They sit on the same shell as the rest of the About side now - the same
 * sticky bar, the same wash at the top, the same foot - but they keep
 * their own body, and that is deliberate. The other About pages are bands
 * of pictures you scroll past; a policy is a document you read, and a
 * document wants one column, a contents rail that follows the reading,
 * and numbered sections you can point somebody at. Giving this page the
 * showcase treatment would be decorating a thing whose whole job is to be
 * read carefully.
 *
 * What it does take from the new system: the opening every other At
 * Kobblon page has, and the panels. Staw: these pages were still on the
 * old drawing while the hub that links to them had moved, so a policy
 * opened on a different kind of page from the one it was reached from.
 * The contents rail and the document each sit in a named panel, the
 * first of them starting on top of the opening the way the other pages
 * do - and inside the panel nothing leans, because this is the one kind
 * of page on the site whose whole job is to be read carefully.
 */
export function StoryPage({
  eyebrow, title, intro, sections, footnote, updated,
}: {
  eyebrow: string
  title: string
  intro: string
  sections: StorySection[]
  footnote?: string
  /** The day the wording last changed, for a page that is a rule. */
  updated?: string
}) {
  const [active, setActive] = useState(sections[0]?.id ?? '')

  // The rail follows the reading rather than the clicking, so it is right
  // even when somebody scrolls past three sections at once.
  useEffect(() => {
    const spy = new IntersectionObserver(
      (entries) => {
        const seen = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (seen) setActive(seen.target.id)
      },
      { rootMargin: '-20% 0px -65% 0px' },
    )
    sections.forEach((section) => {
      const node = document.getElementById(section.id)
      if (node) spy.observe(node)
    })
    return () => spy.disconnect()
  }, [sections])

  return (
    <AboutShell
      top={
        /* pt-48 because the shell pulls a `top` up by the bar's whole
           height on purpose. AtTop carried its own clearance. */
        /* pb-24 is the room AtTop's own pb-24 used to leave. Without it the
           intro runs under the two boxes, which start on top of this
           block rather than after it. */
        <div className="mx-auto max-w-5xl px-5 pb-24 pt-48 sm:px-8 sm:pt-52">
          <PageHeader title={title} lead={intro} />
          <p className="mt-4 text-sm font-bold text-muted">
            {eyebrow}
            {updated && (
              <>
                {' '}&middot; last changed{' '}
                {new Date(updated).toLocaleDateString(undefined, {
                  day: 'numeric', month: 'long', year: 'numeric',
                })}
              </>
            )}
          </p>
        </div>
      }
    >
      <div className="relative z-10 -mt-12 sm:-mt-16">
      <div className="mx-auto max-w-5xl px-5 pb-16 sm:px-8">
        <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
          {/* --------------------------------------------------- contents */}
          <aside className="hidden lg:block">
            <Slab title="Contents" className="sticky top-28">
              {/*
               * A rule down the side with the reading marked on it, rather
               * than a stack of filled pills. The rail is a map of a
               * document; a pill per line reads as nine buttons.
               */}
              <ul className="border-l border-white/10">
                {sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className={cn(
                        '-ml-px flex gap-3 border-l-2 py-2 pl-4 text-sm font-semibold transition-colors',
                        active === section.id
                          ? 'border-brand-bright text-white'
                          : 'border-transparent text-white/40 hover:border-white/25 hover:text-white',
                      )}
                    >
                      <span className="tabular-nums text-white/25">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">{section.heading}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Slab>
          </aside>

          {/* ---------------------------------------------------- sections */}
          {/*
           * One column of text, not nine dark boxes.
           *
           * Staw: "we also need a better design for the policies rather than
           * this". What was there put every section in a rounded-lg card on a
           * card-coloured panel, so a page whose whole job is to be read
           * looked like a settings screen and read like one - nine
           * containers of equal weight, none of which is a paragraph you
           * settle into. A document is a measure, a size of type, and air:
           * the section number sits in the margin on a wide screen, the
           * heading has a hairline over it, and the body is at reading size
           * on the page's own floor with nothing boxing it in.
           */}
          {/* The sunglasses on the corner, the way every other At
              Kobblon page wears one now. */}
          <Slab title="The document" spill className="relative min-w-0">
            <Kobby
              mood="style"
              size="sm"
              className="pointer-events-none absolute -top-10 right-2 z-20 hidden -rotate-12 sm:block"
            />
            {sections.map((section, index) => (
              <Reveal
                key={section.id}
                as="section"
                className="scroll-mt-24 border-t border-white/10 pt-6 first:border-t-0 first:pt-0 [&+section]:mt-14"
              >
                <div id={section.id} className="-mt-24 pt-24">
                  <p className="font-display text-sm font-extrabold tabular-nums tracking-[0.2em] text-brand-bright">
                    {String(index + 1).padStart(2, '0')}
                  </p>
                  <h2 className="mt-3 font-display text-[clamp(1.6rem,2.6vw,2.25rem)] font-extrabold leading-tight">
                    {section.heading}
                  </h2>

                  {/*
                   * Numbered clauses, because these documents are now long
                   * enough that "the bit about guest accounts" is not a
                   * reference anybody can act on. Support, moderation and an
                   * appeal can all cite 3.5 and mean one sentence. The number
                   * is in the margin on a wide screen so the measure of the
                   * text is unaffected, and inline under it.
                   */}
                  {section.body.map((paragraph, line) => (
                    <p
                      key={paragraph}
                      className="relative mt-5 text-[1.0625rem] leading-[1.75] text-white/70 sm:pl-14 sm:[text-indent:0]"
                    >
                      <span className="mr-2 font-display text-sm font-extrabold tabular-nums text-white/25 sm:absolute sm:left-0 sm:top-1 sm:mr-0">
                        {index + 1}.{line + 1}
                      </span>
                      {paragraph}
                    </p>
                  ))}

                  {!!section.points?.length && (
                    <ul className="mt-7 border-t border-white/[0.07]">
                      {section.points.map((point) => (
                        <li
                          key={point.label}
                          className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 border-b border-white/[0.07] py-3.5"
                        >
                          <span className="min-w-0 flex-1 text-sm font-bold">{point.label}</span>
                          {point.note && (
                            <span className="w-full text-sm leading-relaxed text-white/55 sm:w-auto sm:flex-[2]">
                              {point.note}
                            </span>
                          )}
                          {point.tone && (
                            <span
                              className={cn(
                                'shrink-0 rounded-full border-2 px-2.5 py-0.5 text-mini font-extrabold uppercase tracking-wide',
                                toneLook[point.tone],
                              )}
                            >
                              {toneWord[point.tone]}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Reveal>
            ))}

            {footnote && (
              <p className="mt-14 border-t border-white/10 pt-8 text-sm leading-relaxed text-white/40">
                {footnote}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-2 text-sm font-bold text-link hover:underline"
              >
                <Glyph icon={faArrowUp} className="text-xs" />
                Back to the top
              </button>
              <Link to="/policies" className="text-sm font-semibold text-white/45 hover:text-white">
                All policies
              </Link>
            </div>
          </Slab>
        </div>
      </div>
      </div>
    </AboutShell>
  )
}

export type StoryIcon = IconDefinition
