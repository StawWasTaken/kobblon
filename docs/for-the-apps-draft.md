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

### The quests shelf does the thing, rather than pointing at the page

It was a list that linked away, which is a page telling you a page
exists. That is the thing it replaced.

- **Today's Brix leads it** while it is unclaimed, with **Take it** on
  the row. It is the only thing here that is gone by tomorrow and the
  only one that is one press from done. `daily_waiting()` then
  `claim_daily()`.
- **A finished quest carries Take your Brix** where it stands, and is
  not a link any more. Brix sitting unclaimed is exactly the row
  somebody wants to act on without going anywhere. `claim_quest(id)`.
- The server decides, as it always has: `claim_quest` refuses one that
  is not finished and one already claimed, so a button drawn here is
  not a permission.
- Nothing new on the server. Both calls already existed for the Quests
  page.

### Brixback has a home, and the shine button turns out to be its button

**Brixback** is the name Staw picked for Kobblon's year in review, the
Spotify Wrapped of this platform. From Brix and playback.

Nothing is built yet. What exists:

- `public/brixback/2026/` holds `mark.png`, `wordmark.png`, `brix.png`
  and `theme.mp3`. A folder **per year**, because the thing comes back
  and a 2027 wearing 2026's wordmark is the one mistake everybody
  notices.
- `@/lib/brixback` names them in one place, so the year moves once.
- Staw: "use the special new button for the buttons of brixback". That
  is the `shine` variant from round 550, the one kept in storage with
  nothing using it. **It is not a coincidence**: the art is the
  Kobblon marks in a purple to cyan to green to yellow gradient, which
  is the same four colours as the shine ring. The button was always
  this feature's button.

GIFs and the content of the thing are still to come from Staw.

### Brixback is built: the year, counted and played back

**Migration `0405_brixback_the_year_counted.sql`.**

`brixback(for_year int default null)` returns **one row** for the
caller: days in a World, Worlds played, the World they were in most and
how many days, Worlds published, flicks, media kept, stickers drawn,
items collected, badges won, friends made, wall posts, forum posts,
reactions left, dailies claimed and what those were worth, plus when
they joined.

Three things about it worth knowing if you ever show one:

- **Every number is one the platform already keeps.** Nothing is
  estimated and nothing is padded. Where Kobblon records nothing, there
  is no field and no slide. `docs/vision.md` says no fake numbers, and
  a year in review is exactly where a platform is tempted to break
  that.
- **There is no target parameter.** Somebody else's year is not a thing
  to ask for: a Brixback is shared by the person it is about, by
  sending the card. A function that could hand over anybody's would
  make that choice for them.
- One call, not fifteen. A screen of counts that each cost a round trip
  arrives in pieces.

Proven: a seeded year comes back exactly right, last year's rows are
excluded, a year with nothing in it answers with noughts rather than
nothing, another account sees its own year and not the first one's, and
signed out is refused with "Sign in to see your Brixback."

On the website it is **`/brixback`**, full-screen slides with Staw's
theme over them, and **a slide only exists where its number does** - a
person who made nothing is not shown a screen saying so. `myBrixback()`
and the `Brixback` type are in `@/lib/api`.

The art and the music are `public/brixback/2026/`, named by
`@/lib/brixback`, a folder per year. The buttons are the `shine`
variant from round 550: its ring is the same four colours as the art,
which is why that button was kept.

Staw still owes the GIFs, and there is no share card yet.

