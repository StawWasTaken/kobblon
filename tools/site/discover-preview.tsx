/* The Discover page's filter row, mounted bare. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import '@/index.css'

const { Folder } = await import('@/components/ui/Tabs')
const { Select } = await import('@/components/ui/Select')

function Page() {
  const [kind, setKind] = useState('all')
  const [device, setDevice] = useState('any')
  return (
    <div className="min-h-[100dvh] bg-ink-deep p-8">
      <Folder
        label="What to see"
        value="trending"
        onChange={() => {}}
        options={[{ value: 'trending', label: 'Trending' }, { value: 'new', label: 'New' }]}
        bodyClassName="p-0"
        aside={
          <div className="flex flex-wrap items-center gap-2 pb-2.5">
            <Select
              label="What kind of World" value={kind} onChange={setKind} className="w-40" align="right" tone="invert"
              options={[{ value: 'all', label: 'Every kind' }, { value: 'race', label: 'Racing' }]}
            />
            <Select
              label="What you are playing on" value={device} onChange={setDevice} className="w-40" align="right" tone="invert"
              options={[{ value: 'any', label: 'Any device' }, { value: 'pc', label: 'Computer' }]}
            />
            <Select
              label="Where" value="anywhere" onChange={() => {}} className="w-44" align="right" tone="invert"
              options={[
                { value: 'anywhere', label: 'Anywhere' },
                { value: 'we', label: 'Western Europe', note: '1 World, 1 open' },
                { value: 'na', label: 'North America East', note: '12 Worlds, 30 open' },
              ]}
            />
          </div>
        }
      >
        <div className="p-6 text-note text-muted">The shelves go here.</div>
      </Folder>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><Page /></MemoryRouter>,
)
