/* Desks on its own: the chooser Staw pointed at in five screenshots. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Desks } from '@/components/ui/Desks'
import { faPenToSquare, faImage, faDisplay, faTrophy, faPaperPlane, faLayerGroup } from '@fortawesome/free-solid-svg-icons'
import '@/index.css'

function Demo() {
  const [a, setA] = useState('what')
  const [b, setB] = useState('all')
  return (
    <div className="min-h-dvh space-y-10 bg-ink p-8">
      <Desks
        label="Settings"
        value={a}
        onChange={setA}
        desks={[
          { key: 'what', label: 'What it is', icon: faPenToSquare, body: <p className="text-sm text-white/70">The name and the description live here.</p> },
          // One desk, as the Create page has it: the look and the pictures
          // are the same job and were two tabs for no reason.
          { key: 'look', label: 'How it looks', icon: faImage, body: <p className="text-sm text-white/70">Colours, sky and the pictures its page shows.</p> },
          { key: 'runs', label: 'What it runs on', icon: faDisplay, body: <p className="text-sm text-white/70">Computer, phone, tablet.</p> },
          { key: 'badges', label: 'Badges and passes', icon: faTrophy, body: <p className="text-sm text-white/70">Badges.</p> },
          { key: 'out', label: 'Putting it out', icon: faPaperPlane, body: <p className="text-sm text-white/70">Publish it.</p> },
        ]}
      />

      <Desks
        label="Kinds"
        value={b}
        onChange={setB}
        desks={[
          { key: 'all', label: 'Everything', icon: faLayerGroup, tag: 24, body: (
            <div className="grid grid-cols-4 gap-3">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="aspect-square kob-cut border-2 border-ink-line bg-ink-raised" />
              ))}
            </div>
          ) },
          { key: 'decal', label: 'Decal', icon: faImage, tag: 9, body: <p className="text-sm text-white/70">Decals.</p> },
          { key: 'mesh', label: 'Mesh', icon: faLayerGroup, tag: 3, body: <p className="text-sm text-white/70">Meshes.</p> },
        ]}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Demo />)
