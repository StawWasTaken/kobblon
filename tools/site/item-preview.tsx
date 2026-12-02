/*
 * The item page's panel, with nothing around it and nothing behind it.
 *
 * It mounts the real skin - the kind tag, the price hero, the fact tiles,
 * the maker line - so what the screenshot shows is what the page draws, not
 * a hand-copy of it that drifts. A MemoryRouter because the maker line is a
 * link, which is the one thing here that asks for one.
 *
 * Drawn in the state Staw photographed: your own item, not in the Catalog.
 * So no FREE starburst, the price reads "Not for sale", and the panel wears
 * the reskin.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faCircleCheck, faTrash, faEllipsis, faUser, faImage, faCube, faStar,
  faPen, faLink, faFlag,
} from '@fortawesome/free-solid-svg-icons'
import { Menu } from '@/components/ui/Menu'
import { Card } from '@/components/ui/Card'
import { BuyButton } from '@/components/money/BuyButton'
import { NameMarks } from '@/components/brand/Verified'
import {
  KindTag, MakerLine, PriceHero, FactGrid, FactTile, viewerFrame,
} from '@/components/catalog/ItemSkin'
import '@/index.css'

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="min-h-screen bg-ink p-8">
      <div className="mx-auto grid w-full max-w-5xl items-start gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {/* The viewer. No FREE badge: this one is not on sale. */}
        <div className={viewerFrame}>
          <div className="grid aspect-square place-items-center overflow-hidden rounded-2xl bg-ink-raised text-sm text-muted">
            the viewer
          </div>
          <div className="absolute bottom-2 right-2 flex items-center gap-0.5 rounded-full border-2 border-white/15 bg-ink/80 p-0.5 backdrop-blur-sm">
            {[
              { label: '2D', icon: faImage, on: true },
              { label: '3D', icon: faCube, on: false },
              { label: 'On me', icon: faUser, on: false },
            ].map((way) => (
              <button
                key={way.label}
                type="button"
                className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                  way.on ? 'bg-brand text-white' : 'text-white/65 hover:text-white'}`}
              >
                <FontAwesomeIcon icon={way.icon} />
                <span>{way.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 text-white">
          <Card className="kob-face space-y-3.5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5">
                <KindTag>Shirt</KindTag>
                <h1 className="font-display text-2xl font-extrabold leading-tight">Staw top</h1>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-b-4 border-space/40 bg-space/15 px-2.5 text-mini font-bold text-space-bright">
                  <FontAwesomeIcon icon={faCircleCheck} />Yours
                </span>
                <button
                  type="button"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border-2 border-b-4 border-ink-line bg-ink-raised px-2.5 text-xs font-bold text-white/60 hover:text-white"
                >
                  <FontAwesomeIcon icon={faStar} />
                </button>
                <Menu
                  label="More"
                  align="right"
                  trigger={
                    <span className="grid h-8 w-8 place-items-center rounded-lg border-2 border-b-4 border-ink-line bg-ink-raised text-white/60 transition-colors hover:bg-ink-hover hover:text-white">
                      <FontAwesomeIcon icon={faEllipsis} />
                    </span>
                  }
                  items={[
                    { label: 'Edit it', icon: faPen, onSelect: () => {} },
                    { label: 'Copy link', icon: faLink, onSelect: () => {} },
                    { label: 'See who made it', icon: faUser, onSelect: () => {} },
                    { label: 'Report it', icon: faFlag, danger: true, onSelect: () => {} },
                    { label: 'Take it down', icon: faTrash, danger: true, onSelect: () => {} },
                  ]}
                />
              </div>
            </div>

            <MakerLine to="/u/stawrer" name="@stawrer">
              <NameMarks person={{ is_verified: true, is_admin: true }} className="text-mini" />
            </MakerLine>

            <p className="kob-cut border-2 border-b-4 border-ink-line bg-ink-raised p-3 text-xs leading-relaxed text-white/65">
              This is not in the Catalog. You can see it because you made it.
            </p>

            <PriceHero notForSale>
              <BuyButton className="w-full" owned ownedLabel="Wear it" price={0} onClick={() => {}} />
            </PriceHero>

            <FactGrid>
              <FactTile label="ID" value="SHRT-1466" />
              <FactTile label="Type" value="Shirt" />
              <FactTile label="Worn" value="Over the torso and arms" wide />
              <FactTile label="Made" value="1 Dec 2026" />
              <FactTile label="Taken" value="Nobody yet" />
            </FactGrid>
          </Card>

          <Card className="kob-face space-y-2 p-4">
            <p className="font-display text-tiny uppercase tracking-wider text-muted">About it</p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/75">so tuff</p>
          </Card>
        </div>
      </div>
    </div>
  </MemoryRouter>,
)
