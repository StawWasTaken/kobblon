import type { ReactNode } from 'react'
import type { Crop } from '@/lib/api'
import { cn } from '@/lib/cn'

/**
 * A picture or a clip, drawn through its crop.
 *
 * The crop is four fractions on the row and the file is untouched, so
 * applying one is arithmetic rather than a second file: the child is
 * blown up to `1/w` by `1/h` of this box and slid to `-x/w`, `-y/h`.
 * The same four numbers the Launcher reads, done the same way.
 *
 * With no crop it is a plain box with the child filling it, so it can
 * wrap everything and only costs something where somebody has actually
 * cropped one.
 */
export function Cropped({ crop, children, className }: {
  crop: Crop | null | undefined
  children: ReactNode
  className?: string
}) {
  if (!crop) {
    return (
      <div className={cn('relative h-full w-full overflow-hidden', className)}>
        {children}
      </div>
    )
  }

  return (
    <div className={cn('relative h-full w-full overflow-hidden', className)}>
      <div
        className="absolute"
        style={{
          left: `${(-crop.x / crop.w) * 100}%`,
          top: `${(-crop.y / crop.h) * 100}%`,
          width: `${100 / crop.w}%`,
          height: `${100 / crop.h}%`,
        }}
      >
        {children}
      </div>
    </div>
  )
}
