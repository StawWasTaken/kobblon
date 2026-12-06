/* The Community rail with a cover and without one, side by side. */
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { CommunityHeader } from '@/components/community/CommunityHeader'
import { Slab } from '@/components/ui/Slab'
import { Folder } from '@/components/ui/Tabs'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/hooks/useAuth'
import type { Community } from '@/types/db'
import '@/index.css'

const base = {
  id: 'c1', owner_id: 'u1', slug: 'kobville', name: "Cooki3's Kobville",
  description: 'NOTICE FOR SHOUTS, TURN OFF NOTIFICATIONS THANK YOU\n\nDo u like Kobville? Do u LOVE Kobville? Then this place is for u!\n\nTalk about it, ask about it, give care tips, share stuff about buges you own, and have funnn',
  icon_url: null, banner_url: null,
  join_policy: 'open', is_verified: true, member_count: 1240, funds: 8300,
  is_removed: false, content_id: 1, created_at: '2025-04-02T00:00:00Z',
} as unknown as Community

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <ToastProvider>
      <MemoryRouter>
        <div className="min-h-dvh bg-ink">
          <div className="mx-auto grid w-full max-w-[86rem] items-start gap-4 px-6 py-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
            <CommunityHeader
              group={{ ...base, banner_url: '/brand/banner3.png' }}
              ownerName="imCooki3"
            />
            <div className="min-w-0 space-y-4">
              <Slab title="Community news" aside={<span className="text-xs text-muted">1 day ago</span>}>
                <p className="text-sm text-white/70">We hit 1000 members! Party in the main world tonight.</p>
              </Slab>
              <Folder
                label="Which part"
                value="Wall"
                onChange={() => {}}
                options={['Wall', 'Shop', 'Events', 'Members', 'Affiliates'].map((v) => ({ value: v, label: v }))}
              >
                <p className="text-sm text-white/70">The wall goes here.</p>
              </Folder>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[19rem] px-6 pb-10">
            <p className="pb-2 text-xs font-bold uppercase tracking-wide text-muted">No cover</p>
            <CommunityHeader group={base} ownerName="imCooki3" />
          </div>
        </div>
      </MemoryRouter>
    </ToastProvider>
  </AuthProvider>,
)
