/*
 * The search bar's list, drawn against answers that are already in hand.
 *
 * This container cannot reach the database, so the bar's own requests
 * come back empty - which is the one state it was never worth looking
 * at. The list below is the same markup with Worlds and people in it.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '@/hooks/useTheme'
import { SearchBar, searchScopes } from '@/components/layout/SearchBar'
import { Icon } from '@/components/brand/Icon'
import { Glyph } from '@/components/brand/Glyph'
import { Avatar } from '@/components/ui/Avatar'
import { faArrowRight, faShirt, faThumbsUp } from '@fortawesome/free-solid-svg-icons'
import { formatCount } from '@/lib/format'
import '@/index.css'

const worlds = [
  { name: 'Obby of a thousand doors', score: 94, playing: 2300 },
  { name: 'Obby Tower', score: 78, playing: 412 },
  { name: 'Lobby Simulator', score: 61, playing: 0 },
]
const people = [{ name: 'Obbyking', at: 'obbyking' }, { name: 'obbo', at: 'obbo' }]
const term = 'obby'

function Marked({ text }: { text: string }) {
  const at = text.toLowerCase().indexOf(term)
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-extrabold text-brand-bright">{text.slice(at, at + term.length)}</mark>
      {text.slice(at + term.length)}
    </>
  )
}

const label = (text: string) => (
  <li className="px-3 pb-1 pt-2 font-display text-mark font-extrabold uppercase tracking-[0.16em] text-white/30">
    {text}
  </li>
)

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <MemoryRouter>
      <div className="min-h-screen bg-ink p-10 text-white">
        <div className="mb-8 max-w-md rounded-xl bg-brand p-3">
          <SearchBar />
        </div>

        <p className="mb-2 text-mini font-extrabold uppercase tracking-[0.18em] text-white/35">
          With answers in it
        </p>
        <ul className="kob-face max-w-md rounded-2xl border-2 border-b-4 border-ink-line bg-ink-card p-1.5 shadow-pop">
          {label('Worlds')}
          {worlds.map((one) => (
            <li key={one.name}>
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-ink-hover">
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-b-[3px] border-ink-line bg-ink-raised">
                  <Icon name="world" className="w-5 text-white/35" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold leading-tight"><Marked text={one.name} /></span>
                  <span className="mt-0.5 inline-flex items-center gap-3 text-mini font-bold text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Glyph icon={faThumbsUp} className="text-tiny" />{one.score}%
                    </span>
                    <span className={one.playing > 0 ? 'inline-flex items-center gap-1 text-space-bright' : 'inline-flex items-center gap-1'}>
                      <Icon name="playing" className="h-3 w-3" />{formatCount(one.playing)}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          ))}

          {label('People')}
          {people.map((one) => (
            <li key={one.at}>
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-ink-hover">
                <Avatar personId={one.at} name={one.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold"><Marked text={one.name} /></span>
                  <span className="block truncate text-xs text-muted">@{one.at}</span>
                </span>
              </button>
            </li>
          ))}

          {label('Search all of')}
          {searchScopes.map((scope) => (
            <li key={scope.tab}>
              <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-ink-hover">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-ink-line bg-ink-raised">
                  {scope.art
                    ? <Icon name={scope.art} className="w-4 text-white/45" />
                    : <Glyph icon={faShirt} className="text-white/45" />}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-bold">{term}</span>
                  <span className="text-muted"> in {scope.label}</span>
                </span>
                <Glyph icon={faArrowRight} className="shrink-0 text-xs text-white/25" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </MemoryRouter>
  </ThemeProvider>,
)
