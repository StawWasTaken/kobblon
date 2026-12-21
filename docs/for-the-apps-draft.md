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

### The Creator Hub is red, and it has its own furniture

Staw: "i want to redesign the creator hub - it needs to be more friendly,
playful, polished, similar to the polytoria references & mainly red
themed (with kobblon blue too. and green buttons/icons)". All nine rooms
in one pass.

**A new colour, and it is in the preset, so the Workspace gets it too.**
`forge`, taken from `public/brand/favicon-creator.png` itself rather than
picked by eye:

| name | value | where it comes from |
| --- | --- | --- |
| `forge` | `#AD1027` | the face of the icon |
| `forge-bright` | `#E81B26` | its lit edge |
| `forge-deep` | `#7F0A17` | the deep of the burst |
| `forge-ink` | `#4A0610` | dark text on a red fill |
| `forge-soft` | `rgb(173 16 39 / 0.14)` | a red wash |

It is **not** `danger`. `#ff0033` still means something went wrong and
nothing else. If the Workspace wants a red, it is this one.

**`Button` gained a `forge` variant**, built like the others: fill,
`forge-deep` stroke and lip, lighter on hover.

**The three colours each have one job, and the Hub never swaps them.**
Red says where you are (the band at the top of a page, a box's name strip,
the chosen room in the rail, the chosen filter). Kobblon blue says what a
thing is (the mark beside a box's name, an asset's kind, a plain count).
Space green says go (the one button a screen is for). Two greens on one
screen means one of them is wrong.

**What changed in the shared components**, because the applications import
some of these:

- `HubShapes` is rebuilt. `HubTop` is a red band with the page's mark cut
  out of it, not a line of text. `Sheet` draws its own box with a blue
  mark chip and its name in full white instead of leaning on `Slab`, and
  it gained `ours`, `aside` and `bodyClassName`. `Stat` is a mark chip
  beside the number. `Chip` chooses in red. Nothing was removed.
- `CreateRail` opens with the Workspace mark and the chosen room is a
  solid red row.
- `Slab` itself is untouched, so the rest of the site is unchanged.

Nothing about the data, the functions or the permissions moved. This is
appearance plus one new colour, and the colour is the part worth copying.
