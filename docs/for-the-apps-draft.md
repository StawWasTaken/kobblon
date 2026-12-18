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

### The quests shelf, drawn like Staw's reference

Staw: "go on with the quest tab being on the homepage like the
screenshot i sent u", and then "the screenshot i sent u is something
that u can inspire from and put it under the card on the left on the
homepage".

Where it sits was already right: directly under the welcome card in the
left column. What changed is how a row is drawn.

- **The mark on the left is the quest laurel**, the one every quest on
  this platform already wears: the Brix rail, the Quests page. Staw: "i
  hate the design of the icon on the left ... for the icon u can
  actually make it a quest icon".
- **The reward moved to the end of the bar**, now that the start of the
  row is the quest's own mark. Brix and nothing else: the reference
  carries XP over a coin because that platform has two currencies, and
  a second number here would be one Kobblon does not keep.
- **The time left is Kobblon blue**, not red. Staw: "dont use red
  either use kobblon blue". Red here is deleting, reporting, blocking
  and warning, and a quest running out is none of those.
- **The World is named inside the sentence**, "...in Rogue Murderer",
  and is the only coloured thing in the line, so it reads as the place
  to go. It was on a line of its own.
- The bar is the platform's own `Meter`, the same one the Quests page
  uses for the same numbers.

`tools/site/quests-preview.html` mounts it bare with three fixtures.
