/* The homepage welcome card, mounted bare. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { setSupabaseClient } from '@/lib/supabase'
import '@/index.css'

setSupabaseClient({
  rpc: async () => ({ data: [], error: null }),
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  auth: {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
} as never)

const { ThoughtOver } = await import('@/components/profile/Thought')
const { PersonFigure } = await import('@/components/avatar/PersonFigure')
const { Slab } = await import('@/components/ui/Slab')

const me = { id: 'p1', username: 'stawer', display_name: 'staw', avatar_url: null } as never

createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <div className="min-h-[100dvh] bg-ink-deep p-4">
      <div className="w-full max-w-[23rem]">
        <Slab flush>
          <div className="flex flex-col-reverse justify-end gap-4 p-3.5 lg:p-5 lg:text-center">
            <ThoughtOver thought="i love her so so so so so muchh" face="heart" tall className="w-full shrink-0">
              <PersonFigure person={me} backdrop className="h-[17rem] w-full lg:h-[21rem]" />
            </ThoughtOver>
            <div className="text-left">
              <h1 className="font-display text-2xl font-extrabold leading-tight">Good morning, staw!</h1>
              <p className="mt-0.5 text-sm text-muted">The servers are warm already.</p>
            </div>
          </div>
        </Slab>
      </div>
    </div>
  </MemoryRouter>,
)
