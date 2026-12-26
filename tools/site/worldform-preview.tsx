/*
 * The "What it is" fields of the World editor.
 *
 * What this is for: the genre used to be sixteen chips laid out flat and
 * the audience four cards each carrying a sentence. Both are dropdowns
 * now, and the thing worth looking at is how much of the form that gives
 * back.
 *
 * It mounts the same Select the page mounts, with the same options. It
 * is not the page: CreateWorld needs a session and a World to edit, and
 * what changed is these two fields.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Select } from '@/components/ui/Select'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import '@/index.css'

/* The genres as worldGenres returns them. */
const GENRES = ['Adventure','Obby','Roleplay','Simulator','Tycoon','Fighting','Shooter',
  'Racing','Puzzle','Horror','Survival','Sports','Building','Hangout','Showcase','Something else']

const maturities = [
  { value: 'everyone', label: 'Everyone', note: 'Nothing anybody needs warning about' },
  { value: 'mild', label: 'Mild', note: 'A little cartoon violence, mild fright' },
  { value: 'moderate', label: 'Moderate', note: 'Repeated violence, or frightening scenes' },
  { value: 'strong', label: 'Strong', note: 'Strong violence or themes for older players' },
]

function Form() {
  const [name, setName] = useState('First Ground')
  const [about, setAbout] = useState('The first thing the Kobblon Engine ever ran. A floor, some stairs, a gateway and somewhere to jump off.')
  const [genre, setGenre] = useState('')
  const [maturity, setMaturity] = useState('everyone')
  return (
    <div className="space-y-4 kob-cut-lg border-2 border-ink-line bg-ink-card p-5">
      <Input label="Name" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
      <Textarea
        label="Description"
        labelNote="What somebody reads before deciding"
        rows={5}
        maxLength={600}
        value={about}
        onChange={(e) => setAbout(e.target.value)}
      />
      <div><p className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-muted">Genre</p>
      <Select
        label="Genre"
        value={genre}
        onChange={setGenre}
        options={[{ value: '', label: 'Pick one' },
          ...GENRES.map((g) => ({ value: g.toLowerCase(), label: g }))]}
      /></div>
      <div><p className="mb-1.5 block font-display text-xs font-bold uppercase tracking-wide text-muted">Who it is for</p>
      <Select label="Who it is for" value={maturity} onChange={setMaturity} options={maturities} /></div>
      <div className="flex justify-end"><Button variant="yes">Save</Button></div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <div className="min-h-dvh bg-ink p-8"><div className="mx-auto max-w-2xl"><Form /></div></div>,
)
