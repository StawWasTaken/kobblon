# What is still to build

Kept here rather than in my head, so nothing quietly falls off. Order is
roughly what I would do next, not a promise about dates.

**Read `docs/direction.md` first.** Kobblon is growing from a 2D Space
platform into avatars, a Catalog, 3D worlds and games, with a player and a
desktop creator beside the website. Nothing below is cancelled by that: the
website and its builder are the first generation and stay. `docs/audit.md`
lists what in the architecture would make the rest awkward, and what to do
about each of them.

## Putting the pages in order, the way My Avatar was

Staw, on the Catalog, Communities, Discover, People and Settings: "i would
like to redesign all of these pages cuz theyre not.. original enough and
they feel messy and i want to put order into these pages, the same way we
did put order into the my avatar page".

What that meant on My Avatar, so each of these can be held to the same
thing rather than redrawn to taste:

- **One subject, as big as the page allows.** The body is the page and the
  wardrobe stands beside it. On each of these, name the one thing somebody
  came for and give it the room.
- **Navigation down the side, not across the top of a grid.** Tabs over a
  grid push the grid down and read as somebody else's page; a rail with
  counts on it costs nothing and is ours.
- **Good ratios.** Nothing twice the size of anything else. Cap the panels
  and let the page centre what is left rather than letting one column eat
  the slack.
- **Padding, and a second line.** A picture inset from the card's edge and
  a name with room either side of it is most of what separates a grid that
  reads as cheap from one that does not.
- **Things that sit slightly over each other.** A panel hanging half over
  the picture it belongs to is what makes a page look composed rather than
  stacked - and the card holding it must not clip.
- **Say less.** One rectangle with an icon and a short line where there
  would have been a paragraph.

**And the staff console.** Staw: "the staff console doesnt work sometime we
gonna redesign it". Two separate things in one sentence and both are real:
it is the densest page on the site and it is also the one where a function
quietly refusing shows as a button that does nothing. The redesign comes
with a pass over every control on it asking what the server actually says
when a moderator presses it.

Page by page, what is actually wrong with each today:

- **Catalog.** Four rows of controls - search, chips, Favourites and
  Basket, the shelf tabs, then the filters - before a single item. The
  Recommended row and the shelf look like the same thing twice.
- **Communities.** "The biggest" cards are three different heights because
  the description sets them; "Just started" is a second list of the same
  communities in a different shape.
- **Discover.** Three headed rows down a narrow column with an advert
  beside them, so the Worlds are the smallest thing on a page about
  Worlds.
- **People.** A grid of cards with an advert cut into the middle of it,
  and every card the same weight whether it is you, a friend or a
  stranger.
- **Settings.** A rail and a panel, which is right, and then one field in
  a card the width of the page.

Not started. This is a day of work and it comes with screenshots.

## The sweep - tomorrow, both sessions, before anything new

Staw, after looking at the whole thing at once: there are parts of the old
website creator still lying about, attempts at copying Roblox that half
landed, and things that work badly and were left because something else was
urgent. This is the day for that, across the website, the Workspace and the
Launcher, and it comes before the next feature rather than after it.

**Are we building what we said we were?** `docs/direction.md` and
`docs/neoclassic.md` say what Kobblon is. Read both, then walk the product
and name the places where it has drifted - not to redesign them, to list
them. Copy the system, not the look; only what a week-old platform needs;
nothing sterile; no fake functionality.

**The leftovers.** The old Space creator, the abandoned halves, the things
that only work if you hold them right. Each is one of three: finish it,
delete it, or write down why it stays. Something left in place because
deleting it felt rude is the worst of the three - it teaches everybody that
broken things are normal here.

**Coherence.** One name for one thing, in both windows: `@/lib/kinds` is the
start of that and it should not be the end. The same words, the same icons,
the same shape of dialog, the same idea of what publishing means. Two
products that share a database are still two products.

**The code reading as though a person wrote it.** No comment that explains
the obvious, no comment that narrates the line beneath it, nothing that reads
like it was generated to fill a space. A comment earns its place by saying
*why*, or by warning the next person off a rake they would otherwise step on.
The rest should be deleted. This applies to both repositories and it is worth
doing with fresh eyes rather than by search.

**Bugs and rough edges** in what already exists, before more is piled on top.
`npm run engine:check`, `npm run types:check`, the migration rule in
`CLAUDE.md`, and actually driving the things nobody has driven since they
were written.

**"Making sure people cannot steal our scripts" - the honest version.**
Worth writing down plainly now so the day is not spent chasing it:

- **Anything shipped to a browser or an application can be read.** Minifying
  and bundling raise the cost of reading it; they do not make it private, and
  no technique does. Anybody who tells you otherwise is selling something.
- **So nothing that must stay secret goes in the client.** No service-role
  key, no private API key, no signing secret. The publishable key is fine -
  it is published on purpose and the row policies are what protect the data.
- **What actually protects Kobblon is the server saying no.** Row Level
  Security, the RPCs, the screening triggers, the checks in `check_texture`
  and `guard_asset_update`. A rule enforced only in the client is a
  suggestion, and it is exactly the class of thing this sweep should hunt
  for: *is there anything we decided in JavaScript that the database does not
  also decide?*
- **What is worth doing:** keep the engine and the Workspace's own formats
  documented and versioned so a copy is obvious; keep Worlds' assets resolved
  by id through our own resolver rather than by address; and make sure a
  World cannot reach anything private just by asking the engine nicely.

That last bullet is the real work. The rest is hygiene.

## Big pieces

### The Spaces creator
`docs/editor.md` holds the plan. The first two steps of it are built: Spaces
have files, and there is an editor for them.

- **Files, and serving them (built).** `space_files` holds a draft and a live
  copy per Space. Publishing moves one to the other and keeps what was live,
  so a bad publish can be undone. A page is drawn in a sandboxed frame with
  no same origin and a strict content policy, so a Space cannot reach the
  page holding it, its storage, or the network. Content is referenced by its
  number and turned into a short lived link at the last moment.
- **The file editor (built).** Files down one side, what you are writing in
  the middle, the page itself on the right, with Save, Publish and Undo
  publish.
- **The asset picker (built).** A number typed in, or an upload that goes to
  Create and fills its own number in.
- **Blocks (built).** A canvas with drag, resize, snapping, layers and an
  inspector, kept as `page.json` and compiled into the files. Writing the
  files by hand has been taken out: a Space is built out of blocks, holds no
  scripts, and the database refuses to store one.
- **The bridge (partly built).** Donate buttons and ad presses cross it, both
  handled outside the frame. Badges awarding themselves is not built.
- **Richer blocks (mostly built).** A wall of links, a quote, a marquee and
  the Create player, in three shapes, plus a sound that simply runs and
  loops. A guestbook is not built: it needs a table behind it.
- **Fonts you own (built).** The four the site comes with, plus any font in
  your inventory, for the page or one block. More of them come from the
  Marketplace.

#### Redo the whole builder
The next big piece of work, and a rewrite rather than another round of
additions. What is there now grew one feature at a time and shows it: the
canvas, the inspector and the compiler each know too much about the others,
there is one way to arrange things and it is absolute positions on a grid,
and a page is a single screen with no notion of sections, templates or
anything repeating. The next version wants:

- **A layout that is not only absolute positions**: sections down the page,
  with things arranged inside them, so a Space holds up on a phone by
  construction rather than by a media query at the end.
- **More than one page per Space**, with links between them.
- **Templates and parts worth starting from**, including ones other people
  made, since that is what the Marketplace is for.
- **A model that can be versioned**: `page.json` is already the source, but
  it has no migrations, so every new property is a default in the reader.
- **Undo and redo**, selecting more than one block, grouping, proper
  alignment guides.
- **A preview that is the real thing** rather than a canvas approximation of
  it, so what is built and what is served cannot drift apart.

### Ads and gifts
Built. Ads live in campaigns: the campaign carries the name, the budget and
the fortnight, and holds as many ads as somebody wants, each with its own
decal, shape and destination, changed, rested or thrown away without touching
what was paid. Views and presses are counted per ad, so it is possible to see
which one is doing the work, while spending comes off the campaign. A
campaign is bought up front, costs a Kube a view, runs until its budget or
its fortnight is out, and hands back what it did not spend when it is
stopped. A finished campaign can be put back up rather than built again. An
ad names the thing it advertises, and can only be bought by somebody allowed
to advertise that thing; Kobblon's own account is the only one that may
point one off the site. Ads are shown in the blocks Spaces choose to keep and
in Kobblon's own slots, which are in the pages rather than beside them:
Home, Discover, Communities, People, a Space page, a community page and a
profile each carry one or two, and Library, Friends, Settings and Create
carry none. Banners and tall ones are sold in roughly equal number; the
square was dropped, because nowhere on the site had a good place for it. Two
slots on one page never show the same ad while there is another to show.
Nobody takes a share of those views, because nobody owns the page. The Space showing it keeps 15%, counted in hundredths and paid in
whole Brix. A donate block gives Brix straight to whoever made the Space,
confirmed outside the page so the amount cannot be misrepresented.

### Spaces, the rest of it
Badges worth earning, visiting people inside a Space, what a Space can do
beyond showing pictures: guestbooks, pages, links between Spaces. Presence
inside a Space is built; the Space itself is not.

### The logged-out page **(done)**
Redone. It now says what Kobblon is in three pillars, carries the real
platform numbers, the Spaces being visited, what people have put on the
marketplace and the Communities worth joining, and walks somebody through
getting started. Everything on it is read from the database or it is not
shown at all.

### Login and signup **(done)**
Username and password everywhere, through the login function where it is
deployed and through `login_email_for` in the database where it is not.
Switching accounts keeps the sessions it already has, so it never asks twice.
A guest who decides to stay keeps the account they have been using. A failure
says what actually went wrong rather than blaming the password for it.

## The staff panel, rebuilt - three panels, not one

Staw, 10 October: the staff console has to be rebuilt entirely, it has to be
**extra practical**, and the design as it stands is not good enough. It is
also no longer one panel. Three, by rank:

- **Superadmin panel** - the `kobblon` and `stawrer` accounts. Everything.
  Staw's reasoning, and it is sound: he trusts himself, so the ceiling sits
  here and nowhere else.
- **Admin panel** - a great deal more than a moderator, meaningfully less
  than a superadmin.
- **Moderator panel** - moderation and only moderation: created things,
  people, communities.

**The thing to settle before any of it is drawn: there is no rank column
today.** `profiles.is_admin` is a single boolean, and it is doing two
unrelated jobs - it gates the console *and* it is what paints the verified
tick (`0023_protected_content.sql` returns `'verified'` when `is_admin`).
Three panels need a real rank, and the tick needs its own field, or promoting
a moderator hands them a verified badge nobody meant to give. One migration
adds the rank and a second moves the tick off it; nothing is drawn until both
have landed and the row policies read the rank rather than the boolean.

Every power below is **enforced in the database against the rank**, not by
which panel rendered the button. A moderator who opens the superadmin screen
by hand gets refusals, not a working screen.

What the new panel has to be able to do:

- **Take content down** - worlds, communities, creator assets, Catalog
  assets. One action over every kind of thing, not four half-built ones.
- **Communities** - rename, verify, delete, change the owner.
- **People** - the triage card and its actions: warning, chat suspension,
  account suspension, and ban (superadmin only, and see the standing rule
  below).
- **Reports and support tickets both arrive here**, in one place, with the
  machine able to pick up a report ticket and act within its ceiling.

The standing rule holds until Staw says otherwise in as many words: the AI
may warn, chat-suspend and suspend. **It may not delete an account.**
`apply_ai_verdict` has no deletion door and that is deliberate.

### Communities, in the console - what each rank may do

Staw, 16 October, spelling out the Communities half of the above.

- **A superadmin may transfer a Community's ownership**, and an **admin or
  above may delete one** - both **without the owner's consent**. Staw: "we
  can just do that if we have to". This is not a dispute-resolution flow
  with the owner on the other end of it; it is the house taking a decision
  about something on its own platform, and the console says who did it and
  why in the record, which is where the accountability lives.
- **Deleting is the same deletion a person's account gets**, and that is the
  whole specification: the row is marked deleted, the page still exists and
  says so rather than 404ing, everything in it is held, and **the real data
  goes two months later**. Until then it is revertable, by the same ranks.
  Reuse the account path rather than writing a second one - two ideas of
  what "deleted" means is how a thing comes back half-restored.
- **Verifying a Community, by hand**, the way a person is verified. Same
  tick, same field, same panel.
- **And automatically**: a Community gets the tick once its membership is a
  high enough share of the platform's total accounts. Proportional, not a
  fixed number - a thousand members means something different at ten
  thousand accounts than at ten million, and a fixed threshold would hand
  out ticks by the dozen within a year or never hand out one at all. The
  share, where it is checked and whether it can be lost again are the three
  things to settle when it is built; a tick that only ever goes on is a tick
  that eventually means nothing.

## The machine runs when there is work

Staw, 10 October: the AI should moderate when there is something to moderate,
not when somebody remembers to press **Run now**.

Half of this is done and the other half is a dashboard step, written up in
`docs/deploying.md`. What is built: `moderate` already accepts a service-role
call, `ai_work_waiting()` answers "is there anything to do" in one count, and
`ai_work()` returns report tickets as well as pending uploads - so a
scheduled pass sees a report the moment it is filed. What is missing is the
schedule itself, which cannot live here because it needs the service-role key
and that key must never be in this repository.

Still to think about once it is running: a pass that wakes every minute and
an `ai_settings.mode` that paces the same work are two dials for one thing,
and the row should win. And the console should show what the machine did
without being asked - "looked at 12, acted on 2, left 10" on the Machine
card, with the last pass's time, so "is it running" is a question the page
answers rather than one Staw has to ask.

## The staff panel's own list, as it grows

Things Staw has named for the rebuilt panel, beyond the three ranks:

- **Switch model when a quota runs out.** Groq's free tiers have limits, and
  today a model that has hit one just fails and the pass does nothing. The
  panel should hold an ordered list rather than one name, and the worker
  should walk down it on a quota error - with the console saying which one
  it is actually on, because "it is set to the big one" and "it has been
  running on the small one since Tuesday" look identical right now.
- **What the machine did, without being asked.** "Looked at 12, acted on 2,
  left 10", the time of the last pass, and what it is reading. "Is it
  running" should be a question the page answers.

## Voice, and moderating it

Staw, 10 October: voice chat is coming, and it gets the same moderation
shape as text - a suspension with a popup, a locked bar, and no voice until
it is over. The card and the bar are already built and already take a
`kind`, so voice inherits both the day it exists.

What voice does **not** inherit is the screening, and this is the part to
have straight before anybody builds it. Text is screened by a trigger on the
way into the table: there is no path into a message that skips it. Voice has
no equivalent, because there is no text to censor - a word is already out of
somebody's mouth and in somebody else's ears before anything could look at
it. So voice moderation is a different thing wearing the same clothes:

- **It is after the fact, not before.** The sanction comes from a report or
  from a pass over a recording, never from a filter in the path.
- **Which means recording, which means telling people.** Anything that
  listens has to be said out loud in the Guidelines and the Terms - the ones
  already on the list as out of date - and that is a policy decision before
  it is a feature.
- **The ladder is the same one.** `next_timeout_minutes` already escalates
  5, 6, 10, 20, 45, 2h, 6h, 24h over a month, and a voice suspension should
  count on the same ladder rather than inventing a second: somebody who is
  told to stop and moves from typing it to saying it has not improved.

Buildable the moment voice exists: `chat_timeouts` gains a kind, `mute_chat`
takes one, and `my_chat_standing` answers for both. Nothing else moves.

## The support system and account standing, reworked

**Built, 0202-0204.** The behaviour bar (computed, never stored, fading by
itself and cleared outright only by a superadmin), the whole history as rows
with popup cards naming Mod / Admin / Superadmin / Kobby, the Roblox-shaped
ticket card, and a rank-aware staff console that a moderator can finally get
into. What is still owed off this section: appeals have no panel of their own
in the console - `decide_appeal` exists and nothing in the console calls it -
and support tickets are still answered from the database rather than a queue
beside reports.

Staw: both are a mess, and they are one job rather than two, because a
sanction a person cannot see or answer is the thing that makes support
necessary in the first place.

- **Support** - a ticket somebody can open, follow, and get a reply on,
  landing in the panel above alongside reports.
- **Support** is a **ticket card**, Roblox's shape: who you are, what device,
  which category, what happened, Continue. Not a form that feels like a
  contact page - a thing with a state, that you can come back to.
- **Account standing** - one page that says plainly where a person stands:
  what they were sanctioned for, when it ends, what it stops them doing, and
  how to appeal it. The chat suspension card is the shape to copy; standing
  is that, for the whole account.

### The behaviour bar

Standing is **a bar, not a list**. How you have behaved, as one visible
quantity, and it decides how hard the platform comes down on you next time:
the higher it is, the less you are moderated and the lighter the punishment.

- Low on the bar, it **climbs back by itself** - over days, sometimes weeks,
  sometimes months, depending how far it fell.
- A **superadmin can clear it outright**, and you are good again
  immediately. Nobody else can.
- Every past moderation action is **shown here** - a row each, with the
  basics visible, and a **popup card** on click carrying the whole of it:
  who moderated you (**Mod, Admin, Superadmin, or Kobby**, which is what we
  call the automated system), when, against what, for how long, for what,
  why, and the button to **appeal**.

**Visual, not a table of text.** Bars, cards, the shapes already used for
the chat suspension card - this is the page people land on at the worst
moment they will have on Kobblon, and it should read as something built.

### One ecosystem

The standing page, the three staff panels and the moderation system are the
same system seen from three sides, and they are built that way: a moderator
acts in the panel, the action lands on the person's standing with its reason
and its author, the bar moves, the appeal goes back to the panel. No part of
it is a separate feature with its own copy of the truth.

## The outsider pages

The pages somebody sees before they have an account, which today are the
worst-looking part of Kobblon and the part most people meet first.

- **Old leftovers** in among them, from before the platform looked like this.
- **The Community Guidelines and the Terms are out of date**, and so are the
  other policies - they describe a platform that no longer exists. Rewritten
  against what Kobblon actually is and actually enforces, not aspirationally.
- **There are too many policies.** Fold them into the few that earn a page.
- **How they are stored and presented** both want redoing: a proper
  presentation rather than a wall, and one source each rather than prose
  pasted into a component.

## Brix, redesigned - and the quest tab

Every page about Brix gets a design pass, and Brix gains the thing it has
been missing: a reason to come back. A **Quests tab**, where Brix, avatar
items and cosmetics are earned.

**Quests from worlds.** A verified creator may request that their world
become a quest on the official quest tab - *"Play WORLDNAME for 15 minutes -
win 50 Brix"*. Superadmins and admins approve the request, and the AI may
approve one too. Every quest carries two tags: one naming the world it comes
from, and one custom tag, which needs an admin or superadmin to approve it
and **costs the creator 100 Brix**. Official Kobblon accounts can give their
own quests a custom background image.

**Quests Staw adds by hand.** Superadmin-only, and arbitrary - *"invite 5
friends for 50 Brix"*.

**The daily.** 30 Brix for connecting to the website on a given day, but it
has to be **claimed** on the quest tab. Showing up is not enough; going to
look is the point of it.

The parts that need thinking about before building: a time-in-world quest is
only as honest as the Launcher's reporting of time in a world, so the
counting belongs server-side with the session the Launcher already opens -
a client saying "I played fifteen minutes" is a client minting Brix. And a
paid-for tag is a Brix sink, which the economy wants; it should go through
the ledger that already exists rather than a second path.

**The rule both sessions agreed on, in the apps' words, because theirs is
the better version**: the Launcher gets *an open session it heartbeats into
and nothing else* - no duration in the message, no "I earned this", so that
there is no field for anybody to lie in. The window may show a timer, and
what it shows is read back from the session rather than counted locally;
otherwise the number on screen becomes the number people try to make true.

## The redesign pass Staw asked for

Named by Staw, 3 October, as pages to redesign or modify. They are the ones
somebody meets first and the ones they come back to, which is why they are
listed together rather than scattered through the sections below: a platform
is judged on the landing page and the home page before anybody sees a World.

- **Landing page** - the first thing anybody sees, and the one page with no
  second chance.
- **Signup page** - the step between wanting an account and having one.
- **Home** - still mostly rails, as the section below has said for a while.
- **Profile** - now that an avatar is a body, a profile is a person standing
  there rather than a row of counts.
- **Friends**
- **Discover** - rows and a filter; it should surface things worth finding.
- **Communities (the home page of it)**
- **Settings**

Not started, and deliberately not begun in the middle of the Catalog work.
Each one is its own pass: a page is done when it would survive somebody
using it every day, not when it renders.

## Making the whole thing feel finished

The standing complaint, and a fair one: some pages are thin. The rule for
this work is that a page is done when it would survive somebody using it
every day, not when it renders.

Pages that are still light and need to be made heavy:

- **Library.** Three grids. It should be somewhere you keep things.
- **Discover.** Rows and a filter. It should surface things worth finding.
- **Home.** Better than it was, still mostly rails.
- **Notifications.** A panel with a list in it.
- **Communities.** The wall, ranks and affiliates are real; forums, polls,
  events, the store and payouts from the reference are not built.
- **Search.** Now searches names, descriptions and creators; it does not
  rank anything.

### Profiles, redone from nothing **(done)**
Rebuilt rather than tidied. The tabs are gone, the counter wall is gone, the
stock banner everybody shared is gone, and the ads are gone from these pages
entirely.

What it is now:

- **Their colour.** One colour, chosen in Settings, kept on the profile row
  and used across their page: the ring round their face, the rule under every
  heading, the selected control. It is only a colour, checked as six
  hexadecimal digits, so the worst anybody can do to their own page is choose
  something ugly.
- **Their own face as the backdrop**, blurred out behind the panel, rather
  than a banner picture the whole site shares.
- **The work first.** What they have built is the first thing under the
  panel, as a full grid rather than the fourth tab, then what they have put in
  the Marketplace, then their badges.
- **Numbers that earned their place**, in a sentence: how many Spaces, how
  many visits to them, how long they have been here. Friends, followers and
  following are faces at the foot of the page with a count on the control, not
  four figures stacked over everything else.
- **One page, sections down it**, rather than four filing cabinets.

Since then, a second pass: the counts are links to that person's own friends
page rather than lists unfolded in place, the bio is written from the profile
itself through an About card that also carries previous names and the
numbers, the page is About and Creations rather than one long scroll, and the
colour is picked on the page it colours instead of in Settings.

Still to come, when there is somewhere to keep it: more of a Space's own
arrangement on a profile, so the page is laid out by its owner rather than
only coloured by them.

### Presence **(done)**
Presence is a channel now, not a column somebody fetched once. Everybody with
Kobblon open joins one channel and says what they are doing; everybody
subscribed hears it as it changes, so a dot moves while you are looking at it
and every dot for the same person says the same thing on every page. The row
and its heartbeat are still written, as the answer for anybody who is not
there to speak for themselves, and for sorting people by who was about.

There was a `touch_presence` function from the beginning that nothing ever
called, so "online" meant whatever the last sign in happened to set and stayed
that way. The page says so every minute now, while the tab is being looked at,
and says goodbye on the way out. Four states, each its own colour: in a Space
is green, building something is orange, around is blue, gone is grey. Anybody
quiet for three minutes counts as gone whatever their flag says.

### The pages people actually live on **(done)**
- **Home**: one strip at the top with who you are, what you have and the three
  things you are most likely to want, then friends, then the shelves.
- **Discover**: a directory rather than a carousel. Wide cards showing the
  page itself, the name, who made it, how many have been and what it is.
- **Library**: three shelves, one at a time, with the counts as the way in,
  and building or posting an update straight from a card.
- **Friends**: the same page for anybody, so a profile can link to it, in the
  order friends, followers, following. It is called "My friends" on your own
  and "somebody's friends" on theirs, and requests are only on your own.
- **Settings**: your face, your name and your Brix at the top, and the
  section list kept in view while you scroll.

### Profile and avatar customisation
Not built. A marketplace for what people wear and how their profile looks,
which is where the Kobby with sunglasses belongs on the front page. Needs
somewhere to keep what somebody owns, somewhere to put it on, and a way for
creators to sell into it.

## Create

Create is meant to be one of the most important parts of Kobblon, so it
gets its own list:

- Selling for Pixels **(built)**, with a ceiling per kind of content.
- A page per creator **(built)**.
- Bulk upload, and editing several uploads at once.
- Collections: a creator grouping their own work.
- Follow a creator and hear about what they publish.
- A proper moderation queue for the admin account, rather than the automatic
  filter alone.
- Numbers that go further back than thirty days.

## Smaller things worth doing

- Ads. Deferred by decision, with a 15% creator share documented.
- Avatar and profile customisation, which is its own marketplace.
- Notifications that group sensibly.
- Keyboard shortcuts.

## Navigation, as it stands

The rail and the topbar grew a page at a time, and this is where they
settled after Staw: "the logged in pages sidebar+topbar navigating stuff are
too confusing". The lists below are what `src/components/layout/nav.ts`
actually holds, not a plan.

**The rule that holds it together:** the rail down the left is *you* - where
you are, who you know, what you keep. The bar across the top is *the
platform* - places to browse. Nothing appears in both, so the two never read
as the same menu twice.

**In the sidebar**, in this order: Home, Profile, My Avatar, Friends, People,
Library, Inbox.

- **My Avatar** is a K6 you dress once and wear in every World, the way it
  works everywhere else people expect it to. It is not the Creator's avatar
  and it is not a picture: it is the record the engine reads when somebody
  joins. What you own to wear lives on that page.
- **Library** is what you keep: your Worlds, under Published, Drafts and
  Saved. The Create inventory stays where it is and stays separate.
- **People** and **Library** are what a visitor still sees - the rest of the
  rail needs an account.
- **Settings is not in the rail.** It is in the account menu under the gear.
  It used to be in both, which is one page reached two ways from one screen,
  and that was half of what made this side feel like a lot of stuff.

**In the topbar**: Discover, Creator Hub, Communities, Catalog. Catalog
replaced Style, because what the page holds is a catalogue and "Style" said
nothing about it. Communities sits up here rather than in the rail: it is a
place to browse, not a thing of yours.

**On a phone** the topbar is hidden, so the drawer carries both menus, and
the bar along the bottom is five: Home, Discover, You, Catalog and Chat -
your own avatar in the middle slot rather than a sixth icon, so the bar has a
middle instead of five things in a line. Chat is not a route; it opens the
dock. A visitor gets Communities in place of Home and You.

**Across to At Kobblon** there are two doors and not a wing of the building:
Forum, and What is Kobblon. That side is listed in its own bar and in the
foot of every page, so repeating four of them down here is the mess.

**Still not built:** an Inventory page of its own. It was on this list as the
place for accessories, badges and passes; what you own to wear is on My
Avatar instead, and badges and passes have nowhere yet because the things
that hand them out do not exist.

**`docs/decided.md` holds the answers to the five big ones**: collision,
Community Worlds, badges, the shop and servers. Read it before starting any
of them.

## Three tabs on a World that need something behind them

The World page has About, Badges, Shop and Servers, in that order. Only
About holds anything; the other three say what they are for and that they
are empty, which is honest but is not finished.

- **Badges.** Things a World hands out for doing something in it. Needs a
  `world_badges` table, a place in Configure to make them, and a way for a
  World to award one, which means it waits on scripting.
- **Shop.** Passes and items a World sells, bought with Brix through the
  transaction ledger that already exists. The buying is buildable now; what
  a pass then *does* inside a World waits on scripting too.
- **Servers.** Who is playing right now and joining a particular one. This
  waits on the Launcher running more than one person at a time.

Badges and Shop are the two worth building first, because the website can
own both ends of them except for the moment the World reacts.

## Kobblon in the places people already are

A World somebody is playing should be visible outside Kobblon.

- **Discord Rich Presence, through the Launcher.** "Playing Kobblon", the
  Kobblon logo as the large image, and the World underneath it: its emblem,
  its name, who built it, and its numbers, players, visits and likes. That
  is the whole advert, and it costs a friends list.
- **Twitch.** The same thing where Twitch shows what a streamer is running,
  so a stream of a World says Kobblon rather than a blank.

Both are the Launcher's to send and the website's to supply: a World already
has an emblem, a creator, a description and its counts, and the presence
payload is those fields and nothing new. Worth doing once a World can be
published, played and looked at, and not before: presence for an empty
platform advertises an empty platform.

## Kobblon: Rust Edition, a launcher

Staw's own note, written down before he lost it, 26 December 2026:

> i have for project to make a launcher Kobblon: Rust Edition, ill
> understand later

Recorded as he said it and not interpreted. "ill understand later"
is his, so nothing below guesses at what it means.

What is genuinely unknown, so that whoever picks this up asks rather
than assumes:

- Whether Rust is the language the launcher is written in, or a name
  for the edition, or both.
- Whether it replaces the Launcher that already exists, sits beside
  it, or is a rewrite of it.
- Whether this is the website's work at all. The desktop
  applications are the other session's, and a launcher is theirs by
  every division of labour we have.

Nothing has been started and nothing has been changed for it.

## More Christmas and winter things, and a Daft Punk pair

Staw's notes, 27 December 2026, written down as he said them:

> i wanna make more kobblon chistmas, winter accessoriez and clothes

> i wanna make a sort of "ripoff" of daft punk that could be
> kobblonized with one being blue like kobblon and one gold like
> klub kobblon

Both are things for him to make and upload, not code. Listed here
so they are not lost between sessions.

The one thing worth saying from this side about the pair: blue and
gold are already spoken for and mean something. Blue is Kobblon and
gold is Klub, which `docs/neoclassic.md` settles, so a gold helmet
reads as Klub whether or not it is sold as one. Worth deciding
on purpose whether the gold one is a Klub thing, a Klub-coloured
thing anybody can buy, or neither.

No mention of either in the Catalog yet.

## Second chances, and a bonus for behaving

Staw's note, 27 December 2026, as he gave it:

> wanna make second chances that if ur behaviour on kobblon is good
> then u can get free immediate unbans (requirements: having a
> correct behaviour thats more than 50 percent good, one only every
> month, not stackable, if u already have one then u cant have more,
> have ur account older than 2 months) and when u use a second
> chance thing its free but when youve used two already then each
> one after will then u still get a sanction of 200 brix. also
> people with great behaviour will get a bonus of x1.7 the rewards
> on quests

The rules as stated, so nothing is lost:

- Behaviour more than 50 per cent good.
- One a month, and they do not stack.
- Already holding one means you cannot get another.
- Account older than two months.
- Free for the first two. Every one after costs 200 Brix.
- Great behaviour gives x1.7 on quest rewards.

### What it would attach to

`behaviour_band(score)` already exists and scores 0 to 100:
exemplary at 90, good at 70, mixed at 45, poor at 20, critical
below. `ban_account`, `lift_ban` and `lift_account_ban` are there
too, so an unban has a door to go through.

Two things are his to decide, not mine to pick:

- **Settled: it means `score > 50`.** Asked, and Staw said "it means
  score above 50". So it is the number, not the `good` band, and it
  deliberately cuts the `mixed` band (45 to 69) in half. Somebody
  sitting at 55, which the bar calls mixed, can still take a second
  chance.
- **"Great behaviour" for the x1.7** is most likely `exemplary`, at
  90 and up, but it could mean `good` and above. The first is a
  small number of people; the second is most of them.

### The one thing to be careful about

This is a decision about somebody's account, so every word it puts
on screen is the plain and calm kind, not the playful kind.
`CLAUDE.md` makes that the single exception to the voice rule, and
an unban offer with an exclamation mark on it reads as taking the
piss out of the person reading it.

Nothing built, nothing started.

## Hats that place themselves from the hair underneath

Staw, 28 December 2026:

> would it be possible to make a system that automatically adjusts
> the position and angle of hats/head accessories based on the hair
> youre wearing? if yes then i wanna do that

**Yes, and the measuring half already exists.** `fitToSocket` in
`src/engine/k6.ts` already scales a piece, turns it, takes a
`THREE.Box3` of the result and places that box on the socket. Asking
the same question of the hair is the same two lines.

Measured against the real meshes and the live Catalog before
answering, rather than guessed:

- The bare head is **2.50 tall and 2.68 wide**, top at y 9.88.
- Hats are pulled **down**: Kobblon Cap `p.y = -0.65`, Kobkob Bobhat
  `p.y = -2.40`.
- Hair sits **up**: Broccoli-Top `+0.85`, Classic Sweep `+0.66`,
  High-Score Ponytail `+0.41`.

### Why the obvious version would look worse, not better

**Hats do not all meet hair the same way.** The cap's -0.65 is a
quarter of the head's height. The Bobhat's -2.40 is almost all of it:
that hat swallows the head. Lift every hat by the hair's height and
the cap improves while the Bobhat floats off into the air.

**A hair's box is not its height.** The ponytail's fit is
`p = [-0.01, 0.41, -0.64]`: most of its volume is *behind* the head,
not above it. A whole-box measurement would report a tall hair and
lift a hat that the ponytail never touched.

**The hand-tuned fits are real work.** Those numbers were set by eye,
one at a time, and 0432 moved two of them. Anything automatic has to
leave a maker's number meaning what it meant.

### The version worth building

1. Each hat says how it meets hair: **sits on it**, **swallows it**,
   or **ignores it**. Three words, not a number, and the default is
   the behaviour it has today.
2. Measure only the hair's volume **above the head's top and inside
   the hat's own footprint**, so a ponytail does not count.
3. A second pass **after dressing**, never during. Pieces are fitted
   one at a time in a loop in `dress.ts`, so whichever goes on first
   cannot see the other. Measuring mid-loop is the first trap in
   `CLAUDE.md` exactly: a value read before the thing that decides it
   exists.
4. Clamp it. A lift bigger than some fraction of the head is a bad
   measurement, not a tall hairstyle.

**Built.** See the engine's `settleHats`, and `meets` on `WornFit`.

Which hats get `sits`, settled by Staw: "every on head accessories
and accessories that are set onto the head (not infront of the head
but ontop)". So it goes by where the thing actually sits: on top of
the head gets `sits`, and anything in front of the face does not.

## A drawn advert for the Marketplace

Staw, 28 December 2026:

> i wanna make a sort of 2d drawn ad for the kobblon marketplace as
> a hand-drawn logo animation but still a bit pixelated like this
> https://youtube.com/shorts/pNurYaOaA5k?si=5-yVXePW5GB8CxgA

What he asked for, flat:

- A 2D advert for the Kobblon Marketplace.
- Hand-drawn, animated, built around the logo.
- Still a bit pixelated.
- The short above is the reference for the feel.

### What the reference is

Staw allowed YouTube on this environment, so the short was looked up.
It is **"Best Rolex Animation, took me 12h to make"** by Stefan Kunz,
tagged `#logoanimation #rolex #procreate`.

Which answers most of "a bit pixelated". It is drawn frame by frame in
**Procreate**, and Procreate's brushes carry visible grain and a low
frame count, so the roughness is the tool showing through rather than
a filter put on afterwards. That is a technique anybody can copy with
an iPad, not a pipeline to build.

**Its own figure: twelve hours**, for one logo, by somebody who does
this. Worth knowing before this gets scheduled as an afternoon.

**Only the page was read, not the video.** The title, author and tags
are real; nothing here describes a single frame of it. Whoever draws
this watches it first.

And the obvious one, since the reference is a luxury watch brand:
the thing to copy is how it is drawn, not what it draws. Same rule
as the rest of `docs/neoclassic.md`, copy the system and not the
look.

### What it would be for

Nothing on Kobblon moves except the avatars. The Marketplace has no
advert, no trailer and no title card, so this would be the first drawn
thing on the platform rather than a replacement for one.

Worth settling before anybody draws:

- **Where it plays.** The Marketplace page, Discover, the Launcher, or
  somewhere off Kobblon entirely. That decides its shape and length
  more than the style does.
- **Which logo.** Blue is Kobblon and gold is Klub Kobblon, and both
  already mean something, so a logo animation picks a side by existing.
- **What it is.** A looping thing in a corner and a real advert
  somebody sits through are not the same job.

Nothing built, nothing started.

## Crazy Train, a new Kobblon game

Staw, 29 December 2026:

> we wanna make a new kobblon game called crazy train

That is the whole brief so far: the name and that it is a Kobblon
game. Nothing about what you do in it, who it is for, or how it plays.

### What a Kobblon game already means

Worth knowing before anybody designs anything, because the engine
decides more than a pitch does:

- A game here is a World, built from blocks, opened by the engine.
- Parts can be anchored or not, they fall, they pile up, they settle
  and sleep, and somebody can climb a truss.
- **Wheels as joints are not built.** Neither are teams, spawnpoints,
  `characterScripts`, scripting or networking. All of them are on this
  roadmap already and none of them exist.

That last line matters for a thing called Crazy Train. A train that
actually drives needs wheels on joints, and a train with passengers
needs more than one person in the same World doing something together.
Neither is there yet, so the name is ahead of the engine.

### What to settle

- **Is it a ride or a game?** A train somebody sits on and watches is
  buildable close to today. A train somebody drives or crashes is not.
  Asked, and Staw: "i just wanted u to remind me that i wanted to do
  that". So it stays a reminder and nobody is waiting on an answer.
- **Alone or together?** Networking is unbuilt, so a multiplayer train
  is a much bigger piece of work than it sounds.
- **Who makes it?** A World Staw builds in the editor, or something the
  engine needs new parts for.

Nothing built, nothing started.

## dance2 becomes the scuba dance

Staw, 29 December 2026:

> we want to turn dance2 animation into a "scuba dance" but keep the
> dance2 name ofcc

Keeping the name is the easy half and it is already true of how this
is built. `dance2` is a key, not a description: it is in `EMOTES`,
`DANCES`, `EMOTE_SECONDS` and `EMOTE_LOOPS` by that name, the
applications ask for it by that name, and nothing stored anywhere says
what the move is. So the routine can be replaced outright and no
signature, no list and no saved emote changes.

### What dance2 is today

A step-touch that travels, in `k6emotes.ts`. Two beats left, two back,
BPM-locked at 112, three seconds, looping. The arms sweep across the
body opposite the step, one high and one low, swapping over. Knees
bend on the beat, shoulders turn against the hips.

All of it is procedural. There is no clip to replace, so this is
arithmetic rather than an asset, and it can be done here.

### The thing that breaks quietly

**The emote cards are framed off `dance2`'s shape.** `emotecards.ts`
says it twice, and it is measured rather than guessed:

> Room for the furthest any of these reach: arms straight overhead for
> `cheer`, and straight out to both sides for `dance2`.

The frame is one size for every emote on purpose, so that twelve of
them in a wheel look like the same person. `dance2` is what sets the
width of it. A scuba dance reaches forward and up, not out to the
sides, so the widest emote stops being `dance2` and the whole wheel is
framed for a reach nothing makes any more. Nothing throws, every card
draws, and every avatar in the wheel is quietly smaller than it should
be.

So the job is two things, not one: the new routine, and re-measuring
what the widest reach is afterwards. And the cards need redrawing,
with `CARD_MARK` bumped, or everybody keeps the old pictures.

### What a scuba dance is

Settled. Staw: "the one trending on tiktok! the full one nose pinch
and legs and arms". So it is the whole move and not a gesture: one
hand pinching the nose, the other arm working, and the legs in it
too.

**The reference has not been watched.** Nobody here has seen the
TikTok, and "the full one" is doing the work. Whoever builds it gets
the video from Staw first, or builds a pass and shows him.

Nothing built, nothing started.

## No internet gets the maintenance page, worded for it

Staw, 31 December 2026:

> when you dont have internet it uses the same page design as when the
> website is under maintenance but it says you dont have internet

### Half of this is already built, and the other half is a bug

`Maintenance.tsx` already takes an `outage` prop, and `Shutters`
already shows `<Maintenance outage />` when the site cannot be
reached. `reachable.ts` decides that: three network-shaped failures
inside thirty seconds and it gives up.

So the design is in place and nothing new has to be drawn. What
`outage` changes today is only that the staff note is hidden. The
badge still reads **Maintenance** and the headline still reads
**Kobblon will be right back**.

Which means **a dropped wifi already shows this page, and it blames
Kobblon for it.** Somebody on a train going through a tunnel is told
the site is down. That is the bit to fix, and it is a wording job on a
page that exists rather than a new page.

### How to tell the two apart

`navigator.onLine`. It is only trustworthy one way round, and that is
the way round this needs: `false` means the machine genuinely has no
network, while `true` means very little. So `false` is safe to act on,
and anything else stays the outage it already says.

Three states on one layout:

- Staff shut it: Maintenance, Kobblon will be right back.
- Cannot reach the server: the outage wording it has now.
- `navigator.onLine === false`: you are offline.

Worth listening to the `online` and `offline` events too, so the page
notices when the connection comes back instead of waiting for somebody
to press Try again.

### Words

Account decisions are the calm exception and this is not one, so it
takes the ordinary Kobblon voice. Something like "You are offline!
Check your connection and come back." The Try again button already
there still does the right thing.

And it needs its own Kobby mood or the existing `construction` one
reads as the site being worked on, which is the wrong story.

Nothing built, nothing started.

## The Plunk Hat becomes a new version of itself

Staw, 31 December 2026, asked whether to retire the old Plunk Hat
(ACCS-1444) or keep both alongside the new one (ACCS-1683):

> keep only the new one but its like a new version of it but we want
> people to keep the item as theirs and if theyre wearing them then
> theyre wearing the new one while the old one is bye bye ciao bye bye

So it is not a retirement and it is not two items. **1444 stays the
item, and gets the new model.** Everybody who bought it still owns the
thing they bought, under the same id, at the same place in their
inventory, and the next time they are drawn they are wearing the new
one. 1683 goes away.

Why that way round rather than retiring 1444 and keeping 1683:
ownership lives on the item id. Point people at a different id and
either everybody loses a hat they paid 95 Brix for or every owner has
to be migrated across by hand.

### What it takes

- Move 1683's mesh and texture onto 1444, leaving 1444's name, price,
  id and owners alone.
- Redraw 1444's card. `CARD_MARK` is in `keyFor` now, so a browser
  that already has the old picture will not keep it.
- Take 1683 out of the Catalog.

### The thing to be careful about

**The new model is worse than the old one.** Rendered side by side in
December: the old 1444 is clean and crisp, the new 1683 is lumpy with
blotchy grey-blue mottling. The renderer never picks a low detail,
every path defaults to high, so it is the asset and not the drawing.

This swap pushes that model onto everybody who already owns the hat,
and there is no old copy to go back to afterwards. The model is worth
fixing before the swap rather than after.

And it touches real people's inventories, so it goes to Staw as a
tested migration and he runs it.

Not started.
