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
export function PersonFigure({ person, className, backdrop }: {
  person: Profile
  className?: string
  /**
   * A panel behind the figure, so it is somebody standing somewhere
   * rather than a cut-out floating on a card. Staw: "make sure to put
   * an avatar background to it".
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
    <span className={cn('relative grid place-items-center overflow-hidden rounded-2xl border-2 border-ink-line bg-ink-raised', className)}>
      {/* A light from above and a floor under it, so the figure stands
          rather than hangs. Both are the theme's own colours, so this
          works in daylight as well as in the dark. */}
      <span
        aria-hidden="true"
        /* Brand blue, written out: `brand` is a fixed hex in the preset
           rather than a CSS variable, so there is nothing to put in a
           `var()` here. It does not flip with the theme by design. */
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(27,52,232,0.28),transparent_70%)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 bottom-5 h-5 rounded-[50%] bg-black/35 blur-md"
      />
      <span className="relative grid h-full w-full place-items-center p-3">{inside}</span>
    </span>
  )
}
