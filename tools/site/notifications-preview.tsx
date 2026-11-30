/*
 * The notifications card on its own, with rows made up on the spot.
 *
 * The panel reads Supabase and measures the bell it came out of, so the
 * card was only ever lookable-at by signing in and having something to be
 * notified about. This mounts the card instead: two widths, so the header
 * that used to collide with its own tabs on a phone is visible here.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { NotificationsCard, type NotifFilter } from '@/components/social/NotificationsPanel'
import type { Notification } from '@/types/db'
import '@/index.css'

const hours = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString()

const who = (name: string) => ({ id: name, display_name: name, username: name })

const rows = [
  { kind: 'report_handled', created_at: hours(0.1), is_read: false,
    body: 'Thanks for the report. We looked at it and acted on it.' },
  { kind: 'friend_request', actor: who('HaczkyEndre'), created_at: hours(0.2), is_read: false },
  { kind: 'friend_request', actor: who('okayCooki3'), created_at: hours(1), is_read: false },
  { kind: 'space_like', actor: who('Malicia'), created_at: hours(2), is_read: false,
    space_id: 'sp1', space: { name: 'First Ground', slug: 'first-ground' } },
  { kind: 'space_like', actor: who('JohnDoe'), created_at: hours(2.4), is_read: false,
    space_id: 'sp1', space: { name: 'First Ground', slug: 'first-ground' } },
  { kind: 'space_like', actor: who('berryhop'), created_at: hours(2.6), is_read: false,
    space_id: 'sp1', space: { name: 'First Ground', slug: 'first-ground' } },
  { kind: 'space_like', actor: who('noodle'), created_at: hours(2.8), is_read: true,
    space_id: 'sp1', space: { name: 'First Ground', slug: 'first-ground' } },
  { kind: 'space_visit', actor: who('Guest50929'), created_at: hours(3), is_read: false,
    space_id: 'sp2', space: { name: 'First Ground', slug: 'first-ground' } },
  { kind: 'world_invite', actor: who('Rusty'), created_at: hours(4), is_read: false,
    body: 'First Ground', world: { name: 'First Ground', content_id: 'y' } },
  { kind: 'message', actor: who('stawrer'), created_at: hours(20), is_read: true },
  { kind: 'world_updated', actor: who('Kobblon'), created_at: hours(26), is_read: true,
    world: { name: 'Gun Game', content_id: 'x' }, body: 'new map' },
  { kind: 'content_removed', actor: null, created_at: hours(70), is_read: true,
    body: 'A picture you uploaded was taken down for breaking the rules' },
  { kind: 'forum_reply', actor: who('okayCooki3'), created_at: hours(96), is_read: true,
    body: 'replied to "What should the Launcher look like"' },
].map((row, i) => ({ id: String(i), actor_id: row.actor?.id ?? null, ...row })) as unknown as Notification[]

function Page() {
  const [tab, setTab] = useState<NotifFilter>('all')
  return (
    <div className="min-h-screen bg-ink p-8">
      <div className="flex flex-wrap items-start gap-10">
        <NotificationsCard
          rows={rows}
          tab={tab}
          onTab={setTab}
          onClose={() => {}}
          onMarkAll={() => {}}
          onAnswer={() => {}}
          onJoin={() => {}}
          onDismiss={() => {}}
          settled={{ '1': 'accepted' }}
        />
        <div className="w-[22rem]">
          <p className="mb-3 text-xs text-muted">Nothing in it</p>
          <NotificationsCard rows={[]} tab="all" onTab={() => {}} onClose={() => {}} />
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <MemoryRouter><Page /></MemoryRouter>,
)
