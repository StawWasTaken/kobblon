/* The Brixback card, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '@/index.css'

const { BrixbackCard } = await import('@/components/home/BrixbackCard')

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="min-h-screen bg-ink p-8">
      <div className="w-[23rem]"><BrixbackCard /></div>
    </div>
  </MemoryRouter>,
)
