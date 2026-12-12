import { Glyph } from '@/components/brand/Glyph'
import { faVolumeHigh, faVolumeXmark } from '@fortawesome/free-solid-svg-icons'
import { cn } from '@/lib/cn'

/*
 * How loud, as one design.
 *
 * Staw, on the first flick version: "we already have a sound thing design
 * (literally the one we use for audios in the creator marketplace)". He
 * is right, and a second idea of what a volume slider looks like is how
 * a design system stops being one.
 *
 * What is shared is the **look**, not the behaviour, and that is
 * deliberate. `MediaPlayer` keeps its own volume and mute apart on
 * purpose: they were once one value owned by two components, which muted
 * an ambient clip and unmuted it a moment later, and the comment on that
 * function is the scar. Moving its logic in here to save a few lines
 * would be putting that back. So the classes live here and each caller
 * keeps the state it already owns correctly.
 */

/**
 * The track. Kobblon blue fills it; the rest is the faint rail.
 *
 * `kob-volume` in `index.css` draws both halves by hand. It used to be
 * `appearance-none accent-[#3A50FF]`, which is a contradiction - the
 * first throws the native widget away and the second only colours a
 * native widget - and the two browsers disagreed about it: blue in
 * Chrome, a bare white circle in Firefox.
 *
 * Whoever uses this must also set `--at` to how far along the knob is,
 * or the fill sits at half whatever the value says. `Volume` below does
 * it; `MediaPlayer` does it too.
 */
export const VOLUME_SLIDER = 'kob-volume w-20 cursor-pointer'

/** Where the fill stops, for the gradient. */
export const volumeAt = (level: number) =>
  ({ '--at': `${Math.round(Math.min(1, Math.max(0, level)) * 100)}%` }) as React.CSSProperties

/** The speaker beside it. */
export const VOLUME_BUTTON =
  'grid h-8 w-8 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white'

/**
 * The whole control, for a caller whose loudness is one number.
 *
 * `MediaPlayer` does not use this - it has a media element and a
 * separate mute - but anything that simply has a level does.
 */
export function Volume({ level, onLevel, sliderFirst, className }: {
  /** 0 to 1. */
  level: number
  onLevel: (next: number) => void
  /**
   * The slider before the speaker rather than after it.
   *
   * Nothing uses it. Staw's "put it on the left side of it" turned out
   * to mean the control on the left of the flick, not the slider on the
   * left of the speaker: "i asked for the sound button to be on the
   * left duh". The speaker goes first, which is what the marketplace
   * player has always done and what he meant by "the one we use for
   * audios in the creator marketplace".
   */
  sliderFirst?: boolean
  className?: string
}) {
  const slider = (
    <input
      type="range"
      min={0}
      max={1}
      step={0.05}
      value={level}
      onChange={(e) => onLevel(Number(e.target.value))}
      aria-label="How loud"
      style={volumeAt(level)}
      className={VOLUME_SLIDER}
    />
  )

  const speaker = (
    <button
      type="button"
      /* Back to a useful level rather than to whatever it was before:
         somebody who muted it and pressed again wants to hear it, and
         remembering the old level means the button sometimes does
         nothing you can hear. */
      onClick={() => onLevel(level > 0 ? 0 : 0.7)}
      aria-label={level === 0 ? 'Unmute' : 'Mute'}
      className={VOLUME_BUTTON}
    >
      <Glyph icon={level === 0 ? faVolumeXmark : faVolumeHigh} />
    </button>
  )

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {sliderFirst ? <>{slider}{speaker}</> : <>{speaker}{slider}</>}
    </div>
  )
}
