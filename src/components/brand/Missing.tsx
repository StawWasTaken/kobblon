import { Icon } from '@/components/brand/Icon'
import { cn } from '@/lib/cn'

/**
 * What stands in for a picture that is not there.
 *
 * Staw's own mark, the torn square: "the not loading image was this one".
 * Drawn as a mask rather than as a picture, like every other icon of his on
 * the site, so it takes the colour of whatever it is sitting in and is not a
 * grey shape on one theme and a hole on the other.
 *
 * Quiet on purpose. This is the most common thing on the page when something
 * is wrong, and a loud one turns a slow network into a page that looks
 * broken.
 *
 * `why` is said out loud for anybody reading with their ears, and shown
 * underneath when there is room for it. An item that is waiting to be looked
 * at and one that was turned down both land here, and they are not the same
 * thing to the person who made it.
 */
export function Missing({ why, className }: { why?: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={why ?? 'No picture'}
      style={{ containerType: 'size' }}
      className={cn(
        'flex h-full w-full flex-col items-center justify-center gap-[2cqmin] overflow-hidden bg-media p-[2%] text-center',
        why && 'kob-missing-has-why',
        className,
      )}
    >
      {/*
        * Sized by font size rather than by a height class: an icon is drawn
        * at one em, and a height put on it from outside loses to that
        * depending on which rule Tailwind happens to write last. Set the em
        * and it is the size it is asked for, everywhere.
        *
        * A share of the box, and nothing else. This stands in for every
        * picture on the site and those run from a 24px avatar to a
        * page-wide banner, so it is `cqmin` - the box's own shorter side -
        * and the mark is the same fraction of whatever it is filling.
        *
        * **No cap.** There was one, `min(4rem, …)`, meant to stop it
        * becoming the furniture on a large tile. What it actually did was
        * stop it growing at all past about a hundred pixels, so every box
        * bigger than that got the same mark at the same size - which is
        * the opposite of a stand-in that belongs to the box it is in.
        * Staw: "i meant that the image failed to load/loading is
        * proportional, not always the same size".
        */}
      <Icon name="broken-image" className="kob-missing-mark shrink-0 opacity-40" />
      {why && (
        <span
          className="kob-missing-why font-semibold leading-tight text-muted"
          style={{ fontSize: 'min(11px, 9cqmin)' }}
        >
          {why}
        </span>
      )}
    </span>
  )
}
