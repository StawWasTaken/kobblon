/**
 * The Launcher handover card, on its own.
 *
 * Mounted bare because it is a card a desktop application could want
 * too, and because the only way to look at it on the site is to press
 * Play on a World, which needs a session this harness does not have.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { Handover } from '@/pages/WorldPage'
import '@/index.css'

function Page() {
  return (
    <MemoryRouter>
      <div className="min-h-dvh bg-ink">
        <Handover state="missing" onClose={() => {}} />
      </div>
    </MemoryRouter>
  )
}

createRoot(document.getElementById('root')!).render(<Page />)
