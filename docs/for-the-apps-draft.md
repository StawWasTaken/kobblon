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

### The two application marks are new files

Staw gave both sessions the same two icons. The Launcher stays blue, the
Workspace is now brand red instead of black and white, matching the Creator
Hub's rebrand on the website.

In this repository they are:

- `public/brand/favicon.png` - the blue K. Website favicon and the Launcher
  icon.
- `public/brand/favicon-creator.png` - the red K with the hammer. The Creator
  Hub pages' favicon and the Workspace icon.
- `public/brand/favicon-create.png` - the same red file, kept because the
  static page stamper still names it.

These are Staw's own files, not drawings of them. Take the bytes from here
rather than exporting your own, so the tab, the taskbar and the website agree.

### The download page wears the red

The Workspace door on `/download` is red now, not violet, and both app
marks are drawn with no cut and no border so the stroke inside the file is
the one you see. `Panel` in `@/components/about/Panel` gained a `red` tone
(`bg-danger border-danger-deep`) for this. Red on the website means build
from here on, not broken.

### A World's hover stroke is brand blue everywhere

Square and wide World tiles now take `border-brand` at full strength on
hover. The square one was on `border-brand/70`, which read as a washed
blue next to the real one, and the wide one had no hover stroke at all.
Touched: `WorldCard`, `AlsoJoinedRow`, `WorldFeature` in `Shelf`, and the
wide card in `TopNow`. If a World is drawn in the applications, its hover
stroke is brand blue, not a tint of it.
