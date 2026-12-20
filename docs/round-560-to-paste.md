
---

# Round 560

No migration. The band's art only.

Staw: "for the header please fix how the art looks like". Three things
were wrong at once, and he confirmed all three: too big, blown up and
cropped, badly placed.

**An uploaded rectangle of pixels** was drawn covering the right-hand
`56%`. Covering a band-shaped hole with a wide picture means scaling it
until it is taller than the band and throwing both of its ends away,
which is how a logo somebody uploaded ended up three times its size with
its edges gone. It is the right-hand `46%` now, `object-contain
object-right` with a little padding, so the whole picture is there at
the shape it was drawn. The left fade is unchanged and still does the
job of keeping its own left edge from reading as a line down the middle.

**A cut-out** was `right-[22%]` with no width of its own, so a wide one
reached across the middle and sat under the heading and the blurb. It is
`right-[10%]` now with `max-w-[32%]` and `object-contain`, and a little
shorter (`13.5rem`) so it clears the row of prizes in the bottom corner.
It still rises out of the top of the band, which is the flourish and was
not touched.

`tools/site/event-preview.tsx` has an "Art shapes" section now: one band
with a wide picture and one with a cut-out, so both paths are on screen
without anybody uploading anything.

Nothing shared changed, and no column or function moved.
