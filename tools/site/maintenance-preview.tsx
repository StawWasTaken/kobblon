/*
 * The three states of the shut page, side by side.
 *
 * One layout, three stories: staff threw the switch, the server is
 * not answering, and this machine has no network. The point of the
 * pair of pictures is that the third one no longer blames Kobblon
 * for somebody's wifi.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import Maintenance from '@/pages/Maintenance'
import '@/index.css'

const ONE = [
  { label: 'Staff shut it', props: { note: 'Back in ten minutes!' } },
  { label: 'Server not answering', props: { outage: true } },
  { label: 'No internet (new)', props: { offline: true } },
]

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="bg-ink">
      {ONE.map((one) => (
        <div key={one.label}>
          <p className="bg-brand px-4 py-1 font-display text-sm font-extrabold text-white">
            {one.label}
          </p>
          <Maintenance {...one.props} />
        </div>
      ))}
    </div>
  </MemoryRouter>,
)
