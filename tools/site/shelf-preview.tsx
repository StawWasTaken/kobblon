/* The Catalog shelf's cards, on fabricated items, because this container
   cannot reach the database and the cards are what is being looked at. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '@/hooks/useTheme'
import { CatalogShelf } from '@/components/landing/CatalogShelf'
import { Panel } from '@/components/about/Panel'
import '@/index.css'

const names = ['alien tshirtt', 'Kobtronian Alien Head', 'Aura Jeans', 'Kobblon Kompany Tee', 'y2k jeans', 'Classic jeans', 'Sunny shades', 'Builder cap']
const items = names.map((name, i) => ({
  id: `i${i}`, name, creator_username: ['rustyfrox', 'Kobblon', 'okayCooki3'][i % 3],
  price: [5, 70, 10, 5, 5, 0, 25, 12][i], kind: 'shirt', imageUrl: '/brand/banner3.png',
})) as never

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <MemoryRouter>
      <div className="min-h-screen bg-ink p-10">
        <div className="mx-auto max-w-4xl" style={{ height: 520, display: 'flex' }}>
          <Panel name="Wear it!" tone="violet" lean={2} fill className="flex-1">
            <div className="relative min-h-[24rem] flex-1">
              <CatalogShelf items={items} loading={false} />
            </div>
          </Panel>
        </div>
      </div>
    </MemoryRouter>
  </ThemeProvider>,
)
