/* The thought editor, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ThoughtDialog } from '@/components/profile/Thought'
import '@/index.css'

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="min-h-screen bg-ink-base">
      <ThoughtDialog
        open
        onClose={() => {}}
        thought="building something daft"
        face="happy-grin"
        onSave={async () => {}}
      />
    </div>
  </MemoryRouter>,
)
