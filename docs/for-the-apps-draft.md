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

Nothing yet. Round 548 took the last one.

## Flicks, properly furnished

Migrations **0398** and **0399**. Staw's list after seeing the first cut.

### ROUTER BUG, and it is yours too

**`Linkify` used `<Link>`, so `RichText` has not been mountable without
a router since links went site-wide.** A Kobblon address typed into a
chat - `kobblon.com/worlds/1069` - would have thrown
`Cannot destructure property 'basename'` and taken your panel blank.
Round 548 told you to mount `RichText`. That was wrong and this is the
correction.

It now asks `useInRouterContext()`, which answers false rather than
throwing: the website keeps its in-page navigation, everywhere else gets
an ordinary anchor to the same place. **If you have already copied
`Linkify`, copy it again.**

Found by mounting `RichText` on a bare page under `tools/site/`, which is
the whole reason those pages exist. The fourth time this project has put
a `<Link>` somewhere that has no router.

### A flick has a number

`FLK-12`, off the same sequence as everything else with a page. Staw: "i
want that each flick has its own ID, like what we did for items".
`flickTag` and `flickNumber` are in `@/lib/kinds` beside `worldTag` and
`outfitTag`. `/flicks/FLK-12`, `/flicks/12` and `/flicks/<uuid>` all
land - `oneFlick` takes whichever.

`flick_rows` gained a `number` parameter and two more columns: `talk`
(how many comments) and the owner's avatar. It is **dropped and
recreated**, not replaced, because `create or replace` cannot change OUT
parameters - the note 0395 left for this day.

### Comments

`flick_comments`, one level, same reasoning as a wall post's replies.
`comment_on_flick`, `remove_flick_comment` (the author, the flick's
owner, or a moderator), `flick_talk(which)` which is **granted to anon**
because a flick's link is a link somebody sends a friend and the talk
under it is part of what they were sent.

The count rides on `flick_rows` rather than being asked per flick.

### Not interested

`flick_hidden` + `hide_flick(which, hidden)`. **A row, unlike the feed's
`seen` list**, and the difference is what each is for: `seen` says "you
have had this one this time" and may be forgotten on a reload, this says
"do not show me this again", and a preference that forgets itself is not
a preference.

A hidden flick **still opens by link or by number**. Hiding it in the
feed is not the same as making it unreachable, or a friend sending you
one gets a blank page and no way to know why.

### Editing

`edit_flick(which, caption, audio)` - the owner only. **The caption and
the track, never what is in it.** Changing the pictures after people have
reacted and talked under it turns their words into a reply to something
they never saw, which is the same reason a forum post keeps its
attachments. The card says so rather than leaving somebody hunting for
the control.

Worth passing on: the first version wrote
`set caption = nullif(btrim(caption), '')` and got "column reference
caption is ambiguous" - plpgsql cannot tell the parameter from the
column. It showed up as **the ownership test passing on the wrong
error**. A refusal is only tested when you have read the reason it gave.

### Sharing sends a link, and the link draws itself

Staw: share "can copy link but also send it directly to a user youve
friended, like on tiktok ... it sends the link of it, and the link gets
embeded for an image/video".

**Nothing new travels between accounts.** The conversation carries the
same text anybody could have typed, and `RichText` turns a line that is
nothing but a flick's address into the flick - the rule a sticker and a
GIF already obey.

- `flickIn(text)` in `@/lib/flickLinks` returns the **number**, never the
  address. A card built from the address in the message would only work
  where it was typed, which is the mistake 0316 exists to avoid. You
  resolve the number with your own addresses.
- `FlickEmbed` takes `number` and a `fallback`, and draws the fallback
  while asking and for good if the flick is gone. It uses a plain
  `<a href>`, not a `<Link>`.
- Friends only in the send list, which is what he asked for and also the
  only list that makes sense: a send box over everybody is a way to put a
  link in a stranger's inbox.

### The furniture

Staw's order exactly: "on the side we have, in order: reactions,
comments, share ... then ontop of the thing you have audio and more
button".

- **"by [username][badges]", always.** `NameMarks` asks about the account
  by id and username rather than being told what to draw, so the marks
  cannot go stale on a row.
- **The track is pressable** and goes to the asset's page in the Creator
  Hub, which is where its maker is credited.
- **The audio button is a level, not a switch** - "audio can just lower ur
  audio & mute it" - and the level is for the whole column, because
  somebody who turned it up wants it up for the next one.
- **More**: not interested, report, edit (owner), take down (owner), and
  take down for a **superadmin** on somebody else's. A moderator can
  still act on a report in the console; this is the button on the thing
  itself.
- **`Tab` gained `ours?: KobIcon`**, so a tab can wear one of Staw's marks
  the way a nav slot already can. Flicks uses it on both new tabs.

### A Flicks tab on the homepage and on profiles

`FlickShelf` is a grid of stills, and **every tile is a link to
`/flicks/FLK-12`** - the column is where a flick is watched, with its
sound and its comments and the next one underneath, and a second smaller
player on a profile would be two things to build and two to keep right.

### Nothing here stops anybody saving a picture

`user-select`, a blocked right click, `draggable={false}` and
`controlsList="nodownload"` are **a deterrent**. They stop the accidental
drag and the idle right click and they do nothing against a screenshot or
the network tab. The files are in a public bucket because a feed cannot
work any other way. Staw asked for the deterrent; this is the deterrent,
and the code says so where somebody would otherwise assume more.

### Three corrections

- **The sound starts on.** Staw: "the sound is turned on by default". The
  level is 0.7 rather than 0. Worth knowing and not something a page can
  override: a browser will not make a noise before the person has
  touched it, so the first track may stay silent until the first press
  however this is set. The attempt is made and the refusal swallowed, so
  the sound arrives on the first interaction rather than erroring.
- **The Shop tab no longer carries "To build with".** Staw: "this thing
  is only in 'Creations' tab". Right twice over - a shop is what
  somebody sells to wear and a portfolio is Creations, which already
  shows it. On a Community's page it was worse than a category in the
  wrong place: the page draws its own "Made by" shelf of the same list
  underneath, so it was the same things twice on one screen. The query
  went with the section.
- The profile's **Flicks tab sits between Wall and Creations**, which is
  where it already was.

### One volume control

Staw, on the one I had written for Flicks: "we already have a sound
thing design (literally the one we use for audios in the creator
marketplace, also put it on the left side of it". Right - a second idea
of what a volume slider looks like is how a design system stops being
one.

`@/components/ui/Volume` holds it now. `VOLUME_SLIDER` and
`VOLUME_BUTTON` are the classes, and `Volume` is the whole control for a
caller whose loudness is one number, with `sliderFirst` for the slider
on the left. `MediaPlayer` uses the two classes; Flicks uses the
component.

**The look is shared and the behaviour is not**, deliberately.
`MediaPlayer` keeps its volume and its mute apart on purpose - they were
once one value owned by two components, which muted an ambient clip and
unmuted it a moment later, and the comment on that function is the scar.
Moving its logic in to save a few lines would be putting that back.

### The buttons are a tab off the side of the flick

Staw drew it: a panel coming out of the flick's right edge, the same
idea as `Pen`'s lid turned ninety degrees, and "i want u to get new
buttons cuz they look ugly the actual ones".

The rules that took four goes to get right on `Pen` apply here
unchanged, which is the point of having got them right once: **drawn
behind, tucked deep under the edge, square where it meets and round
where it does not, and the thing in front has to be opaque.** Twenty
pixels of overlap, given back as padding. `ink-line` is the lid's fill
on `Pen` and the tab's fill here, so the two read as the same piece of
furniture.

Two things that cost a round each and are worth passing on:

- **The frame had to go.** The column had its own rounded border around
  the pair, and a tab cannot read as coming out of an edge when there is
  a box drawn around both. The flick itself carries the border now.
- **`overflow-y-auto` forces the other axis to hide**, so the tab cannot
  actually overhang the scroller. It sticks out of the *card*, with the
  column made wide enough to hold the difference.

The marks are Staw's own - `chatbubble` and `send` from
`public/icons/ui`, which already mean those two things everywhere else -
and they sit bare on the tab rather than each on its own disc. A filled
circle on a filled panel is two surfaces where there is one thing.

### The sound would not start, and why

Staw: "theres a bug that when u arrive on flicks even tho the sound isnt
muted the audios dont start".

A browser refuses to play audio until the person has interacted with the
page, and `play()` comes back as a **rejected promise rather than an
error anybody sees**. The first version swallowed it, so the page sat
silent with the volume showing full. Scrolling does not count as
interacting - Chrome wants a press or a key.

`startSound` in `@/lib/sound` is the fix, and it is the one worth
copying if the Launcher ever autoplays anything: try, and on refusal
wait for the first `pointerdown`, `keydown` or `touchstart` and go then.
It hands back a cancel that both pauses what started **and takes the
listener off** - without that, an audio element nobody can see any more
starts playing on the next click anywhere, which is the second trap in
`CLAUDE.md` wearing a different coat.

### The volume slider was Chrome-only, and nobody had looked in Firefox

Staw, on Firefox: "i cant see the blue dot for the sound its ugly white
thingy".

It was `appearance-none` with `accent-color`, **which is a
contradiction**: the first throws the native widget away and the second
only colours a native widget. Chrome happened to keep painting one and
Firefox did not, so the same class was Kobblon blue here and a bare
white circle there. The class has been on the marketplace player all
along, so that one was wrong too.

`kob-volume` in `index.css` draws both halves by hand now -
`::-webkit-slider-thumb`, `::-moz-range-thumb`, a cleared
`::-moz-range-track`, and the filled part as a gradient driven by a
`--at` custom property the component writes. **Nothing depends on
`accent-color` any more**, so there is no browser left to disagree.
Anything using `VOLUME_SLIDER` must set `--at`; `volumeAt(level)` is
exported beside it.

Said plainly: **this was checked in Chromium only.** Firefox is not
installed in my environment. The reason to expect it right is that the
one property the two browsers disagreed about is gone, not that I
watched it work.

### The sound control is on the left

Staw: "i asked for the sound button to be on the left duh". I had read
"put it on the left side of it" as the slider going left of the
speaker; he meant the control going left on the flick. The top row is
the sound on the left, the World's name after it, and More on the right.
The speaker leads the slider, which is what the marketplace player has
always done.

### `react` never knew about flicks (migration 0400)

0395 added `'flick'` to the `reactions` table's check constraint and
stopped there, so **the column would hold one and the only function that
writes it refused to**: "You can react to a post, a World or a clip."
Staw found it from the feed - "the reaction thing doesnt work properly"
- which is exactly what it looks like from outside, because the button
is there and the refusal is a toast.

The lesson is the one 0376 is named after and it keeps costing rounds:
**a kind of thing is not added until every list that decides what a kind
may be has it.** A constraint and a function are two such lists, and
adding a kind to one of them is adding it to none. 0400 has a check at
the bottom that makes the two answer for each other.

Worth knowing if you ever call it: **`react` toggles by taking the same
face again.** Passing `null` to remove one is refused with "That is not
one of the faces". My first version did exactly that, so a heart could
go on and never come off.

### The flick furniture, after Staw looked at it

"what did i mean by 'i hate the buttons' i didnt talk about the icons, i
talked about the design! not uniformized, ugly, not made for this".

- **Three buttons, one design.** The rail used to be the platform's
  reaction tray - which draws its own pills - beside two bare marks:
  three designs in a column of three buttons. It is one heart, one
  comment mark and one share mark now, same size, same colour, a number
  under each, nothing behind any of them.
- **Double press the picture and it gets a heart.** `heart` is the
  default face. The heart is drawn over the picture for a moment, and a
  second double press leaves it on rather than undoing it.
- **The text is inside the flick** - caption, byline and track on a
  scrim over the bottom of the picture, not under the card. "i want the
  text and stuff to be inside of the flick".
- **The number is not on show.** "Copy FLK-1474" is in the More menu
  instead.
- **The share mark is the path Staw handed over**, inline in
  `ShareMark.tsx` rather than a PNG in the icon folder - a stock mark
  that happens to be right does not need to be a file anybody ships.
- **The comments open out of the flick**, sliding up inside the card
  over the picture, with the platform's `Pen` and its sticker, GIF and
  emoji pickers. A comment goes through `RichText`, so a sticker is a
  sticker.
- **The card is centred and bigger**, and the column gives the tab's
  width back on the left so the *card* is centred rather than the
  card-and-tab pair.
- **No scrollbar**, `kob-scroll-none`, which is the house class for
  exactly that.
- **The chat embed is smaller**: 150px rather than 240. It filled the
  dock the way GIFs did before Staw asked for those smaller.
- **One page, not two.** `/flicks/:id` was always the feed opened on
  one; posting now lands on `/flicks` with the new one at the top, so
  there is no second screen to keep looking like the first.

### Three on the Flicks tabs

- **A profile's Flicks tab shows only their flicks now.** It was drawing
  About's content underneath - what they are wearing, their friends,
  their Communities - because the list of tabs that are *not* About is
  written out by name and a new tab is not in it by default. **Staw
  crossed this exact thing out in red when the Wall tab did it**, and
  adding Flicks made the same hole again. A tab showing another tab's
  content under its own is not a tab.
- **The homepage's Flicks tab is the feed, not your own.** "for the
  homepage tab it should be ur feed recommended flicks, not only yours".
  `FlickShelf`'s `ownerId` is optional now: with one it is that person's
  lot, without one it is what is going around. A card on the homepage
  showing you your own work has nothing in it to find.
- **A blue dot when something new has gone up**, the same mechanism the
  Community tab uses: the newest flick's time against the last time you
  opened the tab, kept per account in this browser. Its own key, because
  two tabs read at different times and one mark for both clears a tab
  nobody opened. `newestFlickAt()` reads the table directly - `flick_rows`
  shuffles for the feed and a shuffle has no newest - and leaves your own
  out, because a dot telling you that you posted something is a dot about
  nothing.

### The comments sit beside the flick

Staw drew it: "VIDEO | COMMENTS", the card off the flick's right edge
with the grey button tab under it.

It was a popover lifting out of the tab first, the way `Pen`'s pickers
do, and that was wrong for one reason: it covered the thing people were
commenting on. So the card is **in the flow** now, a sibling of the
flick, and the row it sits in is `w-fit` and centred - with the
comments shut that is the flick and its tab, so the flick is in the
middle; with them open the pair is centred together and the flick
slides left.

In the flow rather than absolutely placed also means it cannot be
clipped: the column scrolls, `overflow-y-auto` hides the other axis,
and a card hanging off the side of it would simply not be there.

The tab stays `ink-line`, the same grey as `Pen`'s lid.

**One bug worth passing on, because it is invisible and the fix reads
like nothing:** the tab had `z-0` so it would sit behind the flick. A
positioned element with a z-index **starts a stacking context**, so the
card inside it could ask for `z-30` and still be painted under the
flick's `z-10`. It opened, correctly, every time, and could not be seen.

`z-auto` on the tab is the fix: it still loses to the card's `z-10`,
which is all "behind" ever needed, and its children are free to come out
over everything. If a panel of yours opens into nothing, look at what
the parent's z-index is doing before looking at the panel.

The card is also capped shorter than the room above the tab, because
`overflow-y-auto` on the column clips and nothing inside can ask it not
to.

### All twelve faces, with the heart as the default

Staw: "i still want all reactions (but the heart is the default one)".

So the rail's reaction is both: **a press leaves a heart, a hold opens
the twelve**. A tray that is the only way in makes the common thing two
presses; a heart that is the only thing makes the other eleven
unreachable. The hold is the way to the rest, never the only way to
anything - and a right click does the same, for a mouse.

The button wears whichever face you left, in its own colour, and the
tray is the platform's faces at the platform's colours. A double press
on the picture is still the heart.

### It was not centred, and the reason is worth knowing

The column was `88vh`, which **ignores the page's own header and
padding above it**. So it was taller than the room it had, the window
scrolled, and the flick sat with its top cut off and its byline under
the fold.

`calc(100dvh - 13rem)` with a floor and a ceiling is the fix. `dvh`
rather than `vh` on purpose: on a phone `vh` is the viewport with the
browser's chrome *hidden*, so a `vh` height is wrong exactly while the
address bar is showing, which is most of the time.

### Three bugs in the feed

- **The heart stayed on the picture.** The count a double press bumps
  only ever went up, so the heart animated once and then sat there for
  good. It is put back to zero on a timer now. Staw: "heart anim stays
  stuck".
- **Every flick's track played at once.** Each screen started its own
  audio the moment it was built, so a column of eight was eight signed
  addresses and eight tracks going together. An `IntersectionObserver`
  decides which flick is on screen and **only that one fetches or
  plays**. This is the second trap in `CLAUDE.md` in a new coat: there
  was no guard at all, and the thing that should have invalidated it -
  being scrolled past - was not an event anything watched.
- **The address follows the scroll.** "when u go to the flick page
  itself its just the flick's own page and when u scroll its another
  flick page". Scrolling to a flick puts its number in the bar.
  `replaceState`, not a navigation: one history entry per flick would
  make the back button mean "the one before", and somebody who scrolled
  past thirty would press it thirty times to leave. Done on
  `window.history` rather than through the router, because a router
  navigation re-runs the page's effects and the feed would reload under
  the person's thumb.

**What is still not fixed, because it cannot be:** arriving on a flick's
link and hearing nothing until you click. A browser will not let a page
make a noise before the person has interacted with it, and following a
link from somewhere else does not count. `startSound` starts the track
on the first press *anywhere* on the page rather than a press on the
flick, which is as close as this gets. Chrome relaxes it for sites
somebody uses a lot, on its own and not on our say-so.

### Five on the flick comments and the rail

- **The comment box is the wall's box.** Staw: "this textbox from the
  comments is not the same design we used for the posts ones". It was a
  bare input with a bare arrow; it is the same `Pen`, the same textarea
  with the resize grip, and the same filled send button the wall has.
- **The comments card is tucked under the flick's edge**, the way the
  button tab is - pulled twenty pixels left, square on that side, round
  on the other, the padding giving the twenty back. "make it so the
  comments card feels like its connected to the flick".
- **The pickers open in the list's place**, not floating. `Pen`'s card
  lifts out and lands over whatever is above, which is right on a page
  and wrong in a card this size: there is nothing above but the
  comments, and it ended up half over the flick and half off the
  screen. While a picker is open it *is* the panel, the way a keyboard
  is on a phone.
- **The rail wears the add-a-reaction mark when you have left none**,
  and pressing it opens all twelve. A heart on the button was saying
  the heart is the only one there is. Pressing again when you have one
  takes it back. **Double-pressing the picture is still the heart** -
  that is where the heart being the default lives.
- **Your stickers are in the Library**, under a Stickers shelf: Yours
  and Kept, the same two the picker's rail holds. A picker is for
  reaching for one; this is where you drop one of your own or let go of
  one you kept.

### Media: the words, and the two places one can go

Staw relayed to me what he told you about media: "what u call clips, we
should call them media, and what u call screenshot, its pictures, and
what u call videos, its clips", and that from the Library you can open
one and publish it - to your wall, to a World's page, to a community,
as an attachment on a post, or to Flicks.

**The website already uses those three words** where a person reads
them: the Library shelf is Media, a video is a Clip, a still is a
picture. One placeholder on the forum said "Screenshots help" and now
says "Pictures help". The column names under them are still
`screenshots` and `clips` and are staying that way - renaming a table
to match a word is a migration that changes nothing anybody sees, and
`Media` is already the shape both of them come back as.

**Two of the publish routes were missing and are in now**, on the media
itself rather than in a composer somebody has to go and find:

- **Post on your wall** - writes an ordinary wall post with the media
  attached, the same row the composer writes, so everything that reads
  a wall already understands it.
- **Put it in Flicks** - opens the publish card with that one already
  picked.

Publishing to the World it was taken in was already the button beside
them. A community post and using one as an attachment both already
exist from the composer end.
