# For the applications (draft)

## Kobmojis take the place of Twemoji

Staw's own emoji set, every emoji and every skin tone.

- The font is `public/fonts/kobmoji.woff2`, 297KB, and the family is called
  `Kobmoji`. `design/preset.js` names it where it named `Twemoji`.
- `BUBBLE_LOOK.font` names it too, so an emoji in a bubble over a head is
  ours there as well.
- The `unicode-range` is the same list as before. Digits stay out of it.
- `twemoji.woff2` is still in `public/fonts`, for pages opened before this.
- The apps are switched on their own `kobmojis` branch: the same font, and
  `packages/shell/emoji` for the pictures.
