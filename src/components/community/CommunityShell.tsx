import { Outlet } from 'react-router-dom'
import { NewCommunityProvider } from '@/components/community/NewCommunityDialog'

/** Wraps every Community route so the Make one dialog can be opened anywhere. */
export function CommunityShell() {
  return (
    <NewCommunityProvider>
      <Outlet />
    </NewCommunityProvider>
  )
}
