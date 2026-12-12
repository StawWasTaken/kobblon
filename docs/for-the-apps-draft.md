# The round in progress

Staw: "for the message to the other session i want it to be of the FULL
batch - when everything of this batch will be done."

So this file, not `docs/for-the-apps.md`, is where a change goes while a
batch is still being built. Nothing here has been sent. When the batch is
finished, all of it becomes **one** numbered round in
`docs/for-the-apps.md`, this file is emptied back to this header, and that
round is the thing Staw pastes across.

What that means in practice: no round per fix, no "part one of". The other
session gets one message describing a finished thing, which is also the
only kind of message it can usefully build against.

---

## The batch being built now

### The flick screen, rebuilt

Staw: "we need to rebuild the design from scratch actually (just keep
the more button, audio thing, share thing, and the text including by
[user][badges], title & sound thing)". So the shell is new and those
are what came across. The layout is his own drawing, left to right:
**VIDEO | COMMENTS | BUTTONS**.

Kept, unchanged: the More menu, the volume control, sharing, and the
block at the bottom of the flick - title, by [person] with their marks,
and the track line.

Gone: the grey tab, the lip tucked under the flick's edge, and every
shape that only existed to look attached.

- The comments are their own card now: the flick's border, the flick's
  corners, the flick's height, standing in the row with a gap. Not a
  panel glued to anything.
- The three buttons are **discs** standing in the gap to the right: a
  3rem circle with a 2px border, the count under it rather than in it.
  All three the same size and the same fill, lined up with the bottom
  of the flick.
- The row keeps the flick itself centred when the comments are shut -
  the button column's width is given back on the left.
- **The reaction button wears the top face.** No face of yours and the
  flick has some: it shows the most used one, in colour. The
  add-a-reaction mark is only for a flick nobody has pressed. A grey
  square over a count of twelve told nobody that twelve people left
  hearts.

Nothing in the data changed. `flick_rows`, `react`, `flick_talk` are all
as round 549 described them.

`tools/site/flick-preview.html` mounts one flick bare, with fake rows,
for looking at this without a feed behind it.
