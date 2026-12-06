import { By } from '@/components/brand/By'
import type { World } from '@/types/db'

/**
 * Who a World is by.
 *
 * `By` holds the shape; this knows the one thing about Worlds that is
 * theirs: a World with no handle on it is one nobody has published since
 * 0348, or Kobblon's own, which was inserted as a piece of text and not as
 * an account. Its name is shown and it links nowhere, which is honest -
 * there is no profile to go to.
 */
export function WorldBy({ world, className, marks = true }: {
  world: Pick<World, 'owner_id' | 'creator_name' | 'creator_username'>
  className?: string
  /** Off where the line is too small to hold them, like a dense shelf. */
  marks?: boolean
}) {
  return (
    <By
      className={className}
      marks={marks}
      person={world.creator_username
        ? { id: world.owner_id, username: world.creator_username }
        : null}
      name={world.creator_name ?? 'Kobblon'}
    />
  )
}
