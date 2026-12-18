import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { useFlatPicture } from '@/components/avatar/useFlatPicture'
import { useAsync } from '@/hooks/useAsync'
import { lookOf } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { Profile } from '@/types/db'

/**
 * Somebody, head to toe, drawn flat.
 *
 * Staw, of the homepage: "actually i want it to be the full avatar 2d".
 * A headshot says who you are; the whole figure says what you are wearing,
 * which is the half of Kobblon somebody spends their Brix on.
 *
 * Flat rather than a live scene. A WebGL context on the page everybody
 * opens is a cost paid on every load, and this is one draw off screen that
 * ends as a picture. The angle it is drawn at is `drawPortrait`'s, so this
 * and the 3D stage are turned the same way.
 *
 * It falls back to the headshot while it draws and if the draw fails, so a
 * machine that cannot run WebGL still sees a person rather than a hole.
 */
export function PersonFigure({ person, className }: {
  person: Profile
  className?: string
}) {
  const look = useAsync(() => lookOf(person.id), [person.id])
  const picture = useFlatPicture(look.data ?? null, !!look.data)

  if (!picture) {
    return (
      <span className={cn('grid place-items-center', className)}>
        <PersonAvatar person={person} size="xl" />
      </span>
    )
  }

  return (
    <img
      src={picture}
      alt={person.display_name || person.username || 'You'}
      draggable={false}
      className={cn('block h-full w-full select-none object-contain', className)}
    />
  )
}
