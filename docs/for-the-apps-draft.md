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

Staw's list, in the order I am taking it. Shipped items are marked; they
are shipped to the website, not yet sent to the other session.

1. **The composer and the pickers.** SHIPPED to the website.
   - `src/components/ui/Pen.tsx`: one shape for everything anybody writes
     in. It is the folder tab the rest of Kobblon already uses, turned into
     a composer: a lid carrying the pickers, its stroke on three sides, and
     the field under it with the same two pixel `ink-line` stroke
     everything else on the site wears. The pickers have nothing behind
     them; the send button sits inside the field at the right.
     Two wrong turns before this one, both mine: outlined chips floating
     over a bordered field (three objects, not one), then a thick grey
     slab, which was me reading the fill of Staw's mock-up as a border and
     then using the mock-up's greys instead of the house surfaces.
   - `PenTab` presses on mousedown with the default prevented, because the
     box must keep the caret.
   - New icon `sticker` in `public/icons/ui`: Staw's peeling square with a
     face. The sticker button used to wear the first sticker in the table.
   - `send` in `public/icons/ui` is a new drawing: the sharp arrowhead from
     Staw's sketch, replacing the older one. Same name, so every
     `<Glyph icon={faPaperPlane}>` on both sides picks it up.
   - A picker opens as a **card floating over the page**, lifted out of
     the tab it belongs to with a notch pointing back at it, rather than a
     block that opens underneath and shoves the page down. Staw: "i
     rEALlY REALLY REALLYY dont like how the emoji & sticker pickers
     appear for posts". It is `Pen`'s `card` prop, so anything built on
     `Pen` gets it.
   - `src/components/chat/PickerRail.tsx`: the categories down the side of
     a picker card, as pictures. Used by all three cards - emoji (nine
     category faces, which jump the list), GIFs (nine moods) and stickers
     (each set wearing one of its own). The horizontal strips of words are
     gone. Staw: "i dont want a horizontal scrOlLING bar with TEXT i want a
     vertical ICON categories", then "i want the same category thing design
     for gifs & stickers".
   - The lid is filled with the stroke's own colour, so it reads as a
     solid tab rather than an outline with a hole in it. The field centres
     what is written in it, keeps all four corners rounded, and starts a
     **the lid's left edge and the box's left edge are the same line**.
     They are not stepped apart; I had them offset twice before Staw
     coloured the lid in on his mock-up to point at it.
   - The lid is drawn **behind** the box, with no bottom edge of its own,
     and tall enough that the box covers a good chunk of it. Two pixels of
     overlap left a notch at the corner; a dozen cannot. The box's top
     left corner is square and the other three are round, because a curve
     there pulls away from the lid's straight left edge and leaves a gap
     beside it that no overlap can close. The box's fill is `ink-raised`:
     the same colour to look at as the `ink/40` it had, and solid, which
     the deep overlap needs. The other
     way round - lid in front, bottom open - leaves a stub of stroke
     hanging past the box's rounded corner. The box keeps the fill it
     always had.
   - **`WritingBox` no longer pads itself.** The shape it sits in does.
     Two paddings put the first letter a thumb's width in from the edge.
     This one matters to you: if the Workspace mounts `WritingBox`, give
     it a padded container or the writing now starts flush against the
     edge.
   - Both pieces wear the brand edge together while somebody is writing,
     in the chat window as well as on the wall. Full `brand`, not a faded
     one: "the stroke must be the brand blue colour not a randome hue".
   - The wall box keeps its drag handle.
   - On it now: the chat composer and the Community wall (which gained an
     emoji card, landing the emoji at the caret rather than on the end).
     The forum composer keeps its own full width mark bar, since that is a
     row of mark buttons and not three pickers, but it wears the same lid
     and the same stroke.
   - `tools/site/pen-preview.html` mounts it bare.
   - Not done yet: the sticker card, and moving the wall, announcement,
     media wall and forum boxes onto `Pen`.

2. **Badges and gamepasses.** BUILT, waiting on Staw to apply
   `0383_a_badge_and_a_pass_are_things_with_pages.sql`.

   - **An emblem is required.** `make_world_badge` and `make_world_pass`
     refuse a null or blank picture, and the dialog in Create asks for one
     before it will submit. Not retroactive: the ones made before this
     keep their grey square until somebody edits them.
   - **Each has its own page**, at `/badge/:tag` and `/pass/:tag`, where
     `tag` is the same `content_id` a script awards or checks it by. One
     number, one page, one thing to paste. New readers `badge_page(tag)`
     and `pass_page(tag)` hand back the thing, its World, that World's
     owner, how many hold it, and whether the person asking does.
   - **`buy_pass(pass uuid)`.** Brix move with `move_pixels` both ways,
     the holder row is written, and the refusals are the database's:
     signed in, not a guest, on sale, not already held, not your own
     World's, affordable. A free pass is still allowed and moves nothing.
   - **`shown` on `world_badge_awards`, `pass_holders` and
     `badge_awards`**, with `show_world_badge`, `show_space_badge` and
     `show_pass`. Taking a badge off your profile does not take it off
     your account: the pass still opens what it opens and the badge still
     counts. `earned_world_badges` and `passes_held` filter it, and show
     the hidden ones to the owner alone.
   - `earned_world_badges` **changed shape**: it now returns `content_id`
     and `shown` as well. If the Workspace reads it, that is a new column
     list, not a breaking one.
   - Profile tiles link to the badge or pass rather than to the World, and
     a Gamepasses box joins Badges on a profile.

   Checked against a real Postgres, applied twice, with the refusals
   proved under two identities: no emblem, owner buying their own, buying
   twice, buying with 1 Brix in the bank, and a stranger trying to hide
   somebody else's pass. Money moved 75/25 on a 25 Brix pass.

3. **The buy page** for Brix and Klub. BUILT, website only.

   - `src/components/money/BuyScreen.tsx`: one screen for buying anything.
     The two are **centred as a pair** rather than stretched across the
     page - a narrow card on the left with everything else filling the
     rest is not a centred screen, which Staw had to say twice.
     You on the left, the thing on the right, "Buy for myself" / "Buy as a
     gift" tabs, what you will get spelled out, the amount due, and the
     button under it. Gifting is drawn and switched off, because nothing
     sends anybody anything yet.
   - Klub's pay page is on it, keeping both its ways to pay: card
     (paused) and Brix (real).
   - **The Brix shop is not routed.** Staw: "disable the buy brix page we
     cant buy any yet so hide this page from everyone". `BrixShop` and
     `src/lib/brixPacks.ts` stay in the repository with their real prices
     for the day there is a processor; nothing links to them and no route
     reaches them. Do not add one to the Workspace either.
   - It was: `/brix/buy`, a shelf of six piles of Brix, and
     `/brix/buy/:pack` for one of them. The piles live in `src/lib/brixPacks.ts` rather than
     a table, because nothing but these two pages reads them until there
     is a processor. **No card payments exist**, so the button is drawn
     and switched off with a line saying so. Prices and amounts are real;
     the till is not open.
   - A "Get Brix" tab joins the Brix rail.

   Also from the same batch, both website only:

   - **A gamepass can be bought from the World's Store tab itself**, not
     only from its page. Staw: "u should be able to buy gamepasses from
     its store itself too". The tile shows Buy, or "Yours" for one you
     hold, or "Off sale". The refusals are still all the database's.
   - **The three dot menu** is on a badge and gamepass page: copy link,
     edit (its World's owner only), see the World, report, and remove from
     / put back on my profile when you have it. A badge and a pass have no
     report target of their own, so a report about one is filed against
     the World that hands it out, with the thing's name and number on it.

   - **One buy button and one buy card, everywhere.** Staw: "it should be
     the same button used for catalog items and then same one also used in
     the item page of the gamepass", and the new rule: "for everything you
     buy around the platform there should always be a 'buy [item]?' card,
     like for the catalog items". So a gamepass now uses `BuyButton` and
     `BuyDialog` on both the World's Store tile and its own page, with the
     price, your balance and what it leaves. Both are in
     `docs/compact.md` as the rule. **If the Workspace ever spends Brix,
     it asks on `BuyDialog` first.**
   - **Badges and gamepasses can be edited** (migration 0384, needs
     applying). `edit_world_badge` and `edit_world_pass` take an emblem
     now, and the old four and five argument versions are dropped: left
     beside the new ones, every call was ambiguous ("function
     public.edit_world_pass(uuid, unknown) is not unique"). New:
     `drop_world_badge` and `drop_world_pass`, which refuse once anybody
     has earned or bought the thing. Take it off sale or switch it off
     instead. The Create panel lists them with Edit and a bin, and the
     form is the same one that makes them with the fields filled in.

   - **"Remove from my inventory" on a Catalog item** (migration 0385,
     needs applying). `drop_owned_item(item uuid)`: a real delete, not a
     hide, because an avatar item is a thing you have rather than a thing
     you wear on a profile. No refund, and the card says so. It comes off
     the body and out of your favourites in the same statement, so a worn
     row can never point at something you no longer own. Refused for
     something you do not have, and for your own creation - taking that
     down is a different act with different consequences for whoever
     bought it.
   - A **Creator marketplace asset already had this** since 0030, as
     `drop_from_inventory`, and keeps it. I had written a second function
     doing the same job before finding it; one function per job.

4. **Klub Kobblon's cards**: design kept, tiles like the reference, sitting
   slightly over the banner. NOT STARTED.

5. **The wall.** FIRST HALF BUILT, needs migration 0386.

   - `wall_posts`: whose wall, who wrote it, an optional parent (one level
     of replies: a reply to a reply is a thread, and a thread on a wall is
     a forum, which this platform has), the body, `pinned`, and one piece
     of library media by id.
   - `post_to_wall`, `remove_wall_post` (author, wall owner or a
     moderator), `pin_wall_post` (the wall's owner, one at a time, never a
     reply).
   - **The mention rule is the server's.** `profiles.mention_policy`
     (`everyone` / `friends` / `nobody`, default everyone) and
     `may_mention(speaker, subject)`. `post_to_wall` reads every `@name`
     out of the body and refuses the whole post if one of them does not
     want to be named by you. Hiding the pill would still have sent the
     words. The switch is in Settings, under Privacy.
   - Readers: `wall_of(target)`, `wall_replies(post)`, `wall_feed()`. The
     feed is people you follow, your friends and yourself, including what
     they wrote on other people's walls, with whose wall it was.
   - Media is **joined, not copied**: a clip taken down vanishes from the
     post with it rather than leaving a dead frame, and the World it was
     taken in comes with it, because Staw asked that it always say so.
   - **Reactions, not likes.** `wall_post` is a new target type on the
     `reactions` table and in `react`. Worth knowing why that was nearly
     a disaster: `react` was first written in 0237 and rewritten in 0362
     for three faces each, and I started from 0237 - the old body has one
     face per person and an `on conflict` on a key the table no longer
     has, so applying it would have quietly undone three faces each.
     **Always start from the last version of a function, not the first.**
   - `Wall` in `src/components/social/Wall.tsx`: the composer is a `Pen`
     with emoji and a drawer of your own library, and each post card has
     reactions, replies, pin and take down.
   - On the website: a **Wall tab** on every profile, and the **feed on
     the homepage** under the shelves.

   **Not done yet on the wall**: GIFs and stickers in a post (they ride
   the body text the way chat does, but the composer does not offer them
   yet), and nothing notifies anybody about a mention.

6. **Emoji and stickers shared with the launcher.** BLOCKED: I need the
   launcher's custom emoji set and its categories. Favourites (emoji, GIFs,
   stickers) stored on the account, not on one device.

7. **Stickers, TikTok-style.** NOT STARTED. Anyone can make one, from a
   library image, an upload, something of theirs in the Creator Hub, or the
   creator marketplace. Anyone can save one they see. Favourites per
   account. Plunk's lot stay as a category. Two weeks of beta for half the
   accounts first.

8. **Real moderation**: text and image, and Kobby in real time. BLOCKED on
   `supabase functions deploy moderate`, still not run.

9. **Links are links, everywhere.** Shipped to the website. `Linkify` now
   finds bare addresses (`discord.gg/kobblon`, `www.youtube.com/@them`)
   and not only `https://` ones, strips the full stop off the end of a
   sentence, and now runs on every piece of written text the website
   shows. Staw: "for links i meant the entire website so like if its
   written a link then it should be clickable". That is: bios (profile,
   About card, hover card, forum peek), chat messages and Community wall
   posts (via `RichText`, which linkifies its plain runs), Community
   announcements and descriptions, World and item descriptions, item
   reviews, event descriptions, letters in the inbox, support tickets and
   their replies, appeals and the evidence behind them, what a moderator
   wrote on a sanction, and Kobby's answers. It still never turns
   somebody's words into markup - the text is split and the pieces are
   rendered as text and anchors, React escaping every one, and the `href`
   is built here rather than copied out of the text, which is what keeps a
   scheme of somebody else's choosing out of it. Endings are a list, not
   "any word with a dot", so "3.5" and "no.thing" stay text. Worth copying
   rather than rewriting if the Workspace ever shows a bio.

10. **The homepage, rearranged.** Website only, no schema.

   - All three cards use **`Folder`**, the folder tab with the panel
     attached under it, and not the tray. Staw: "the tab switcher isnt
     this ITS THIS cUz u put it in our design system already so use it".
     One switcher on this platform; the tray is for narrowing what a list
     shows, never for changing what a card is.
   - The **friends card is a switcher**: Friends, then Following. Same
     faces, same sorting, same See all; only the roster changes.
   - The **big card has two tabs**: **Play!** (every shelf, as before) and
     **Community** (the wall feed, in the card rather than under it).
   - A **second card** joins it: **Communities** (the ones you are in, and
     ones to join, never one you are already in) and **From the forum**
     (newest topics, minus Kobblon's own announcements - that box is for
     everybody else).

   - **A thought can go up as a wall post.** A switch in the thought
     editor, off by default and not remembered: a thought is a line you
     change four times an evening, and a switch that stayed on would turn
     that into four posts nobody asked for. The post is its own thing from
     then on, so changing the thought later does not rewrite what people
     have already replied to.

   - **See all opens a page.** `/home/all/:what` - played, saved, yours,
     busy, clips - with "Back to the homepage" on top. A shelf holds a
     dozen and slides; the page holds sixty and wraps, with the same
     tiles and the same readers. Discover still goes to Discover, as
     Staw asked.
   - **Stickers and GIFs on every post box**, under the same rule the
     chat composer carries: no list, no button. A sticker or a GIF is the
     whole post, the way it is the whole message in chat, so picking one
     posts it and leaves anything half written in the box alone. On the
     wall and the Community wall now.
   - **A wall post can be edited** (migration 0387). The author only: a
     wall's owner may take a post down, which is their wall, but
     rewriting somebody else's words under their name is a different
     thing and the server refuses it. The mention rule runs again on the
     new words, or "hello" could be edited into a mention of somebody who
     said no. `wall_of` and `wall_feed` carry `edited_at`, so a card can
     say so.
   - **Report** is on every post that is not yours. A wall post has no
     report target of its own, so it is filed against whoever wrote it
     with the post attached.
   - The **Wall tab shows only the wall**: what somebody is wearing,
     their friends, their Communities and their favourites belong to
     About, and a tab showing another tab's content under its own is not
     a tab.

   - The **Community tab shows a blue dot** when the feed has something
     newer than the last time you opened it. `Tab` gained `dot`. The
     mark is kept per account in this browser rather than on the server:
     "seen" is about this screen, and a row for it would be a write on
     every page load.

   - **Your wall, your rules** (migration 0389). `profiles.wall_policy`:
     `everyone`, `friends` or `nobody`, and **friends by default**. That
     default is the decision worth saying out loud: a wall open to the
     whole platform on the day it ships is a wall somebody else fills
     first. `nobody` is the off switch - the tab is not drawn for anybody
     but you, and the posts are kept, so turning it back on brings them
     back rather than losing them to a switch. `may_write_wall(speaker,
     owner)` is the rule, `post_to_wall` enforces it, and the page asks
     it before drawing the box. Three states, so the control is a
     `Choices` rather than a switch. In Settings, under Privacy.

   - **Mentions work on posts, not just in the rule.** The server has
     refused a mention of somebody who said no since 0386, but no page
     could tell which `@words` in a body were real accounts, so they were
     all drawn as plain text. New reader `people_named(names text[])`
     (migration 0390) answers for a whole page of posts in one call - a
     wall of thirty can hold a hundred names, and asking once per name is
     how a feed starts to crawl. `RichText` then draws the real ones as
     pills. Typing `@` in a wall box offers your friends and the people
     you follow, filtered as you type, and picking one writes the name
     in. Not everybody on Kobblon: that is a search box nobody asked for,
     and the server has the final say on a mention anyway.
   - **A mention is clickable**, through a callback rather than a link
     inside the shared component. `RichText` gained
     `wrapMention?: (username, pill) => ReactNode`: the website wraps the
     pill in a `<Link>`, the Workspace passes nothing and gets the same
     pill. **Do not put a `<Link>` in `RichText`** - it has no router over
     there, and that is the third of the three things `CLAUDE.md` says
     took a panel down. Wall posts and Community wall posts both use it.

   - **One place a post lives.** Posting from the homepage's Community
     tab writes on **your own wall**; the feed is a way of looking at
     several walls at once, not a second wall. Worth being plain about,
     because the tab looks like a place.
   - **Pinning belongs to a wall, not to the feed.** `wall_feed` never
     sorted by `pinned` - only `wall_of` does - but the feed card still
     drew the badge and offered the control, which promised something the
     list does not do. Both are gone from the feed.

   - **The header is a notch smaller**, and when no event is on it is
     replaced by a card of the **three newest forum announcements**.
     Staw: "the header, it stays the same or at least a lil smaller (if
     theres no header then replace it by a card with the latest
     announcements from the forum)". It reads the same Announcements
     board the forum does - that board has been Kobblon's news since
     round 339, and a second news source would be a second place to
     forget to write in.

## Stickers people make

Staw's item eight: stickers "tiktok style", where "anyone can make one
(library image, upload, Creator Hub thing, creator marketplace), anyone
can save one they see, favourites per account, Plunk's lot as a
category", behind "a 2 week beta for half the accounts".

Migrations **0391**, **0392** and **0393**. Apply them in that order.

### The token did not change, and that is the point

A made sticker travels as its own id: `:3f2a1b9c-7d55-4e0a-9b12-…:`.

That is already a legal token under the rule 0316 set - letters, digits
and hyphens between colons - so **neither side's parser changes**. A uuid
matches the regex you already have. Nothing in `stickerIn`, `rich.ts` or
the World chat has to learn a second shape.

What does change is the lookup, and it has to. The built-in list is nine
rows read whole; the made ones are a pile that grows for ever, so nobody
downloads all of them to draw one message. `@/lib/stickers` now holds:

- `wantMade(id)` - asks for one, batched a tick later, so a wall of
  twenty posts is one request.
- `madeHeld(id)` - what is already in hand, synchronous, because drawing
  is.
- `teachMadeLookup(fn)` - how to fetch them. `@/lib/api` calls this
  itself when it loads, so **importing `@/lib/api` anywhere in your
  bundle is all you have to do.** If your chat panel does not import it,
  a made sticker stays as the characters somebody typed.

`stickerIn(text, list)` does the rest on its own: a built-in comes back as
before, a made one comes back if it is in hand, and if it is not it asks
and tells whatever is on screen when the answer lands.

### The one line that will bite you if you skip it

**`pictureUrl` now hands back an address that is already whole.**

A built-in sticker is a path - `/stickers/plunk/smug.png` - and a made one
is a file in a bucket, which is an `https://` address. Both arrive through
the same `picture` column. If you have your own copy of `pictureUrl` that
glues `app://kobblon/` onto the front of whatever it gets, every made
sticker draws as a broken frame in the Launcher while looking perfect
here. The guard is one line:

```ts
const pictureUrl = (path: string) =>
  /^(https?:|data:|blob:)/.test(path) ? path : yourResolver(path)
```

### The beta, and why it is a function and not a constant

`betas` is a table. `in_beta(name)` and `beta_state(name)` answer for the
signed-in account, and **all three windows must ask it** rather than
working the half out themselves. A half picked inside a bundle is a
different half in every bundle, and a person with stickers on one screen
and not the other reads that as a broken build.

The split is `md5(account id : beta name)`, so it is stable, needs no
list, and the second beta picks a different half. Staff are always in.
`stickers` is seeded at 14 days and 50 per cent; Staw can extend it or
open it to everybody with one `update` and no build on either side.

`beta_state` also returns `running` and `ends_at`, for a panel that wants
to say so out loud.

### What is in the database

Bucket `stickers`, public to read, your own folder to write.

- `make_sticker(label, path, source, source_ref) -> uuid` - the file goes
  up first, under your own folder, then this makes the row. It checks the
  path is yours: the storage policy stops you *writing* into somebody
  else's folder and does nothing to stop you *claiming* a path you never
  wrote. Refuses outside the beta. 200 each.
- `drop_sticker(id) -> path` - maker only, a real delete. Returns the
  path so the caller can take the file out too.
- `save_sticker(id)` / `unsave_sticker(id)` - both answer with the new
  count, counted off the rows rather than nudged, so a double press
  cannot drift it.
- `sticker_rows(ids uuid[])` - the lookup above. **Granted to anon**, so
  a sticker in a wall post draws for a signed-out visitor.
- `stickers_mine(n)`, `stickers_kept(n)`, `sticker_feed(seen uuid[], n)`.

All return one row shape: `id, label, path, saves, made_at, maker_id,
maker_username, maker_display_name, source, source_ref, kept, mine`.

The feed is **a shuffle of what the caller has not been shown**, not a
popularity sort, and it excludes your own. A platform a week old has no
numbers to sort by honestly, and "most saved first" means a sticker made
today is never seen and therefore never saved. `seen` is the client's
memory, passed up; there is no table of what anybody has looked at.

### The picture is always a copy

Whatever it was made from, the row points at a 512 square WebP in the
`stickers` bucket. Three of the four sources Staw named are private - a
Library picture may be unpublished, an asset lives behind a signed
address that dies in an hour - so pointing at the original would either
leak a private row to whoever the sticker was sent to or go dark later.
`source` and `source_ref` are kept as words for credit and for a
moderator, never as a dependency. A sticker outlives the screenshot it
was cut from, which is what the person who sent it expects.

### Reportable, from the first day

0393 taught four places about `sticker` in one file: `reports`,
`violations`, `report_subject` and `take_down`. Stranger-made pictures
landing in people's conversations with no button under them was never
going to ship. A takedown sets `taken_down`, the row stays, and
`sticker_rows` filters it out - so the token in every message that
carried it falls back to the characters somebody typed, exactly the way a
retired Plunk does.

`ReportTarget` in `@/lib/api` has `'sticker'` on it now.

### Components

- `StickerCard` takes a new optional `onMake`. The rail gained **Yours**
  and **Kept** above the packs, drawn only when they have something in
  them. Leave `onMake` out and there is no plus button: the card it opens
  needs the signed-in account and a `Cropper`, which your chat panel does
  not have.
- `Composer` takes a new optional `onMakeSticker` and forwards it. Same
  rule - leave it out.
- `forgetOwnStickers()` is exported from `StickerCard`. Call it after
  somebody makes one, or the two lists the picker holds for the tab are
  stale.
- `MakeSticker` (`@/components/stickers/MakeSticker`) is **not** mountable
  outside the website. It uses `useAuth` and the `Cropper`. If the
  Workspace wants one, say so and it gets the provider-free version.

### Deliberately not built

- **Nothing tells anybody their sticker was kept.** No notification on a
  save. Say if you want one and it is a row in `notifications`.
- **No page per sticker beyond the feed.** `/stickers/:id` opens the feed
  on that one, which is what a report links a moderator to. There is no
  card, no comments and no count beyond `saves`.
- **No sticker packs people can make.** One sticker at a time. Packs are
  a name and a grouping and nobody has asked for them yet.
- **No animated stickers.** The square is re-encoded through a canvas,
  which draws one frame of a GIF. An animated one would arrive as a still
  and look broken rather than refused.

### Also in this round

- The Klub plan cards have **no purple one**. Staw, twice: "its ugly the
  purple thing". The longest plan already wears Top pick and is already
  the cheapest by the month, so a second colour was the card shouting
  twice. Every card is `bg-ink-card` with a white name.
- `BuyScreen` centres the avatar and the panel **as a pair** rather than
  stretching them across the page.

## The pager is in use now

`Pages` existed in the kit and only the Forum and the style guide used
it. Staw: "we need to start using these so do that use them a bit
everywhere u can (dont put too much)". So it is on five surfaces now, and
there is one new hook behind four of them.

`usePaged(list, perPage)` (`@/hooks/usePaged`) pages a list **already in
hand**: it returns `{ slice, page, pages, go, total }` and resets to the
first page whenever the list changes. Most lists here arrive whole
because they are tens of rows, so paging them is a decision about what to
draw rather than another ask, and the total is known by definition -
which is what makes `Pages` draw the numbered row rather than the bare
one.

Where it went:

- **Library** - the Media grid and the Worlds grids, 24 a page, in the
  browser.
- **Creator Hub inventory** - 25 a page, in the browser.
- **Your uploads** - 20 a page, in the browser.
- **People** - on the server, because that one is a query against every
  account rather than a list in hand.

**`listPeople` changed shape.** It now takes `page` and returns
`{ people, more }` instead of a bare array. It asks for one row more than
it needs and drops it, which is how `more` is known without a second
query - a `count: 'exact'` with three `ilike`s is a table scan to draw a
number nobody reads. If you call `listPeople`, read `.people`.

Not paged, deliberately: the Inbox list is a scrolling pane beside a
reading pane, and a pager over a scrollbar is a second control doing the
first one's job. The Catalog and the Marketplace want it and are not done
- `list_assets` has no offset, so that is a migration, and it is not in
this round.

## Stickers: open to everybody, and the bug that was in them

**0394 opens the sticker beta to everybody.** Staw: "so actually make it
so everyone has this new sticker feature". Share 100, ten years. The gate
stays in `make_sticker` - a switch that is on is not a switch that was
ripped out - so nothing in the shape changes, and if something needs
holding back again it is one `update`.

### Two render bugs, both yours to check for

Staw posted a sticker with a line of text above it and got
`:292c93e2-…:` back as characters. Two separate causes, and **the second
one probably applies to your side**:

1. **`RichText` tested the whole message.** That was right while a
   sticker could only *be* a message, and wrong the moment a post could
   carry words and a picture: the wall composer puts the attachment on
   its own line under what was typed. It now goes **line by line** - a
   line that is nothing but a token is the picture, a token with words
   around it stays the characters somebody typed. A GIF attached to a
   post had exactly the same bug; one fix, both.

2. **The forum's renderer knew nothing about stickers at all.** The
   forum does not use `RichText` - it has its own vocabulary, headings
   and quotes and code - so the rule had to be taught there too rather
   than assumed shared. **If the Launcher's chat has its own renderer
   rather than importing `RichText`, check it has the rule.**

### The lookup no longer waits to be taught

Round before last said "importing `@/lib/api` anywhere in your bundle is
all you have to do". **That was a bad design and it is gone.**

`@/lib/stickers` now asks the database itself - `sticker_rows` through
the same `supabase` proxy that resolves at the moment of the call, so an
application that called `setSupabaseClient` is still answered for. A
picture that draws or does not draw depending on an unrelated import is
the kind of bug nobody can report, and it bit on the first page that
mounted the renderer on its own.

`teachMadeLookup` is still exported and still overrides, for a side that
resolves its own addresses. **Nothing has to call it any more.**

### Keeping one changed completely

Staw, after seeing the browse feed: "thats not what i meant by keep them,
its like if somebody uses a sticker in a chat like group chat, Direct
message chat, even launcher chat (we'll tell the other session of that new
sticker feature ofc), community wall post, profile post, etc, so u
basically have access to it if u see it, well if u click on it then u can
have an option to favourite it as one of ur own stickers".

So **there is no browse page any more**. A sticker you can see is a
sticker you can have: pressing one opens a card with the maker, the
count, and Keep it.

- `RichText` and `Markup` take `onSticker?: (one: NamedPicture) => void`.
  Leave it out and the sticker is a picture, not a button - which is what
  you want until you have a card to open. Only `pack === 'made'` ones are
  pressable; a built-in Plunk belongs to Kobblon and there is nothing to
  keep.
- `MessageRow` takes `onSticker` and forwards it, so **the same press
  works in the chat panel** the moment you hand it a handler.
- `StickerPeek` / `useStickerPeek` (`@/components/stickers/StickerPeek`)
  is the website's card. Not mountable over there - `useAuth`, a router
  link. Say if you want a provider-free one.

**Kept, not copied**, which Staw asked for explicitly: "ofc if the
original one gets deleted then urs too, since its basically the same
one". That is what the data already did - a save is a row pointing at the
sticker and the maker dropping theirs takes every save with it on the
cascade. No second file, nothing to go stale.

Dropping one of your own moved into that same card, because the page that
had a strip of your own is now the Flicks feed.

## Flicks: a feed of what people made in a World

Migrations **0395** and **0396**.

The sticker feed's shape was right and its contents were wrong. Staw: "i
want to turn it into something else rather than deleting it, we could use
it, same principle but for media, so basically people could also choose
to publish their screenshots & clips (taken on kobblon, through library)
to kobblon to that sort of feed thing and u scroll like on tiktok, also
for screenshots (u can put multiple ones) u can choose an audio from the
creator marketplace".

**The name is Flicks**, and Staw has kept it. He drew the mark for it
too: a film camera with Kobblon's K in the gate. It is
`public/icons/ui/flicks.png` and the name in `UI_ICONS` is `flicks`, with
Font Awesome's film strip behind it as the fallback like every other one
of his. It is on the rail slot, the page heading, and the Library's
button that posts into the feed - one picture wherever Flicks is named.

### The three rules worth knowing

**A flick is one clip, or up to ten pictures. Never both.** A clip
carries its own sound and pictures carry none, so a mixed post would
either talk over the clip or go silent halfway through. `publish_flick`
refuses the combination rather than quietly ignoring half of it.

**Putting something in a flick is what publishes it.** A screenshot is
private until its owner says otherwise and neither it nor the clip's own
privacy is touched: the flick row is the door. Take the flick down and
the pictures go back to being nobody's business, because nothing was
copied anywhere.

**The track is a reference, not a copy.** It is an `assets` row of kind
`audio` that is public and approved, and `uploads_read` already lets
anybody read one of those - so a viewer who does not own the track hears
it without a new policy and without a second bucket. The maker's name
rides on every flick using it, and a takedown silences all of them at
once with nothing to rewrite.

### What is in the database

- `publish_flick(caption, audio, clip, shots uuid[]) -> uuid` - every
  item is checked to be the caller's own. The foreign key would happily
  accept somebody else's clip; publishing a stranger's private
  screenshot to the front page is the one thing this must not allow.
- `drop_flick(id)` - the owner, a real delete.
- `flick_rows(ids, owner, seen, how_many)` - **one reader for all three
  jobs**: a single flick by id, somebody's lot, or the feed. Shuffled for
  the feed, newest-first otherwise. Returns the items as JSON with the
  bucket named per item, plus the reaction counts on the row (eight
  flicks each asking about their own faces is eight round trips to draw
  one screen). **Granted to anon** - a flick's link is a link somebody
  sends a friend.
- `flick_audio(search, how_many)` - the tracks you may choose from.
- `reactions.target_type` gained `'flick'`, rebased on 0386.
- 0396 taught `reports`, `violations`, `report_subject` and `take_down`
  about `'flick'`, the same four in one file as 0393 did for stickers.
  `ReportTarget` has it.

A flick whose every picture has been deleted stops being returned rather
than being cleaned up on a schedule: the feed is the only place it would
have been seen.

### Deliberately not built

- **No comments on a flick.** Reactions only. Say if you want them.
- **No "who watched it".** No view counter, no watch time. There is
  nothing honest to count yet.
- **No following, no For You.** The order is a shuffle of what you have
  not seen. Ranking a week-old platform by popularity means a flick
  posted today is never seen and therefore never popular.
- **No trimming, no filters, no text on the picture.** What the Launcher
  captured is what goes up.
- **Audio is picture-only.** A clip with a track over it needs mixing,
  and mixing is not a thing a web page should be pretending to do.

### Only Kobblon's account may upload into Flicks

Migration **0397**. Staw: "make it so only kobblon (the account
'kobblon') can actually upload images & videos alongside being able to
take clips & screenshots from its gallery".

Everybody else keeps what 0395 gave them, and that was never a
limitation to route around: Flicks is what people *made in a World*, and
a feed anybody can upload any file to is an image board with a different
name on it. Kobblon's account is the exception because it has things to
show - an announcement, a trailer - that nobody took in a World.

`kobblon_upload(kind, path, title, seconds) -> uuid` makes a
`screenshots` or `clips` row for a file already in the bucket, and
refuses everybody else by name. **It is granted to `authenticated` and
is perfectly callable by anybody** - it just says no. There is no role
only Kobblon holds, because inventing one would put the same fact in two
places and they would disagree.

**Why a function and not a storage policy:** both buckets have let any
signed-in account write its own folder since the Launcher needed it, and
that is right. A file with no row pointing at it is litter nothing
reads. The row is the door here as everywhere else, so the row is what
is guarded. `amKobblon()` in `@/lib/api` is the courtesy that hides the
button; it is not what stops anybody.

One asymmetry worth knowing, because it looks like an oversight and is
not: an uploaded **picture** is private until a flick publishes it, and
an uploaded **clip** is not. `clips.privacy` only says `everyone` or
`friends` and never had a private value, while `screenshots.is_public`
does. Writing `nobody` fails the check constraint, and picking `friends`
to look careful would be a word standing in for a rule nobody wrote. If
a clip should be able to be private, that is a change to that column and
every page reading it.
