/**
 * The accessory placement panel, on its own.
 *
 * Bare, because the real card wants an item, a session and a rig. What
 * is being looked at is whether the thing is usable: every number in
 * the eye at once, typeable, nudgeable, and each group undoable.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FitEditor, PLAIN_FIT, fitIsPlain } from '@/components/avatar/FitEditor'
import '@/index.css'

function Demo() {
  const [fit, setFit] = useState(PLAIN_FIT)
  return (
    <div className="mx-auto max-w-lg space-y-3 p-6">
      <FitEditor
        value={fit}
        onChange={setFit}
        onReset={fitIsPlain(fit) ? undefined : () => setFit(PLAIN_FIT)}
      />
      <pre className="kob-cut border-2 border-ink-line bg-ink p-2 font-mono text-mini text-muted">
        {JSON.stringify(fit)}
      </pre>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Demo />)
