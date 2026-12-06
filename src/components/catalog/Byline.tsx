import { By } from '@/components/brand/By'
import type { AvatarItem } from '@/types/db'

/**
 * Who a catalog item is by.
 *
 * A Community's item is by the Community. Staw: "i want it to be said to be
 * 'by [community]' rather by the guy who uploaded it" - and he is right
 * beyond the label, because the person who pressed the button is an employee
 * and a shop that credits them has published its staff rota.
 *
 * The row carries both, so this decides which, and `By` draws it the same
 * way every other byline on the platform is drawn.
 */
export function Byline({ item, className }: { item: AvatarItem; className?: string }) {
  const community = item.community_id && item.community_slug
    ? { name: item.community_name, slug: item.community_slug as string }
    : null

  return (
    <By
      className={className}
      community={community}
      person={community ? null : {
        id: item.creator_id,
        username: item.creator_username,
        is_verified: item.creator_is_verified,
        has_staff_badge: item.creator_is_staff,
      }}
      name={item.creator_display_name ?? 'Somebody'}
    />
  )
}
