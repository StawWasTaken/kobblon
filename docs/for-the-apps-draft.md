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

### A flick, its comments and its buttons are one object now

Staw on the old one: "the design of it is awful tho theres bugs
everywhere". Three things were floating apart. The layout is his own
drawing now, left to right: **VIDEO | COMMENTS | BUTTONS**.

- The comments panel takes the flick's full height instead of a fixed
  `22rem`, and it carries the flick's own border, so the two read as one
  card split down the middle.
- The button tab moved off the *comments'* right edge rather than
  sitting under them. Shut, it hangs off the flick. Open, it hangs off
  the comments. Never a loose grey blob in the middle of the page.
- The comments panel is `z-10` like the flick, so the tab tucks behind
  both instead of eating the border.
- Rail buttons: one fixed `1.75rem` box for every mark and a fixed line
  for every count, so the three are the same size whatever is in them.
- **The reaction button wears the top face.** No face of yours and the
  flick has some: it shows the most used one, in colour. The
  add-a-reaction mark is only for a flick nobody has pressed. A grey
  square over a count of twelve told nobody that twelve people left
  hearts.

Nothing in the data changed. `flick_rows`, `react`, `flick_talk` are all
as round 549 described them.

`tools/site/flick-preview.html` mounts one flick bare, with fake rows,
for looking at this without a feed behind it.
