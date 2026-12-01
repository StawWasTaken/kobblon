/*
 * A private nickname, as it lands on the things that draw a name.
 *
 * Two cards and two chat titles: one person named, one not, so the
 * difference is the thing being looked at. No database here - the map is
 * seeded directly, which is what `rememberNicknames` is for.
 */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '@/hooks/useTheme'
import { PersonCard } from '@/components/social/PersonCard'
import { rememberNicknames } from '@/hooks/useNicknames'
import { conversationName } from '@/lib/api'
import { nameOf } from '@/lib/avatars'
import { Button, buttonLook } from '@/components/ui/Button'
import { Glyph } from '@/components/brand/Glyph'
import { faBell, faEllipsis } from '@fortawesome/free-solid-svg-icons'
import '@/index.css'

const person = (id: string, name: string, username: string) => ({
  id, username, display_name: name, avatar_url: null, is_online: true,
}) as never

const staw = person('p-1', 'Staw', 'stawrer')
const marri = person('p-2', 'marri', 'marri')
const gone = { ...(person('p-3', 'AccountDeleted12', 'accountdeleted12') as object), closed_at: '2026-01-01' } as never

rememberNicknames({ 'p-1': 'the boss 👑', 'p-3': 'old friend' })

const chat = (members: unknown[]) => ({
  id: 'c', members, title: null, party_id: null,
}) as never

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <MemoryRouter>
      <div className="min-h-screen bg-ink p-10 text-white">
        <p className="mb-3 text-mini font-extrabold uppercase tracking-[0.18em] text-white/35">
          Cards: one named, one not
        </p>
        <ul className="grid max-w-3xl gap-3 sm:grid-cols-2">
          <PersonCard person={staw} />
          <PersonCard person={marri} />
        </ul>

        <p className="mb-3 mt-10 text-mini font-extrabold uppercase tracking-[0.18em] text-white/35">
          Follow, and the more button beside it
        </p>
        <div className="flex items-center gap-2">
          <Button variant="subtle" icon={faBell}>Follow</Button>
          <span className={`${buttonLook('subtle')} w-10 px-0`}>
            <Glyph icon={faEllipsis} />
          </span>
        </div>

        <p className="mb-3 mt-10 text-mini font-extrabold uppercase tracking-[0.18em] text-white/35">
          Everywhere else that calls nameOf
        </p>
        <ul className="space-y-1 text-sm">
          <li>Chat title: <b>{conversationName(chat([staw]))}</b></li>
          <li>Chat title, two of them: <b>{conversationName(chat([staw, marri]))}</b></li>
          <li>A party row: <b>{nameOf(staw)}</b></li>
          <li>Somebody you never named: <b>{nameOf(marri)}</b></li>
          <li>A closed account you had named: <b>{nameOf(gone)}</b></li>
        </ul>
      </div>
    </MemoryRouter>
  </ThemeProvider>,
)
