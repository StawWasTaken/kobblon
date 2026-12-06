import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Glyph } from '@/components/brand/Glyph'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { cn } from '@/lib/cn'

/** A row of things has a name, and often somewhere to see the rest of them. */
export function SectionHeader({
  title, icon, count, more, children, className,
}: {
  title: ReactNode
  icon?: IconDefinition
  count?: number | null
  more?: { to: string; label: string }
  /** Anything that belongs on the right besides a link. */
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-center gap-3', className)}>
      {/*
       * The name of a row, underlined by hand rather than typeset.
       *
       * A short crayon stroke under the words, leaning a degree and
       * stopping before the end of them, which is the difference between
       * a heading somebody wrote and a heading a dashboard printed. It is
       * decoration and nothing reads it, so it is `aria-hidden`.
       */}
      {/*
       * A heading, not a strip.
       *
       * Both exist and they are not interchangeable: a `Slab`'s title sits
       * inside a border, so small caps read as a label on a box. This one
       * stands in the page with nothing around it, and at that size it
       * read as a caption for the thing above it. Staw: "it just feels
       * like nothing has sense, it feels like a mess". Hierarchy is the
       * thing compact layouts lose first.
       */}
      <h2 className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold">
        {icon && <Glyph icon={icon} className="text-sm text-white/40" />}
        <span className="truncate">{title}</span>
        {typeof count === 'number' && <span className="text-white/40">({count})</span>}
      </h2>

      {children}

      {more && (
        <Link
          to={more.to}
          className="ml-auto text-xs font-bold text-link hover:underline"
        >
          {more.label}
        </Link>
      )}
    </div>
  )
}
