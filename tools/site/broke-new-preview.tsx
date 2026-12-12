/* The error screen and the Library rail, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '@/index.css'

const { Boundary } = await import('@/components/layout/Boundary')

function Boom(): never { throw new TypeError('can\'t access property "note", Y is undefined') }

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><Boundary><Boom /></Boundary></MemoryRouter>,
)
