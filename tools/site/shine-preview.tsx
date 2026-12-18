/* The shine button, which nothing on the site uses yet. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { faDownload } from '@fortawesome/free-solid-svg-icons'
import '@/index.css'

const { Button } = await import('@/components/ui/Button')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="grid min-h-[100dvh] place-items-center gap-8 bg-ink-deep p-10">
      <div className="flex flex-col items-center gap-6">
        <Button variant="shine" size="lg" icon={faDownload}>Get Kobblon free</Button>
        <Button variant="shine">Get Kobblon free</Button>
        <Button variant="shine" size="sm">Small one</Button>
        <div className="mt-4 flex items-start gap-4">
          <Button variant="primary" size="lg">Normal blue</Button>
          <Button variant="yes" size="lg">Normal green</Button>
          <Button variant="shine" size="lg">The shine one</Button>
        </div>
        <p className="text-note text-muted">Nothing uses this yet. It is kept here.</p>
      </div>
    </div>
  </MemoryRouter>,
)
