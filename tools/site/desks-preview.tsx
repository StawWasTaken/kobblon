/**
 * Desks, as the Creator Hub now arranges them: a rail down the side.
 *
 * Mounted bare, because the real page wants a World, a session and a
 * database. What is being looked at here is the shape: five sections
 * in the eye at once, the one you are at beside its contents, and what
 * is left to do pinned under the rail instead of buried at the bottom
 * of the longest section.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import {
  faPenToSquare, faImage, faDesktop, faTrophy, faPaperPlane,
  faCircleDot, faCircleCheck,
} from '@fortawesome/free-solid-svg-icons'
import { Glyph } from '@/components/brand/Glyph'
import { Desks } from '@/components/ui/Desks'
import { Sheet } from '@/components/create/HubShapes'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import '@/index.css'

const needs = [
  { done: true, what: 'A name', desk: 'what' },
  { done: true, what: 'A description people can read before deciding', desk: 'what' },
  { done: true, what: 'A genre, so Discover knows where to put it', desk: 'what' },
  { done: true, what: 'An emblem, for lists and tiles', desk: 'art' },
  { done: false, what: 'At least one picture of it, the first being its thumbnail', desk: 'art' },
  { done: true, what: 'At least one thing it runs on', desk: 'runs' },
]

function Hub() {
  const [desk, setDesk] = useState('what')
  const left = needs.filter((one) => !one.done).length
  const wants = (key: string) => needs.some((one) => !one.done && one.desk === key)

  return (
    <div className="mx-auto max-w-5xl p-6">
      <Desks
        rail
        label="What to set up"
        value={desk}
        onChange={setDesk}
        aside={(
          <div className="kob-cut border-2 border-ink-line bg-ink-raised p-3">
            {left > 0 ? (
              <>
                <p className="text-xs font-bold uppercase tracking-wide text-muted">
                  {left} left before it goes out
                </p>
                <ul className="mt-2 space-y-1">
                  {needs.filter((one) => !one.done).map((one) => (
                    <li key={one.what}>
                      <button
                        type="button"
                        onClick={() => setDesk(one.desk)}
                        className="flex w-full items-start gap-2 rounded-lg px-1 py-1 text-left text-xs text-white/70 transition-colors hover:bg-ink-hover hover:text-white"
                      >
                        <Glyph icon={faCircleDot} className="mt-0.5 h-3 w-3 shrink-0 text-warn" />
                        <span className="min-w-0">{one.what}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="flex items-center gap-2 text-xs font-bold text-space-bright">
                <Glyph icon={faCircleCheck} className="h-3.5 w-3.5" />
                Everything is set. Send it out!
              </p>
            )}
          </div>
        )}
        desks={[
          {
            key: 'what',
            label: 'What it is',
            note: 'Name, description, genre',
            icon: faPenToSquare,
            warn: wants('what'),
            body: (
              <Sheet plain bodyClassName="space-y-4">
                <Input label="Name" value="Tower of Doom" onChange={() => {}} />
                <Input label="Description" value="Climb the tower. Do not look down." onChange={() => {}} />
              </Sheet>
            ),
          },
          {
            key: 'art',
            label: 'How it looks',
            note: 'Emblem and pictures',
            icon: faImage,
            warn: wants('art'),
            body: (
              <Sheet plain bodyClassName="space-y-4">
                <p className="text-sm text-white/70">The emblem and the pictures live here.</p>
                <Button variant="subtle">Choose a picture</Button>
              </Sheet>
            ),
          },
          {
            key: 'runs',
            label: 'What it runs on',
            note: 'Computer, phone, tablet',
            icon: faDesktop,
            warn: wants('runs'),
            body: <Sheet plain><p className="text-sm text-white/70">Devices.</p></Sheet>,
          },
          {
            key: 'badges',
            label: 'Badges and passes',
            note: '2 made',
            icon: faTrophy,
            tag: '2',
            body: <Sheet plain><p className="text-sm text-white/70">Badges and gamepasses.</p></Sheet>,
          },
          {
            key: 'out',
            label: 'Putting it out',
            note: 'Live now',
            icon: faPaperPlane,
            body: <Sheet plain><p className="text-sm text-white/70">Publishing.</p></Sheet>,
          },
        ]}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><Hub /></MemoryRouter>,
)
