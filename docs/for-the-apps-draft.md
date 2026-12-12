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
