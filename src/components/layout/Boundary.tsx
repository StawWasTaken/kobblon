import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Kobby } from '@/components/brand/Kobby'
import { PixelField } from '@/components/brand/PixelField'

/**
 * Something for a broken page to be, other than nothing.
 *
 * Anything thrown while rendering used to take the whole document with it and
 * leave an empty dark rectangle, which tells nobody anything and offers
 * nobody a way out. This catches it and says so, with the two things worth
 * trying.
 *
 * The cause goes to the console, not onto the page: a stack trace is for
 * somebody fixing it, and this screen is for somebody who just wanted to open
 * a page.
 */

/** The one cause common enough to name, and only when it is really that. */
const STALE = /dynamically imported module|Importing a module script failed|Failed to fetch dynamically|error loading dynamically/i

type State = { broke: Error | null; where: string | null }

export class Boundary extends Component<{
  children: ReactNode
  /**
   * Something that changes when the page does - the address.
   *
   * Without it this screen was a dead end: React unmounts the whole tree
   * it was given when one page in it throws, so pressing anything in the
   * shell afterwards changed the address and drew this same screen
   * again. Reloading was the only way back, which is a harsh price for
   * one page misbehaving. A new address is a new attempt, so the
   * boundary clears itself and lets the next page try to draw.
   */
  resetKey?: string
}, State> {
  state: State = { broke: null, where: null }

  static getDerivedStateFromError(broke: Error) {
    return { broke }
  }

  componentDidUpdate(before: { resetKey?: string }) {
    if (this.state.broke && before.resetKey !== this.props.resetKey) {
      this.setState({ broke: null, where: null })
    }
  }

  componentDidCatch(broke: Error, info: ErrorInfo) {
    // Left where somebody looking into it will find it, rather than sent
    // anywhere: this is a page that failed, not an event to collect.
    console.error('Kobblon could not draw this page.', broke, info.componentStack)
    this.setState({ where: info.componentStack ?? null })
  }

  render() {
    if (!this.state.broke) return this.props.children

    const stale = STALE.test(this.state.broke.message)

    /* Everything somebody would be asked for, in one block to copy. */
    const details = [
      `${this.state.broke.name}: ${this.state.broke.message}`,
      `at ${window.location.pathname}${window.location.search}`,
      (this.state.where ?? '').trim().split('\n').slice(0, 8).join('\n'),
    ].filter(Boolean).join('\n')

    /*
     * Plain anchors and plain buttons rather than the shared components:
     * whatever broke may well have been the router, or a component this
     * would otherwise be asking to render a second time.
     */
    return (
      <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-ink px-4 py-10 text-white">
        <PixelField className="opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/60 to-ink" />

        {/*
          * A card, like everything else here, instead of a column of
          * things stacked down the middle of the screen.
          *
          * Staw: "i want a new layout design for the page wont open
          * thingy, and less things shown". Gone: the long paragraph
          * about stale builds, and the "Still happening? Tell us about
          * it" line at the foot. What is left is what somebody in front
          * of a broken page actually uses - what happened, the one line
          * worth photographing, and the two ways out.
          */}
        <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border-2 border-ink-line bg-ink-card shadow-pop">
          <div className="flex items-center gap-4 border-b border-ink-line px-5 py-4">
            <Kobby mood="construction" size="sm" />
            <div className="min-w-0">
              <h1 className="font-display text-lg font-extrabold leading-tight">
                This page would not draw
              </h1>
              <p className="mt-0.5 text-sm text-muted">
                {stale ? 'Kobblon updated while this tab was open.' : 'Loading it again usually clears it.'}
              </p>
            </div>
          </div>

          <div className="space-y-3 px-5 py-4">
            {/*
              * The cause, in one line.
              *
              * Staw photographs this screen from a phone, and a
              * photograph of "something went wrong" is a report nobody
              * can act on. The stack stays folded away below.
              */}
            <p className="break-words rounded-xl border-2 border-ink-line bg-ink px-3 py-2 font-mono text-mini text-white/45">
              {this.state.broke.name}: {this.state.broke.message}
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => window.location.reload()}
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border-2 border-b-[5px] border-brand-deep bg-brand text-sm font-bold text-onbrand transition-colors hover:bg-brand-bright active:mt-[3px] active:border-b-2"
              >
                Load it again
              </button>
              <a
                href="/home"
                className="inline-flex h-11 items-center justify-center rounded-xl border-2 border-ink-line bg-ink px-5 text-sm font-bold transition-colors hover:bg-ink-hover"
              >
                Go home
              </a>
            </div>

            {/*
              * What actually broke, for somebody fixing it. Closed, and
              * the copy button is in here because nobody retypes a
              * stack off a phone screen.
              */}
            <details className="text-left">
              <summary className="cursor-pointer list-none text-center text-xs font-bold text-white/35 hover:text-white/70">
                What went wrong
              </summary>
              <pre className="mt-3 max-h-48 w-full max-w-full overflow-auto whitespace-pre-wrap break-all rounded-xl border-2 border-ink-line bg-ink p-3 text-mini leading-relaxed text-white/60">
                {details}
              </pre>
              <button
                onClick={() => { navigator.clipboard?.writeText(details) }}
                className="mt-2 inline-flex h-9 w-full items-center justify-center rounded-lg border-2 border-ink-line bg-ink text-xs font-bold transition-colors hover:bg-ink-hover"
              >
                Copy the details
              </button>
            </details>
          </div>
        </div>
      </div>
    )
  }
}
