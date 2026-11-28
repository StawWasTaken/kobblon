import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Glyph } from '@/components/brand/Glyph'
import { faBolt, faEnvelopeOpenText } from '@fortawesome/free-solid-svg-icons'
import { SignupForm } from '@/components/auth/SignupForm'
import { Button } from '@/components/ui/Button'

/**
 * Making an account without leaving the front page.
 *
 * It is `SignupForm`, the same component `/signup` uses, in a card of its
 * own - not a second form that would drift apart from it the first time a
 * field moved.
 *
 * Once it has been sent the card says so rather than offering itself
 * again: somebody who has just signed up and is looking at an empty
 * sign-up form assumes it did not work.
 */
export function JoinPanel() {
  const [sent, setSent] = useState<string | null>(null)

  return (
    /*
     * No frame of its own any more: the front page puts this inside a
     * panel, and a bordered card inside a bordered panel is a box in a
     * box. The glow stays, because that is the light on the card rather
     * than its edge.
     */
    <div className="relative overflow-hidden">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-brand/30 blur-3xl"
      />

      <div className="relative">
        {sent ? (
          <div className="py-6 text-center">
            <Glyph icon={faEnvelopeOpenText} className="text-3xl text-space-bright" />
            <h3 className="mt-3 font-display text-xl font-extrabold">Check your email</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/55">
              We sent a link to <span className="font-bold text-white">{sent}</span>. Open it and
              your account is ready.
            </p>
            <Button to="/login" variant="subtle" size="sm" className="mt-5">
              Go to log in
            </Button>
          </div>
        ) : (
          <>
            {/*
             * No heading and no chip above the form.
             *
             * The panel around this is already called "Start here!" on
             * its own pill, so the card repeated that in the pixel face
             * directly under it, with a second chip above it saying how
             * long it takes. Three labels and no field, before anybody
             * has typed anything.
             *
             * What is left is the one line that is actually useful - what
             * it will ask for - with the minute in it.
             */}
            <p className="mb-5 flex items-center gap-2 text-sm text-white/60">
              <Glyph icon={faBolt} className="text-mini text-space-bright" />
              A name, a birthday, a password. One minute.
            </p>

            <SignupForm onSent={setSent} />

            <p className="mt-4 text-center text-xs text-white/45">
              Already have an account?{' '}
              <Link to="/login" className="font-bold text-link hover:underline">Log in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
