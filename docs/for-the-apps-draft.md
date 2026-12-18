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

### Reactions moved, and a flick can take you to its World

- **The button is about you.** Your face replaces the add-a-reaction
  mark on the disc and pressing it again takes it back. No count under
  it any more.
- **Everybody else's go in a corner of the picture**, above the title:
  the faces themselves, up to four, then "N reactions". Staw's own
  arrangement.
- **A Join button** sits on the by-line row, straight into the World
  the clip or picture was taken in.

**Migration `0401_a_flick_knows_the_way_back_to_its_world.sql`.**
`flick_rows` is replaced (same OUT columns, so nothing is dropped) and
each entry of `items` now carries **`world_content_id`**, the World's
number. `world_id` is a uuid and no address is made of it: every World
on Kobblon is `/worlds/<content_id>/<slug-of-name>`, and the slug is
made from the name, there is no slug column.

So `FlickItem` in `@/lib/api` gained `world_content_id: number | null`.
If you read that type, pull it. Null means the clip's World is gone, and
then no Join button.

### On a phone, a flick is the whole screen

Staw: "for mobile the flicks should be in big screen". Under `sm` the
flick was about two hundred pixels wide, because the button column and
the space given back to centre it both came out of the same 390.

- The flick card is **full width** under `sm`, with the page's own
  heading line shortened to make room.
- The three buttons **lie on the picture**, bottom right, instead of
  standing in a column beside it.
- The comments **cover the flick** as a sheet with its X, rather than
  trying to sit next to it.
- From `sm` up, nothing changed: card, gap, discs beside it, comments
  as their own card.

Worth copying if the Launcher ever shows a flick in a narrow panel. The
breakpoint is Tailwind's `sm` (640px), nothing custom.

### The buttons live on the picture, and the picker got rebuilt

Staw: "for the buttons it should be inside of the video we also need a
better reaction picker for this".

- The three discs are **inside the flick** now, bottom right, at every
  size. No column beside it, so the flick gets the whole width and the
  row is just the flick and, when it is open, the comments.
- **The picker is a panel over the middle of the picture**: all twelve
  faces, 2.75rem each, wrapping when the flick is narrow. It hung off
  the button before and the card clips, so on a phone you could see
  about seven of the twelve. Pressing the dimmed picture shuts it.

One to remember if you animate anything placed with Tailwind's
`-translate-x-1/2`: **`animate-pop-in` sets `transform`, and a keyframe
that sets `transform` wipes the translate.** The panel landed with its
*corner* on the middle of the flick. A parent that does the centring
(`grid place-items-center`) cannot be overwritten by the child's
animation. Our `animate-pop-in` is in `index.css` and you have the same
one.

### Frosted buttons, and a comment menu that opens where it should

- **New button design.** The three are frosted tiles now: rounded like
  every other card here, a dark translucent fill with a blur behind
  it, a hairline white border. Staw: "hard to see on a bright picture
  ... i also want a new design for these buttons". The count wears the
  same fill, because a bare white digit vanished into a white
  screenshot too. Yours goes solid brand blue.
- **The comment's More menu** opened level with the *bottom of the
  comment* instead of under its button. `Menu` places its list from its
  own root's rect, and that root was a flex child stretching to the
  row's height - invisible on a one-line comment, a hundred and sixty
  pixels out on a comment with a picture in it. `self-start` on the
  Menu. **If you use `Menu` inside a flex row, give it `self-start`.**

One thing said out loud because it would have been a convincing wrong
answer: I first blamed `pop-in` leaving a transform behind, since a
transformed ancestor is the containing block for `position: fixed`.
That is true of CSS and was not true here - I changed the keyframe,
measured, and the placement was identical with it and without it, so
the keyframe is back as it was. The flex row was the cause.

### The report card looks like the rest of the popups now

Staw: "lets redesign the report card it doesnt fit our other poppup
cards". It had a card of its own design among cards that all share one.

- **Gone:** the red header band, the crest in it, and the three named
  steps printed across the bottom of it.
- **Now:** `Dialog`'s own header, the same one every other popup here
  has. Title, one grey line under it saying what is being reported and
  that only moderators read it, the standard close button.
- The steps are **one thin line** at the top of the body, in brand
  blue, with the name of the step you are on beside it. It does not
  slide with the content.
- `size` went from `lg` to `md`, so the card is the width of the
  others.
- Red is kept where it means something: the reason you picked, and the
  Send button.
- Every report target has a word now. A flick, a sticker, a topic and a
  reply all read "Something" before - the map in `ReportDialog` had
  stopped at the kinds that existed when it was written. If you show a
  report anywhere, the list of kinds is `ReportTarget` in `@/lib/api`.

`tools/site/report-preview.html` mounts it bare.

### Two tips on one sticker, and a flick you can stop

**One tip.** A pressable sticker had a `title` on the picture *and* on
the button around it, so hovering showed both at once. Staw: "why we
have two hover tips". The picture only carries one when it is not
inside a button. `Sticker` is exported from `@/components/chat/RichText`
and you mount it, so pull this.

**Pictures turn themselves now.** A flick with more than one picture
moves every four seconds, round and round, and only while it is the
flick on screen - the same rule the track already followed. Ten
pictures that only moved when somebody found the little arrow were ten
pictures nobody saw.

**A press stops it.** Staw: "like click on it and it stops the music
and the picture caroussel". One press on a picture holds the flick:
the track pauses and the pictures stop turning, and a play mark sits
over the middle. Press again to let go. Scrolling away lets go too, so
a flick is never found stopped.

Two things to copy exactly if you build this screen:

- The press waits out the double-press window (260ms) before it does
  anything. Without that, every heart stopped the music on its way in.
- It is pictures only. A clip has its own play button, and a press that
  landed on it would stop the flick and start the video in one gesture.

### The Library is sorted, the Stickers shelf opens, the error screen is new

**The rail is three rails.** Staw: "id like the stuff about the worlds
together & media together & stickers together too". WORLDS holds
Published, Drafts and Saved; MEDIA holds Clips and pictures; STICKERS
holds Yours and kept. One column of five said they were all the same
kind of thing. The Get Workspace card moved under the Worlds group,
where it belongs.

**The Stickers shelf took the page down.** Staw: "the stickers page
doesnt open". `SHELVES` is the table of shelf names, notes and empty
states, and stickers had been added to the rail but never to it, so
`SHELVES.find(...)!` handed back undefined and `here.note` threw
`TypeError: can't access property "note"`. The row exists now, and the
`!` is gone: an unknown shelf falls back to the first rather than
taking the page down. **A `!` on a `find` is a promise that two lists
stay in step, and nothing was keeping them in step.** Worth a look if
you have the same shape anywhere.

Two more on that shelf while I was in there: it printed "No stickers
yet!" *and* the sticker shelves under it, because the empty check
counted Worlds; and the empty state offered **Get Workspace**, which
cannot help somebody who wants a sticker.

**The error screen is a card now.** Staw: "i want a new layout design
for the page wont open thingy, and less things shown". Kobby sits
beside the title in a header rather than above a column down the
middle of the screen. Gone: the paragraph about stale builds and the
"Still happening? Tell us about it" line. Kept: the one-line cause,
because that is the line Staw photographs, and the folded stack with
its copy button.

### A clip or a picture can be cropped, and the crop is on the row

Staw: "make it so we can crop the clips & pictures and when u save them
it actually updates in the database so that we can also see the
modifications on the launcher". **This one needs you to do something**,
so read it properly.

**Migration `0402_a_clip_or_a_picture_can_be_cropped.sql`.**

`clips` and `screenshots` each gain a **`crop jsonb`** column. A crop is
four numbers:

```json
{ "x": 0.1, "y": 0.0, "w": 0.8, "h": 1.0 }
```

Each is a fraction of the whole frame, between 0 and 1. **`null` is the
whole thing**, which is what every row has today.

**The file is never touched.** Nothing is re-encoded and nothing is
uploaded. That is deliberate and it is the only shape that works for
both kinds: a picture could be re-encoded in a browser, a clip could
not without playing the whole thing through a canvas and recording it,
and two mechanisms behind one button is how a feature ends up half
working. It also means cropping is instant, costs no storage, can be
undone, and never changes the file under something already published.

**What you have to do: apply it.** A crop that only the website honours
is a crop Staw cannot see in the Launcher, which is the half he asked
for. Drawing one is arithmetic, no decode needed. Put the media in a
box, then on the media itself:

- `left` = `-x / w`, as a percentage of the box
- `top` = `-y / h`
- `width` = `1 / w`
- `height` = `1 / h`
- and the box's own aspect ratio is the source's times `w / h`

The website does exactly this in `@/components/media/Cropped`, which
you can import. Apply it anywhere you draw a clip or a picture: the
gallery, the viewer, anything that shows a poster frame.

**Writing one: `crop_media(kind, which, box)`**, where `kind` is
`'clip'` or `'shot'`, `which` is the row's id, and `box` is the JSON
above or `null` to put it back. The server checks it is yours and that
the box is a box. Refusals, all proven: a stranger gets "That one is
not yours.", signed out gets "Sign in first.", a box that leaves the
frame gets "That is not a crop." There is a `crop_is_sane(jsonb)` check
constraint on both tables as well, so a bad box cannot get in another
way.

**Reading one:** `my_media`, `media_of` and `media_in_world` all return
a `crop` column now, and `flick_rows` puts `crop` on each entry of
`items`. The three media functions were **dropped and recreated**
because they grew an OUT column. `Media` and `FlickItem` in `@/lib/api`
both gained `crop: Crop | null`, and `Crop` is exported.

On the website it is a **Frame it** button under a clip or a picture in
the Library viewer, next to Post on your wall. Drag the corners, Save
it, or Whole thing to put it back.

One mechanical note from building the picker, since you will hit it if
you build one: the kept box must be outlined with `outline`, not
`border`. A border is part of the box, so the preview inside it was
drawn four pixels smaller than the picture underneath and did not line
up with what was being kept.

### Every popup opened from the media viewer was behind the picture

Staw: "when u modify clips/pictures, well the popup card appears behind
of the image". `Dialog` was `z-50` and `Lightbox` is `z-[90]`, so a
modal card opened from inside the viewer was drawn under the picture it
was about. Not only the new crop card: **Caption, Post on your wall,
Put it in Flicks and the delete question were all behind it too.**

The ladder now, and it is worth copying rather than inventing a second
one, because the pieces open inside each other:

| What | Rung |
| --- | --- |
| Drawer, side panels | 60 |
| Forum door, chat overlays | 70 |
| Menu's list | 85 / 86 |
| Lightbox | 90 |
| **Dialog** | **92** |
| Pickers opened inside a dialog (colour, emoji bar) | 95 |
| Tooltip | 96 |
| Toast | 97 |

Tooltips and toasts moved up with it: both used to sit above a dialog
only because the dialog was so low, and a toast you cannot read is a
toast that did not happen.

### The way into a World, and how the faces arrive

Staw: "the join button must be green and it must be a normal 3d button
and the name of the world isnt next to the join button also i dont like
how the reactions card opens i want something else, a bit animated,
similarly to what we did for the world reactions".

- **Join is `variant="enter"`**, the platform's own green with its lip
  and its press, the same button every door into a World wears. It was
  a flat blue pill of its own design, which is the thing
  `docs/neoclassic.md` says not to make.
- **The World's name sits beside it**, on its own row at the foot of
  the flick, and it is a link too. It used to be a chip at the top of
  the card, nowhere near the button that goes there.
- **The picker is one row.** Staw, three times on this: not a card, and
  then, with a picture of what he meant, "i want something simpler".
  So it is a slim bar of all twelve faces across the bottom of the
  picture. No grid, no border, no shadow. The faces are small because
  twelve of them have to fit across a flick.

  They deal themselves out left to right, 25ms apart, each tile on
  `strip-out` and the face on it landing after on `face-land` - the
  pair a World's reaction strips use, and the part he said he liked.
  Both are in `design/preset.js` and you have them.

  A press anywhere else shuts it, and the three buttons fade while it
  is up: they sit right under it and their edges read through, which
  is two sets of buttons at once.

### The World a flick came from is its own band, and Join goes straight in

Staw: "the join button should actually make u join the world
immediately and i want the name of the world to be next to the join
button and with the world emblem too (and i want them to be separated
from the rest)".

- **Join launches the Launcher**, it does not open the World's page.
  It calls `play(world_id, onMissing)` from `@/lib/app`, which mints a
  sign-in code and hands over `kobblon://play/<id>` - the same call the
  friends list uses to drop you next to somebody. If nothing takes the
  screen it says where to get Kobblon. The World's **name** still opens
  its page, for anybody who wants to read about it first.
- **Emblem, name, Join**, on one row under a rule at the foot of the
  flick, after the track line. Set apart from the caption and the
  byline rather than mixed in with them.

**Migration `0403_a_flick_carries_its_worlds_emblem.sql`.** Each entry
of `flick_rows`'s `items` gains **`world_emblem_url`**. Plain replace,
nothing dropped: only the JSON changed. `FlickItem` in `@/lib/api`
gained `world_emblem_url: string | null`.

### The reaction row is a pill, and Discover's filters have room

- **The faces.** Staw: "fix that its quite ugly". The row ran the whole
  width of the flick and sat flat on the caption, so it read as a black
  bar painted across the picture. Smaller faces, an edge of its own and
  a shadow, lifted clear of the words: 330px inside a 384px flick, so
  it ends where the faces end.
- **Discover's three filters** sat on the top edge of the panel under
  them, which read as one control glued to another. They have room
  now, and `Select`'s label is **white** rather than the grey it
  inherited. That last one is in the shared `@/components/ui/Select`,
  so it reaches every page with one, Workspace included if you mount
  it.

### Discover's filters flip with the theme

- **`Select` gained `tone`.** `card` is the field look every form here
  wears and is still the default. `invert` is the other way up from
  the page - white with dark words in the dark, dark with white words
  in daylight - which is what Staw asked for: "white (on dark
  appearance) and dark on white appearance (like roblox)". It keeps
  the same 2px stroke as every other control. Discover's three filters
  use it.

  It is painted with the **`toast`** pair, which already means exactly
  that and already flips. A second inverted pair would be the same
  decision made twice, and the two would drift.
- **The region list lost its counts.** "Western Europe  1 World, 1
  open" was wide enough to push the name out of its own row. Staw:
  "just keep the normal name, dont add '1 world' etc". The name alone
  now, and the button is `w-52` so that "North America, west", the
  longest one there is, fits without being cut.
- The list is back to the button's width. I had it measure its own
  content for a round, which is what made it oversized once a row
  carried a count.

### An empty server closes a minute after the last person leaves

Staw, looking at a World carrying four rooms with nobody in any of them:
"didnt we say that there shouldnt be empty servers?" We did. The rule is
written in `open_world_server` in so many words, and it had never once
fired on a public room.

**Migration `0404_an_empty_server_closes_itself.sql`.** Three faults, all
on the website's side of the line, none of them yours:

1. **The guard counted the wrong rows.** It looked for rooms matching
   `owner_id is not distinct from me`. A public room's `owner_id` is
   **null**, and `null is not distinct from <a uuid>` is false, so it
   only ever counted somebody's *private* rooms. Four empty public rooms
   is exactly what it allowed. The third trap in `CLAUDE.md` again: a
   guard that exists, is checked, and tests the wrong subject.
2. **Nothing could close a public room.** `close_world_server` wanted
   `owner_id = auth.uid()`, never true of a public one, so only a
   moderator could shut it by hand.
3. **Nothing expired one.** Players go stale after 90 seconds. The room
   did not, so a room whose process crashed sat there for ever saying
   "Empty, and waiting for somebody".

What changed:

- `world_servers` gains **`opened_by`** (who called `open_world_server`)
  and **`last_busy`** (when somebody was last in it).
- `join_world_server` stamps `last_busy`. It was already the heartbeat,
  so **this needs nothing new from the Launcher.**
- `left_world_server` stamps it too, which is what starts the minute:
  leaving deletes the player row, so nothing else can say when they went.
- `server_is_over(id)` is true when `last_busy` is over a minute old
  **and** nobody fresh is in it. Both halves matter: a client that
  crashes never says it left, so the freshness test is what stops a room
  being swept from under somebody whose heartbeat is merely late.
- `sweep_empty_servers(world)` shuts them. It runs inside
  `open_world_server` and `join_world_server`, so rooms get stamped
  whenever anybody plays.
- `servers_of` applies the same test itself, so a World nobody is playing
  reads correctly without waiting for a sweep.
- The guard counts `opened_by = me`, and `close_world_server` accepts
  `opened_by` as well.

Nothing changed shape for you: `servers_of` returns the same columns and
`join`/`left` take the same arguments. If the Launcher keeps a local idea
of "my open server", know that the server can now be closed under it
after a minute of emptiness, and `join_world_server` will answer "That
server is not running." Open a new one rather than retrying.

**How this was checked, said out loud because it is short of the usual.**
The container this session runs in was replaced and the local Postgres
went with it. The 403 applied migrations do not replay cleanly against a
bare database (0001 is not re-runnable, and later ones lean on columns
added outside the chain), so rather than spend the batch rebuilding it I
stood up a focused database: stub `profiles`, `worlds` and
`world_visits`, then the real `world_servers` and `world_players` tables
and the real function bodies out of 0165 and 0345, then 0404 on top,
twice. Every case was then proven under two real identities - a room with
somebody in it is never over, a room just emptied is still listed, a
minute later it is over and off the list, the sweep stamps it, a fourth
empty public room is refused, a stranger cannot close a room and whoever
opened it can. What that does **not** prove is that the file applies
cleanly against the full live schema, which is the one thing the usual
local database would have shown.

### A shine button in the design system, which nothing uses

Staw handed over a white CTA with a spinning gradient edge: "add to the
design system this sorta button and make sure you know we dont use it
yet but its like there as in a storage, and make sure the button is
actually a real 3d button like we made our own".

- **`Button` gained `variant="shine"`.** White face, dark ink, and the
  **real** 3D every other button here has: `border-b-[5px]` that drops
  to 2 while the button itself drops 3 pixels. The reference faked its
  edge with an inset shadow, which does not move when pressed.
- Staw again, after seeing it beside a blue one: "make sure that its in
  3d like other normal buttons". The lip was `#c4c9d4` from the
  reference and read as nothing next to `brand-deep`. It is `#9aa3b8`
  now, and lightens to the old shade as it thins.
- **Colours**: `shine`, `shine-edge`, `shine-edge-pressed`,
  `shine-ink` in `design/preset.js`. Fixed, not theme-flipping, like
  brand and Space.
- **The light** is `.kob-shine` in `index.css`: a 2px ring cut out of a
  spinning cone with a mask. Not a gradient behind the button, because
  the button grows a transform when pressed and a transform starts a
  stacking context, which would hide the light at the exact moment
  somebody pressed it.
- `tools/site/shine-preview.html` keeps it, beside a normal blue and a
  normal green so the three can be compared.

**Nothing on the site uses it.** That is on purpose.

### Quests are on the homepage now

Staw: "move the quest tab to the homepage". It was a link in a list of
four. The three still-open quests sit on the homepage rail now, each
with what it pays, what to do and how far along you are, and "All of
them" goes to the page. `src/components/quests/QuestsShelf.tsx`, off
`questBoard()`, nothing new on the server.

### The homepage shows your whole avatar, and it is turned

- **The welcome card is the full 2D figure**, not a headshot. Staw:
  "actually i want it to be the full avatar 2d". New
  `@/components/avatar/PersonFigure`: `lookOf(id)` then the existing
  `useFlatPicture`, with the headshot as the fallback while it draws
  and if it fails.
- **Both the 2D and the 3D avatar start turned**, about eighteen
  degrees. Staw: "i want u to add a slight angle from the avatar 2d &
  3d". `THREE_QUARTER` is exported from `@/lib/portrait` and both use
  it.

  **The sign is opposite in the two places and that is not a typo.**
  The flat picture turns the *body*; `AvatarStage` turns the *camera*
  around it. Same angle, same view, opposite sign. Both at the same
  sign would be two avatars facing opposite ways, which looks right in
  each window on its own. If you draw an avatar anywhere, use
  `THREE_QUARTER` rather than a number of your own.

  Only the `'body'` frame is turned. Headshots and garment cards are
  square on as before, because a card for a shirt has to face the
  thing it is selling.

### The homepage columns, and the event band

- The left column went **18rem to 23rem** and the right lost the same.
  Staw: "make the first part of the homepage (left) bigger while the
  second part (right) smaller". It holds a whole avatar and the quests
  now.
- **The event band says how long is left.** Staw: "i want you to
  upgrade how the header looks like, its too basic", of the event
  header. A chip beside the tag reads "4 days left" or "Last day!",
  from the event's own `until` - the same date `event_showing()`
  already takes the band down on, said out loud. Nothing invented, and
  nothing is drawn where no end is set. The band also lifts off the
  page now, with a shadow and a lit top edge.

**Not checked on screen**: the homepage itself. It needs a signed-in
session and this container cannot reach Supabase, so the avatar, the
quests shelf and the new column widths were built and type-checked but
not photographed. The shine button, the event band and the turned
avatar were.

