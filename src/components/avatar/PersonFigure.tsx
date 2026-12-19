import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { Studio } from '@/components/avatar/Studio'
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
export function PersonFigure({ person, className, backdrop }: {
  person: Profile
  className?: string
  /**
   * The avatar backdrop behind the figure, the same `Studio` sweep the
   * profile page stands an avatar in. Staw: "i meant for it to be a
   * normal avatar background like on the profile page (and it changes
   * dependending of the theme appearance ofc)". So it is that component
   * and not a panel of its own, and it follows the theme and the
   * account's appearance like everywhere else.
   *
   * Drawn here and not by the caller, because the fallback headshot
   * has to sit on it too - a backdrop that appears only once the
   * portrait has rendered is a card that changes shape while you look
   * at it.
   */
  backdrop?: boolean
}) {
  const look = useAsync(() => lookOf(person.id), [person.id])
  const picture = useFlatPicture(look.data ?? null, !!look.data)

  const inside = picture
    ? (
      <img
        src={picture}
        alt={person.display_name || person.username || 'You'}
        draggable={false}
        className="block h-full w-full select-none object-contain"
      />
    )
    : <PersonAvatar person={person} size="xl" />

  if (!backdrop) {
    return (
      <span className={cn('grid h-full w-full place-items-center', className)}>
        {inside}
      </span>
    )
  }

  return (
    <Studio className={cn('grid place-items-center kob-cut-lg', className)}>
      <span className="relative grid h-full w-full place-items-center p-3">{inside}</span>
    </Studio>
  )
}
