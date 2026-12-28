/*
 * The fit editor on its own, for a hat and for a shirt.
 *
 * The "Wearing it over hair" control only belongs on a hat, so the
 * pair is the check: it is there on the left and not on the right.
 */
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { FitEditor, PLAIN_FIT, asFit } from '@/components/avatar/FitEditor'
import '@/index.css'

function One({ slot }: { slot: string }) {
  const [fit, setFit] = useState(asFit(PLAIN_FIT))
  return (
    <div className="w-[340px]">
      <h2 className="mb-2 font-display text-base font-extrabold text-white">
        slot: {slot}
      </h2>
      <FitEditor value={fit} onChange={setFit} slot={slot} />
      <p className="mt-2 font-mono text-mini text-muted">{JSON.stringify(fit)}</p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink p-6">
    <div className="flex gap-6"><One slot="hat" /><One slot="shirt" /></div>
  </div>,
)
