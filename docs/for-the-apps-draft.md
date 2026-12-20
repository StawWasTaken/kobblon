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

Nothing yet.

## The redesign batch (in progress)

Staw asked for a full redesign of seven pages, keeping every feature that
still works and dropping anything for a feature that is gone. Smallest
first. Done so far:

**Transactions** (`/brix`). The tab said "Brix" while the page is a list of
movements, so it says "Transactions" now, and so does the heading. The two
chip rows that floated above the page moved onto the boxes they filter: the
range sits on the chart's strip, the way-filter on the list's. "Coming in"
and "Going out" were two framed boxes; they are one box, "By kind", with a
line between the halves.

**Redeem a code** (`/brix/codes`). Shorter answers, one legal line instead
of a paragraph, the hero box no longer forced to 34rem of height, and the
questions sit in a `Slab` like every other named box on the site.

**`BrixShell`**, which all the Brix pages use, had `rounded-t-none` and a
two-pixel lift left over from a tab rail that was removed. Every Brix page
had a square top because of it. It is a plain `kob-cut` frame now. Anything
on the applications side that copies that shell should drop the same two.

**Leaderboards** (`/leaderboards`). Shorter lead. The "Players only" note
was a framed capsule sitting beside two real buttons, so it is a plain word
now, and the "12 on the board" count beside it is gone. "Where you are"
moved from under fifty rows to the top of the column, which is where
somebody looking for their own place actually looks.

**No balance capsule.** Staw: "theres no need for the capsule with ur brix
handle". `BrixShell` printed your balance in its header on all three of
those pages, a hand's width from the top bar that already shows it. It is
out of the shell, so the header is the title, the lead and whatever that
page's own action is.

**Library** (`/library`) has a new shape. The three rails down the left
are gone: the five shelves are one row of chips with their counts, on the
shelf box's own strip, and the grid has the whole width (four across at
laptop size, five on a wide screen). The numbers that were in the header
are one band of cells above it: published, visits, clips and pictures,
stickers. Same shelves, same Flicks button on Media, same folders.

**My Avatar** (`/avatar`) likewise. The wardrobe is one box: the drawers
are its strip, the search is the one control at the end of that strip, the
divisions are a plain row inside instead of a second framed bar, and the
"Avatar isn't loading correctly? Redraw" strip under the stage is a sixth
tool button in the bar. Nothing was taken away.

The Library's shelf switcher is the site's folder tabs (`Folder` in
`@/components/ui/Tabs`), not a chip row. Staw: "why didnt you use this kind
of switcher for the library". If the applications copy that switcher, it is
tabs with a panel attached, the same as the Community page.

Media folders: the tiles are `kob-cut` like every other frame, and "New
folder" is a tile of the same shape and height with a plus where the
pictures go. It was a dashed box of its own size in a row of solid ones.

**A Community's page** (`/c/:slug`). The left rail was three boxes stacked:
identity, Description, Statistics. It is one card now: cover, emblem, name,
how you get in as a chip, the join button, then a band of three cells
(members, funds, since) and the description under a rule. Nothing was
dropped. `CommunityHeader` is the component, if the Workspace draws one.
Second pass after Staw looked at it: the cover is twice the height, the
emblem is twice the size and hangs off it, and the name is on its own line
under them, so the card is one composition instead of five stacked rows of
the same weight.

**Configuring a Community** (`/c/:slug/configure`). The rail printed a line
of explanation under all seven entries; it is the name alone now, and that
line is said once at the top of the section it belongs to. The footer line
repeating the slug and the creation date is gone.

**The Communities directory** (`/communities`) is rebuilt. It was a hero
band, a rail down the left taking a quarter of the width, a heading
floating over the grid and three poster-sized cards a row. Now: one header
row with the search and Make one in it, a band of three numbers
(Communities, verified, yours), the same folder tabs as the Library, and a
grid four or five across. The card is a strip of cover, the emblem over it,
the name, the count and one line of description, so a Community that says
nothing and one that says plenty are the same size.

**The Community rail is gone.** `src/components/community/CommunityRail.tsx`
was deleted. `CommunityShell` now lives in
`src/components/community/CommunityShell.tsx` and only supplies
`NewCommunityProvider` around the Community routes, with no column beside
them. If anything on your side imported `CommunityRail`, it no longer exists;
`CommunityShell` keeps its name and its job.

**The Staff console, first pass.** `src/pages/Admin.tsx`. The board was
twenty big cards under four floating headings; it is now four `Slab` bands
of compact rows, so the whole console fits on one screen. The chrome, the
queue tiles and the Overview boxes are on the house shape and on `Slab`
rather than `rounded-2xl` cards. The panels themselves are being redone
next, so nothing inside one has changed yet.

**Inner Stock is gone from the console.** The public page has redirected to
`/about` for a while, so the panel paid out a thing nobody can see.
`InnerStockSection`, `PayRow`, `Investors` and `InvestorLine` are deleted
and `'Inner Stock'` is out of the `Section` union. `src/lib/innerstock.ts`
and its tables are untouched, so if the Workspace reads any of it, it still
answers. Nothing on the website imports it any more.

**The Staff console is a new page.** Staw read the first pass and said it
was tidied, not redesigned, so `/staff` now renders
`src/pages/Staff.tsx`, written from scratch, and the old `Admin.tsx` is
only where the panel bodies still live until each one is rewritten.
`src/components/staff/Kit.tsx` is the shape kit every panel is being moved
onto: `Panel`, `Bar`, `Field`, `Rows`, `Row`, `Band`, `Figure`, `Nothing`,
all built on `Slab`, `Select`, `Choices` and `Input`, so no panel draws its
own frame or its own dropdown. If the Workspace ever grows a staff screen,
that is the file to import.

**The console is a Kobblon page.** `PageHeader` with the mascot, a band of
`Figure`s, `Folder` tabs for the categories and `Choices` for the panels in
one, all the site's own components. Nothing on it is a shape invented for
staff.

**`Slab` draws one of Staw's icons on its own now.** `ours` without `icon`
used to hand `Glyph` an undefined icon and throw, so a box titled with one
of our drawings took the page down. Same fix as the Kit's `Figure`.

**`BackLink` is the way back everywhere now.** Staw pointed at the
homepage's one and asked for that shape: a chevron in a cut square, then
the words in bold. It already existed at `@/components/ui/BackLink`; it has
been brought up to the house shape and the staff console uses it instead of
a ghost button. Eight pages wear it, so the Workspace should use it too
rather than drawing its own arrow.

**Words is an order box now, not a list to type into.** Staw: "instead of
having a blocked words thingy, we should make it so superadmins can
directly tell it something like 'make it so self-harming words are banned'
and it'll modify blocked words, the policies pages themselves and the
moderation system". The panel leads with the order, Kobby drafts, the
superadmin ticks, and each line is saved by them through `saveFlaggedTerm`
so it lands in the staff record as theirs. The machine's own settings come
with the draft where the order asked for them.

**Two of the three are wired, and the third is not.** Blocked words: yes.
The machine's settings: yes. **The policies page: no.** Nothing writes
`/policies` from an order yet, and the panel says so rather than implying
it. That is the piece still to build between us, and round 562's question
about the nudge shape is still open.

**There is no board.** Staw: "its not practical, i hate this". The console
opens on Reports and stays one page: a sticky bar with the rank and the
three live numbers, a row of categories under it, the panels of the open
category as chips, and the work below. Every panel is two presses from
every other, and `/staff` redirects nowhere; `/staff/<panel>` is still the
address.

**New categories**, replacing the old four: Casework,
Accounts, Kobby and the filter, What everybody sees, The site itself. The
old `Section` union lived in `Admin.tsx`; the real one is now exported from
`@/pages/Staff`, and `'Inner Stock'` is not in it.

**Community pages, three new layouts.** Staw with a guild page beside
ours: "i want the layout more something like that".

- **The Communities directory** (`src/pages/Communities.tsx`) now uses
  `BrowseFrame` + `BrowseRail`, the same rail Settings and People wear: the
  ways of sorting go down the left with their counts, the advert hangs off
  the foot of that rail, and the grid takes the rest at four cards across.
  The `Folder` tabs over the grid and the band of three numbers are gone.
  Twenty-four to a page, with the design system's `Pages` row across the
  foot of the `Slab`.
- **The Community side card** (`CommunityHeader`) is three boxes instead of
  one: the identity card (cover, the emblem centred over it, the name, a
  "Leader" line, one full-width Join), then a **Description** box, then a
  **Statistics** box of label-and-value rows (Members, Funds, Getting in,
  Made). The three-cell `Tally` band is gone. The More menu moved onto the
  cover's top right so the way in gets the whole width.
- **The members page** is a wall of faces: six across on a wide window,
  profile picture, name, rank, and `Pages` at the foot. Not full avatars.

Nothing shared changed meaning here. `Slab`, `BrowseRail`, `Pages` and
`usePaged` all took their existing props.

Still to come in this batch: the insides of each staff panel.
