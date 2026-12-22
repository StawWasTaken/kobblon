/* Every Workspace drawing at the size the site actually uses one. */
import { createRoot } from 'react-dom/client'
import { WORKSPACE_ICONS } from '@/components/brand/Icon'
import { Glyph } from '@/components/brand/Glyph'
import { faCube, faImage, faMusic } from '@fortawesome/free-solid-svg-icons'
import { Icon } from '@/components/brand/Icon'
import '@/index.css'

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink p-6 text-white">
    <h2 className="mb-3 text-mini font-bold uppercase tracking-wide text-muted">
      The set, {WORKSPACE_ICONS.length} of them
    </h2>
    <div className="mb-8 grid grid-cols-10 gap-3">
      {WORKSPACE_ICONS.map((n) => (
        <div key={n} className="flex flex-col items-center gap-1.5 kob-cut border-2 border-ink-line bg-ink-card p-2">
          <Icon name={`workspace/${n}`} className="h-8 w-8" />
          <span className="text-center text-[9px] leading-tight text-muted">{n}</span>
        </div>
      ))}
    </div>
    <h2 className="mb-3 text-mini font-bold uppercase tracking-wide text-muted">
      Through Glyph, the way a page asks for one
    </h2>
    <div className="flex items-center gap-6 text-sm font-bold">
      <span className="flex items-center gap-2"><Glyph icon={faCube} className="text-xl" /> Mesh</span>
      <span className="flex items-center gap-2"><Glyph icon={faImage} className="text-xl" /> Decal</span>
      <span className="flex items-center gap-2"><Glyph icon={faMusic} className="text-xl" /> Audio</span>
    </div>
  </div>,
)
