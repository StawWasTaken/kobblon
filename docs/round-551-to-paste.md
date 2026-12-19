## Round 551 - Quests on the homepage, Leaderboards of their own, Brixback, and folders in the Library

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

### Quests off their page, Leaderboards into the bar, Brixback rebuilt

Four of Staw's, in one go.

**The Quests page is gone.** "i want u to remove the page of quests
itself and only have it in the homepage". The board *is* the homepage
shelf now, all of it rather than the first three, and a row is no
longer a link to a page that does not exist. The half of that page
that was never about doing a quest - a verified creator asking for
their World to carry one, an admin writing one, the list of what was
asked - moved to the **Creator Hub** as `QuestWorkshop`, unchanged.
Admins could already write quests from the console.

**The Brix menu is two entries**: My transactions, Redeem a code. Both
were already their own pages. The quests dot on the balance went with
it: it counted something on a page that no longer exists.

**Leaderboards are their own entry in the top bar**, left of the Brix
amount, and they carry **your rank, rotating**. `person_places`
already returned every board and your place on it, so this is one call
and a timer: five seconds a board, a 300ms fade each way, and the swap
happens while nothing is on screen. **Only boards you are actually
on** - a null place means nothing there, and "#- Catalog sales" to
somebody who has sold nothing is a bar telling them off. Board names
moved to `@/lib/boards` so the page and the bar cannot drift.

**The homepage welcome card is tall**, the avatar standing under the
greeting with room around it, from Staw's Polytoria reference.

**Brixback was rebuilt.** Staw: "the brixback is too formal, its too
boring, and too simple, i wnat something like for discord checkpoint
with the icons, the images, the background, numbers, layout,
animations, etc". Each screen is now a marked label, an enormous
number in the year's gradient, a sentence, and something framed on the
other side, with the sides alternating. Dot-halftone background,
corner arrows, a summary screen and a **share screen**.

The share card is **drawn on a canvas** from the numbers, not
photographed off the page: the same picture on every machine and no
library to turn HTML into pixels. Copy puts it on the clipboard where
the browser allows it, Save always works.

Still true, and worth repeating because a year in review is where it
gets broken: **no percentile badges, no estimates, no padding.** A
slide exists only where its number does.

### Brixback's background is in

`public/brixback/2026/background.png`, Staw's particle cloud, named by
`@/lib/brixback` like the rest. It breathes: `.kob-drift` in
`index.css`, a thirty second scale and drift, off under
`prefers-reduced-motion`. Thirty seconds because anything quicker
reads as a background that is doing something, which is the one thing
a background must not do while somebody reads numbers over it.

Two scrims over it, and they are not decoration: the cloud is
brightest through the middle, which is exactly where a sentence sits.
A radial darkening from the edges and a lift off the bottom. The
framed plates and the tally rows went to `bg-black/45` with a blur for
the same reason.

### Three pages that were one, and an avatar that stands somewhere

- **The Brix folder is gone.** Staw: "u didnt separate transactions
  from redeem a code neither u did with the leaderboards". They were
  three pages wearing one tab rail, which is one page with three views
  as far as anybody looking at it is concerned. `BrixShell` keeps the
  title and the balance and has no rail. The way between them is the
  Brix menu and the Leaderboards entry in the top bar.
- **Leaderboards went wide.** `width="wide"`, and the board rail only
  takes a column of its own from `xl`. A board is a table of fifty,
  and a table in a narrow column is names with the number that matters
  pushed off the end.
- **The avatar has a backdrop.** `PersonFigure` takes `backdrop`, and
  what it draws is `Studio`, the same sweep the profile page stands an
  avatar in. Staw: "i meant for it to be a normal avatar background
  like on the profile page (and it changes dependending of the theme
  appearance ofc)". So it follows the theme and the account's
  appearance like every other avatar backdrop, and there is no
  second, hand made panel to keep in step. Drawn inside the component,
  because the fallback headshot has to sit on it too - a backdrop that
  appears only once the portrait has rendered is a card that changes
  shape while you look at it.
- **`ThoughtOver` takes `tall`.** Its offsets are measured from the
  bottom of a square picture, which puts the bubble over the head of a
  face and over the *chest* of a whole body. `tall` puts it near the
  top, inside the panel: above it is whatever the card says next.

- **Brixback has a way in.** Staw: "now make it so we're able to access
  brixback26". The page was routed at `/brixback` and nothing pointed at
  it. Two entries now: a card on the homepage under the quests board,
  drawn out of the year's own art (`public/brixback/2026/`), and
  "Brixback" in the Brix menu in the top bar next to My transactions and
  Redeem a code. Nothing about it is gated on a date yet, so it is open
  all year. The page still needs migration `0405` to have been run, or
  it has no numbers to show.
- **Brixback was rebuilt.** Staw: "the brixback could be better cuz rn
  its a bit boring", "i want that the brixback be fullscreen instead of
  having the topbar/sidebar, footer, etc", "we also need a sound thing,
  and a close thing". What changed:
  - **It is the whole window.** `/brixback` moved out of `AppShell` in
    `App.tsx` and into a `RequireAuth` group of its own, and the room is
    `fixed inset-0`. Nothing of the site is under it. If an application
    ever opens Brixback it gets a full screen and no chrome, the same
    as the sign-in pages.
  - **A new background: `@/components/brixback/PixelWaves`.** A canvas
    about 86 cells wide, four crossing sine waves picking colours off a
    dark purple/blue/teal/green ramp, scaled up with
    `image-rendering: pixelated` and a 4x4 ordered dither between
    bands. Thirty frames a second, one `putImageData` each, and it
    draws a single frame and stops under `prefers-reduced-motion`. It
    is mountable anywhere: no provider, no router, no page.
  - **The particle picture is homepage only now.** `background.png`
    is the Brixback card on Home and is not in the room any more.
  - **`Gradient` has a white stroke.** Staw: "when its a text with the
    gradient add it a white stroke around it". Two stacked copies, the
    one underneath stroked with no fill, because
    `-webkit-text-stroke` on a `background-clip: text` span paints
    inside the clip and eats the colour. Worth copying if the
    applications ever draw the year's gradient type.
  - **Numbers count up** over about 1.4 seconds, screens come in from
    alternating sides, and the summary is the Checkpoint shape: a
    portrait card of the person's own avatar beside the facts.
- **The homepage welcome card is a column on a phone too.** It was a
  row there with the figure at `w-full` beside the greeting, so the
  figure took the whole width and "Good morning" went down the edge
  one letter per line. Staw saw it. Same column everywhere now, with
  the figure at `17rem` on a phone.
- **`PersonFigure`'s picture no longer overflows a short panel.** The
  picture was a grid item with `h-full`, which resolves to auto
  against a content-sized track, so in a panel shorter than it was
  wide the feet were cut off. It is laid over the backdrop and
  centred with flex instead.
- **Leaderboards has a door on a phone.** The rank chip beside the
  Brix is hidden below `sm`, and nothing else pointed at
  `/leaderboards`, so on a phone the page was unreachable. `nav.ts`
  gained `chromeNav` and the drawer draws it under `lg:hidden`.
- **Brixback hands over two cards now.** Staw: "i want 2, like on
  discord, one portrait and one landscape ... and the avatar will be
  on the landscape one". `drawCard(canvas, it, shape, avatar)` draws
  1600x840 and 900x1250 on a canvas: a dark room with the year's
  colours in two corners, a dot halftone, a thin frame with corner
  brackets, a white BRIXBACK plate across the bottom corner, and a row
  per fact with its own Font Awesome glyph on a gradient tile. The
  wide one carries a pale panel with the person's flat avatar, the K
  on a dark tile and the year down the edge; the tall one is the
  numbers only. The share screen shows both and you pick one before
  copying or saving.
- **`summaryFacts` returns objects now**, `{ label, value, icon }`
  rather than a pair, and the on-screen summary draws the same icons.
- **Staw's Brixback GIFs are in.** `kobblon-brixback-2026-logo.gif`
  and `-decor.gif` moved from the repository root into
  `public/brixback/2026/` as `logo.gif` and `decor.gif`, and
  `@/lib/brixback` exports them as `brixback.logo` and
  `brixback.decor`. The moving wordmark opens the thing and heads the
  first screen; the moving Brix is what sits in the plates beside the
  numbers.
- **The background rides the music.** An `AnalyserNode` on the theme
  track, the bottom third of the spectrum averaged once a frame into
  a ref, and `PixelWaves` takes that as `energy` and swells on a beat.
  The graph connects through to `destination`, which is not optional:
  `createMediaElementSource` takes the sound out of the element, so
  without it the page goes silent while the analyser cheerfully
  reports music nobody can hear. Everything about it degrades to
  nought: no `AudioContext`, a refusal, a cross-origin file, and the
  field runs exactly as it does in silence.

### Folders in the Library, and Brixback saving into one

Migration `0406_media_lives_in_folders.sql`. **Staw has not run this
one yet at the time of writing.** Everything below is live on the
website the moment he does.

New table `public.media_folders`: `id`, `owner_id`, `name`, `auto`,
`created_at`, with a unique index on `(owner_id, lower(name))`. Row
level security plus `select` to `authenticated` for the owner's own
rows, and grants in the same file as the table. Writing is through
functions only, because the rule "this one may not be renamed" is not
a thing a policy can hold.

`screenshots.folder_id` and `clips.folder_id` are new, both
`references media_folders(id) on delete set null`. **Deleting a folder
never deletes media.** The rows go back to no folder.

New functions, all `security definer`, all granted to `authenticated`
only:

- `my_media_folders()` - `id, name, auto, created_at, items`, the
  caller's own, `auto` first then by name. `items` counts both tables
  and skips removed rows.
- `make_media_folder(folder_name text)` - refuses a blank name, over
  40 characters, a duplicate ignoring case, and a 41st folder. Never
  makes an `auto` one.
- `rename_media_folder(which uuid, folder_name text)` - refuses
  somebody else's, an `auto` one, and a name already taken.
- `remove_media_folder(which uuid)` - refuses somebody else's and an
  `auto` one.
- `put_media_in_folder(kind text, which uuid, folder uuid)` - `kind`
  is `'clip'` or `'shot'`, `folder` null takes it out. Checks the
  media is the caller's **and** the folder is the caller's.
- `kept_media_folder(folder_name text)` - the platform's own folder,
  made on first use. The name is checked against a list in the
  function, currently `'Brixbacks'` and nothing else, so an account
  cannot mint an unremovable folder of its own. If the person already
  made a folder of that name by hand, that one becomes the kept one
  rather than a second folder appearing beside it.

**`my_media` was dropped and recreated again**, now with `folder_id`
and `folder_name` on the end. Same shape otherwise. Anything reading
its columns positionally needs the two new ones.

API: `MediaFolder`, `myMediaFolders`, `makeMediaFolder`,
`renameMediaFolder`, `removeMediaFolder`, `putMediaInFolder`,
`keptMediaFolder`, and `Media` gained optional `folder_id` /
`folder_name`.

Also `keepMyPicture(file, caption, folder)`: uploads a Blob the
website itself drew into the `screens` bucket under the account's own
folder, calls `keep_screenshot` with no World, then files it. It keeps
the picture **private**. Publishing is a separate press from the
Library, like any other picture. This is what Brixback's new "Keep it
in my Library" button uses, and it is there for the applications too:
anything that makes a picture on the client can keep it the same way.

On the website: a folder bar over the Library's media grid
(`@/components/media/Folders`) with New folder, Rename and Delete, and
`MediaGallery` takes an optional `folders` prop that adds "Put in a
folder" under each of your own. Without that prop nothing about
folders is drawn, so a profile wall is unchanged.

Checked against a focused harness, applied twice, under two identities
and signed out: duplicate name ignoring case refused, blank refused,
`auto` rename refused, `auto` delete refused, a stranger renaming,
deleting or filing refused, a folder's deletion leaving its picture in
place with no folder, and every write refused with no session.
