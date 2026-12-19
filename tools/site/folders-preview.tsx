/* The media folder bar, mounted bare. */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

setSupabaseClient({ rpc: async () => ({ data: [], error: null }) } as never)

const { Folders } = await import('@/components/media/Folders')
const { ToastProvider } = await import('@/components/ui/Toast')

const folders = [
  { id: 'a', name: 'Brixbacks', auto: true, created_at: '', items: 2 },
  { id: 'b', name: 'Best jumps', auto: false, created_at: '', items: 7 },
  { id: 'c', name: 'Builds', auto: false, created_at: '', items: 0 },
]

function Demo() {
  const [at, setAt] = useState<string | null>(null)
  return (
    <div className="min-h-[100dvh] bg-ink p-6">
      <Folders
        folders={folders}
        at={at}
        coverOf={() => null}
        onPick={setAt}
        onChanged={() => {}}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><ToastProvider><Demo /></ToastProvider></MemoryRouter>,
)
