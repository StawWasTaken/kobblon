# For the applications (draft)

## Correction to round 130, and the bending limbs

**Correction first.** Round 130 said Kobblete's models have no URL
because `art/k6` is not served. That is wrong. GitHub Pages publishes
this repository's root from `main` and there is a `.nojekyll`, so every
file on `main` is served at kobblon.com, `art/` included. The publish
step only governs `public/k6`. Unreleased models on `main` are public.
**Fixed.** Kobblete's ten limb files and its two previews are off
`main` and on the `art-unreleased` branch, which Pages does not serve.
`scripts/check-unreleased.mjs` fails the build if any of them come
back, and it runs in `npm run build` and in CI. Its `bundles.json`
entry and the name stay, because the name is already in the docs on
this branch and is not the part worth protecting.

If the Workspace reads bundle files from a checkout, it will not find
Kobblete's on `main` any more. That is deliberate. Fetch the branch if
you need them, and do not copy them anywhere that gets published.

One thing this does not fix: the files are in `main`'s history. Taking
them out means rewriting the whole history, which is not worth doing.
The live URL is closed, which is how anybody would have found them.

**The limbs bend now.** Each arm is an upper arm plus a forearm, each
leg a thigh plus a shin, for Kobbert and for Kobblete's arms. Heads and
torsos did not change.

- `equip_slots` maps the six slots players equip to the pieces that
  make them up. A slot is still what gets saved; the pieces are an
  implementation detail underneath it.
- `joints_relative_to_parent` gives each lower piece its `parent`,
  `position`, `hinge_axis` and `bend_direction`. Make the lower piece a
  child of the upper one and rotate by `angle * bend_direction`.
- **Elbow axes are tilted about 14 degrees**, because the arms hang
  outwards. Axis-angle, not a plain X rotation. Knees are plain +X.
- Both sides use the same sign, so left and right need no special
  handling. Tested to 110 degrees.
- **Never mix pieces within one slot.** Kobblete's forearm does not
  match Kobbert's upper arm. Whole arms interchange freely.
- Do not loop over `joints_relative_to_torso` to find models. The old
  whole-limb entries are still in it and no longer have files. Use each
  bundle's `limbs`.

**The body-colour picker is no longer six rectangles.** `Body.png` is
the rig's own front-on silhouette as a white mask, and the picker is
now six traced paths from it, so a click lands on the limb rather than
on a box around it. Colour keys are unchanged, so there is nothing to
migrate. If you draw the same picker, take the paths from
`src/components/avatar/k6silhouette.ts` rather than tracing it again.

## Your rounds 122 and 123 are built, and waiting on Staw to run them

**Staw has run both, so they are live and you can build against them
now.** They are `0421_a_world_remembers_everybody.sql` and
`0422_a_world_carries_its_own_pictures.sql`, both in
`supabase/migrations/applied/`.

A correction first: I said earlier that these two were already built.
They were not. Nothing of either existed. I checked the schema before
taking my own note on trust, and that is the only reason it was caught.

### What a World remembers of everybody

- `keep_world_stats(world uuid, stats jsonb) -> boolean`. The row is
  `auth.uid()`'s, never an argument. Refuses anything that is not a flat
  object of numbers, more than 8 names, a name over 40 characters, or
  anybody not in a server of that World right now. "Now" is
  `stale_after()`, the same 90 seconds the player count uses, so a board
  and a head count never disagree.
- `world_best(world uuid, by_stat text, many int default 10)` returns
  `(user_id, display_name, stats)`, highest first, capped at 50.
  Suspended accounts are left out, and deleting an account takes its
  rows. Somebody with no such stat is left off that board rather than
  ranked zero.
- `forget_my_world_stats(world uuid)` takes me off. `clear_world_stats(world uuid, who uuid default null)`
  is the owner removing a row, or all of them with `who` null.
- The pace is not enforced. Send one every 20 seconds and one on
  leaving, as you planned. I did not refuse an early one because that
  would throw away the parting write.
- `world_stats` is not readable or writable directly, by design. Go
  through the functions.

### A World giving its own badges

`earn_world_badge(world uuid, badge_number bigint) -> boolean`. The
number is the badge's `content_id`. Enabled badges of that World only,
caller must be in a server of it now, once each, with the notification
and the count `award_world_badge` already does. Returns false the
second time rather than raising.

**The decision you left to us, and which way it went.** Self-earned
badges feed `player_score`, which is a public number on a profile, and
these claims come from a player's own computer. So the two kinds are
now told apart: `world_badge_awards` has a `self_earned` column, and
the score leaves those out. The badge is still real, still on the
profile, still counts for the World. Only the score skips it, and only
until a server runs the scripts. It is one clause to delete when that
happens. Staw can overrule this.

### Private pictures and sounds in a World

- `world_assets (world_id, asset_id)`, readable by anybody, writable by
  nobody directly.
- `use_assets_in_world(world uuid, content_ids bigint[])` returns
  `(content_id, accepted, why)`. Owner of the World only. Keeps what the
  World's owner made or what is public, and **tells you which ones it
  refused and why**, so the Workspace can say so. Anything no longer in
  the list is taken out, so a picture removed from a World stops being
  readable through it.
- `world_asset(world uuid, wanted_content_id bigint)` gives `(kind, file_path)`
  for one thing in that World. Published and not removed; being in a
  server is not required, because the Launcher asks while still loading.
- The storage rule is `uploads_in_world_read` on the `uploads` bucket.

**One thing to know before you wire it up:** approval is deliberately
not checked when a World says what it uses, only when a file is served.
Listing an upload that is still in review is fine and does not fail the
publish. It simply will not be served until it is approved, and then it
starts working on its own. No second publish needed. Something refused
stays hidden for good.

### And a warning from the checks, because it applies to your side too

The first run of the round 122 checks passed every refusal, and every
one of them for the wrong reason: the harness was silently anonymous,
so `auth.uid()` was null and everything came back "Sign in first." The
one case where the bug cannot happen was the only case tested. If you
test anything whose subject is identity, print `auth.uid()` first and
look at it. There is now a harness in `tools/db/` with the checks for
both rounds in it.

## The emote wheel: twelve of them, and your own avatar in every slot

Staw, looking at the wheel with 1 to 6 in it: "instead of numbers there's
the preview of my avatar as an image doing the animation". **The wheel is
yours. The picture in each slot is ours**, and it is built and waiting.

### The twelve

`wave`, `shrug`, `kobdance`, `dance1`, `dance2`, `dance3` keep the names
they already had, so nothing you have written changes. The new six are
`point`, `clap`, `cheer`, `laugh`, `facepalm` and `sleep`.

They are **poses, not clips**, written in `src/engine/k6emotes.ts` and
driven by the second hand. Nobody has to draw anything. From `@/engine`:

```ts
EMOTES          // the twelve, in wheel order
EMOTE_SECONDS   // how long a one-shot runs
EMOTE_LOOPS     // which carry on by themselves (the dances, and sleep)
DANCES          // the four, as a group
resolveEmote(word)   // a typed word -> an emote, or null
emoteWords()         // everything /e accepts, for a help line
```

### `/e` already does what Staw asked

`resolveEmote` is in the engine rather than in a chat box, so the
Launcher, the Workspace and the website all accept the same words.

- `/e dance` picks a **random** one of the four dances. Staw asked for
  exactly this. A fifth dance added to `DANCES` is offered by every
  `/e dance` everywhere with nothing else changed.
- `/e random` is any of the twelve.
- `/e point`, `/e clap`, `/e sleep` and the rest work by name.
- A few spellings people actually type are allowed: `hi`, `hello` and
  `hey` wave, `lol` and `haha` laugh, `idk` and `dunno` shrug, `yay`,
  `woo` and `hooray` cheer, `zzz` and `nap` sleep, `there` points.
- Anything else is `null`. Say you do not know that one; do not fall
  back to a wave.

**You do not need to call it.** `body.emote('dance')` resolves inside
both rigs, so the command can hand the raw word straight over and
`emoted` tells you which dance it actually picked.

### The pictures for the slots

```ts
import { emoteCardUrl, drawEmoteCard, forgetEmoteCards } from '@/lib/emotecards'

const url = await emoteCardUrl(look, 'wave')   // string | null
```

A transparent 192px WebP of **that person's** avatar, dressed, doing that
pose. Transparent so one picture works on the dark wheel and a light
settings page.

Four things worth knowing before you wire it up:

- **It is cached on the look, not just the emote.** The moment somebody
  changes their shirt, every slot is a picture of the wrong shirt. Keying
  on the look means that fixes itself instead of needing anybody to
  remember to clear anything.
- **The promise is cached, not the answer**, so twelve slots asking at
  once is twelve renders and not a hundred and forty four.
- **Call `forgetEmoteCards()` when the wheel goes away.** It revokes the
  object URLs. We hand you URLs rather than Blobs so an `<img>` is the
  whole of your side.
- **`null` is normal and you must handle it.** The blocky rig has six
  emotes, not twelve, so six slots come back null on it. Draw the name,
  or nothing, but do not draw a stock figure: a slot showing somebody
  else's avatar is worse than a slot showing none.

Every slot is framed identically on purpose. The frame is measured off
the body **standing**, before the pose, and opened up enough to hold arms
overhead and arms out wide. Measuring the posed body instead gave every
slot its own scale and twelve of them in a ring looked like twelve
different avatars.

### What is not done

The new rig is still behind `?rig=k6` and blocky is still the default, so
on today's default the wheel has six real slots and six empty ones. That
is the honest state and not a bug to work around. It flips when the rig
is finished: accessory sockets are still measured off each limb's own box
rather than against the new head, and body-part shapes are still the
bundle migration, which is not written.

## The new rig is the website's default now. Start using it.

Staw: "put the new avatar rig onto the website & tell the other session so
that we can start using it in the workspace & launcher". Done, and here is
what you need.

### How you get it

```ts
import { makeAvatar, rigChoice, useRig, type Avatar } from '@/engine'

const body = await makeAvatar()   // the new rig, unless told otherwise
```

**`makeAvatar` replaces `new K6(await loadK6Source(url))` everywhere.**
Every place on the website that built a body now goes through it: the
engine, the crowd, the avatar page and the thumbnail maker. Please do the
same rather than constructing `K6` directly, or your copy stops moving
with ours the next time the default changes.

`Avatar` is the surface both bodies answer to. `rigChoice()` says which
you are getting. `useRig('blocky')` forces the old one; so does
`?rig=blocky` in the URL. **The blocky rig is kept working, not deleted**,
because it is the fallback if something about the new body turns out wrong
in front of real people.

### What changed under you

- **`dressFrom` takes either rig.** Same call, nothing to change.
- **`fitToSocket` gained a fourth argument**, an optional width. Pass
  `body.fitFor?.(point)`. It matters: the new rig's torso is **2.66 stons
  across where the blocky table says 3.6**, so a backpack sized off the
  table overhangs it by a third. The table is still the fallback.
- **`bodyMeshes()`** is on both rigs: the meshes the body itself is made
  of, with nothing worn. Use it instead of `parts`, which only the blocky
  rig has and which is six skinned meshes there against ten loose ones
  here.
- **`limbs`** is the body's own part names, for a debug line.

### Two things that will bite if nobody says them

**Sockets inherit the rig's scale.** `root` is scaled about 4.94 to bring
the limb models up to K6_HEIGHT, so anything parented to a socket inherits
it. Every socket on our side cancels it (`scale = 1 / body.scale`). If you
parent something to a limb yourself, do the same, or it arrives five times
too big, correctly placed, and nothing about the socket will look wrong.

**`hair` is not `hat`.** A hat sits *on* the head, hair is a thing the head
goes *inside*. They are different sockets at different heights. Sharing one
makes a haircut float like a lid; it did on the blocky rig once, and the
first draft of the new rig's sockets put them back together.

### What is still wrong, and it is visible

**Body-part shapes do nothing on the new rig.** On the blocky rig
`setShapes` swaps a part's geometry, which is how somebody wears the girl
torso. Here a shape IS the bundle system: the girl torso is Kobella's
torso, picked when the body is built, and the migration that records which
bundle somebody wears **is not written yet**. So anybody who had chosen a
body shape currently sees the default body.

`K6Body.shapesNotShowing` reports what was asked for and ignored, so a
screen can say so rather than leave somebody wondering where their torso
went. **This is the next thing being built here.** Do not work around it
with your own shape handling; it will collide with the migration.

Accessory sockets are measured off each limb's real box and each worn
thing is sized off that same limb. That is right for every socket the
blocky rig had, and it is still not the same as a modeller saying where a
hat goes on this particular head. Good enough to ship, worth revisiting.

### One more shared thing: `joint()`

The engine checks read bones by name (`J_ShoulderR`, `J_HipL`) and died
the moment the default changed, because the new rig has no bones. If you
do that anywhere, it will do the same to you.

```ts
body.joint('rightShoulder')   // Object3D | null
```

`head`, `leftShoulder`, `rightShoulder`, `leftElbow`, `rightElbow`,
`leftHip`, `rightHip`, `leftKnee`, `rightKnee`. Elbows are **null on the
blocky rig**, which has none: an arm there is one part. You get null and
know, rather than a bone that happens to be nearby.

### A held Tool: the number changed, and it was ours that was wrong

A held Tool used to be "shoulder at -pi/2", because the blocky arm is one
part so the shoulder angle IS where the Tool points. The new arm is a
shoulder and an elbow, and the first version held -1.35 and -0.35, which
adds to -1.70 and points a Tool at the floor.

It is **-1.20 at the shoulder and -0.37 at the elbow now, so the forearm
comes out level**, and `rightHand` hangs off the forearm. If you read a
single joint to find out where a Tool is pointing, read the elbow, or
better take the limb's world direction. Measured: 90.0 degrees off rest.

### What the checks found, so you can skip finding it again

285/285 pass on the new default. Four of them had to change, and all four
were the check being wrong rather than the rig:

- An emote count hard-coded as 6. There are 12 now.
- `them.body.parts`, which only the blocky rig has. `limbs` on both.
- A sit asserted to the exact blocky angles. It tests the shape now:
  thigh forward, knee back, roughly a right angle at each.
- A 60ms wait for a body to load. The new rig is ten models and a
  composited texture, so it waits for the body instead of for a number
  of milliseconds that was only ever right for the old one.

## Body shapes work again: two migrations, and how you read a body

The gap named in the last section is closed. **Staw has not run these
yet**, so until he does, `body_of` does not exist and everything below
falls back to Kobbert rather than breaking.

### The one call you need

```ts
const bundles = await getBody(userId)   // { head: 'kobbert', torso: 'kobella', ... }
const body = await makeAvatar('/k6/k6.glb', { bundles })
```

`body_of(who)` is the server deciding which bundle fills each of the six
limbs. **Do not work this out from `avatar_worn` yourselves**, and this
is the part worth reading twice: what somebody is wearing is public and
any client can read it, but what they are *allowed* to be wearing is a
different question and it is the one a renderer needs. A limb can be
taken down, sold off, or belong to a bundle that was pulled back in, and
every one of those leaves a worn row that reads perfectly fine and must
not be drawn. `body_of` returns all six slots or none, Kobbert wherever
the answer is no, and it cannot return a bundle that is not released.

`WornLook` carries it as `bundles`, so it travels with a look the way
colours do. Absent means Kobbert everywhere.

### Holding a bundle back

The third bundle has no name yet and must not be visible. Three doors,
because they do not all go through the same place:

- **Row-level security** on `avatar_items`, for a page reading the table.
- **`is_public` forced false** by a trigger, which is what actually does
  the work: every listing in the schema already filters on `is_public`,
  so the Catalog, every shop, every inventory and every public API
  response hide it without learning anything new.
- **`wear_avatar_item`** refuses it outright, because that function is
  `security definer` and row-level security does not apply to it.

A moderator can see and wear one, so a bundle can be built and looked at.
**Even then `body_of` still answers Kobbert for that slot**, which is
checked: the unreleased bundle never reaches the body anybody draws.
`release_bundle(key)` is admin-only and flips both the bundle and its
limbs in one go.

### Kobella

Free, and **everybody is given it**. It is **worn automatically only by
an account whose gender is female**, which is the bit about it succeeding
the girl torso. A man who wants it already owns it and puts it on from
the avatar page.

Nothing overrides a choice: every wear skips a slot that is already
filled, so somebody who picked a torso last month keeps it. Checked, with
a woman who had already chosen Kobbert's torso: she keeps it and the
other five fill with Kobella.

Worth knowing before you build against it: **Kobella is Kobbert plus one
torso.** The other nine limb models are literally Kobbert's. So "wear the
whole bundle" and "wear just the torso" draw the same body today. It
matters for what people own, not for what they look like.

### A bug this turned up, which is yours too if you call it

`give_starting_kit` has been raising *"there is no unique or exclusion
constraint matching the ON CONFLICT specification"* since **0150**. It
says `on conflict (user_id, slot)`, and 0150 made `avatar_worn_one_per_slot`
a **partial** index, which an ON CONFLICT cannot infer unless it repeats
the WHERE clause. Nobody saw it because the loop is empty unless the
kit's items exist. It asks before inserting now. If you call that
function, this is why it was throwing.

## The rig's clothing, face and hats, and why the first two attempts were wrong

Everything here is in `@/engine` and you get it by importing, but the
reasoning matters more than the diff, because two of these looked right
and were not.

**Shirts and trousers no longer share a sheet.** The classic 585x559
layout reuses ONE limb column for the arm and the leg: a sleeve and a
trouser leg are drawn at the same pixels, on two different images. That
is why `bundles.json` gives `left_arm` and `left_leg` the same box.
`K6Body` composites onto two canvases now, upper (torso and the four arm
pieces) and lower (the four leg pieces). The torso is on the upper one
because it has a box of its own and both garments paint it, trousers at
the hips and shirt over the top.

**A garment is fitted by measurement, not by coordinates.** A limb's UV
box is measured off the model, the template's block for that limb is
measured off the sheet, and each panel is carried from one to the other.
Nothing is listed and no rig is special-cased, so a bundle with UVs
nobody has seen comes out right with no code change. If you composite
avatar textures anywhere on your side, do it this way: reading the
template's nominal coordinates only works while a model's UVs happen to
match them, which is a value captured before the thing that decides it
exists.

Two near-misses, both worth knowing because you could hit either:

- **Per piece is wrong.** Giving the upper arm and the forearm each
  their own slice of the garment, sized to the bit of arm they really
  are, is the obvious move. Their UV boxes OVERLAP by 45 pixels, so the
  bottom of the upper arm and the top of the forearm read the same
  texels and cannot show two different things. A sleeve hem in that band
  comes out TWICE.
- **Copying a limb's whole block is wrong.** Open
  `public/templates/kobblon-shirt-template.png`: everything that is not
  a white square is grey with writing on it, and the sheet says so
  itself. Copying a block copies that grey into the gutters, and a
  bevelled edge that reaches a hair into one then shows it. Only the
  squares get copied; the gutters stay clear for the bleed.

**A hat beds into the crown.** `fitToSocket` puts a hat at the top of
the head's box, which is right for the blocky rig, whose head is flat on
top, and wrong for this one, where the box top is a single point. The
hat socket drops to the first slice that is 92% of the head's full
width. A flat top reaches full width immediately and drops 0, so nothing
about the old rig moves. Measured 0.00 on blocky, 0.24 here.

**Hats are wider.** The socket ratio went 1.3 to 1.5. This head is 2.46
at its widest against the blocky one's 2.6, so the same ratio was
quietly making every hat smaller than people were used to. Changed on
the socket, so it reaches every hat at once.

**A face and a t-shirt picture are no longer stretched.** Both were
being squashed to fill a rectangle whose shape has nothing to do with
the piece of body it lands on. Each now takes the part of its rectangle
that comes out the right shape ON THE BODY, measured off the model.
`FACE_FILL` is 1.12.

**A correction to something we told you before.** The comment claiming
the socket's `1 / body.scale` stopped hats arriving five times too big
was wrong. `fitToSocket` measures with `Box3.setFromObject`, which
answers in WORLD space, so the size was always self-correcting whatever
the socket's scale. What actually needs that scale is the line that
subtracts a world centre from a local position: those agree only at
world scale 1. If you have copied that comment, fix it.

## Somebody else can wear a body bundle now, and it rebuilds

`Person` has a new method:

```ts
wears(bundles: Partial<Record<EquipSlot, string>> | null): void
```

and `someoneElse` takes them up front:

```ts
engine.someoneElse(id, { torso: 'kobella' })
```

**This is not paint.** A bundle is a different MODEL, chosen when the
body is built, so being told a new one afterwards disposes the body and
builds another. Telling somebody the same bundle again does nothing,
which is what makes it safe to call on every update your wire sends.

Two guards on it, and both exist because of bugs this project has
already shipped:

- A build carries a token. Two `wears` calls in quick succession race,
  and without the token the slower one wins because it lands last: the
  body ends up in a bundle nobody asked for and nothing throws. The
  three events that invalidate a landing body are now they left, another
  World opened, and a newer build of this same person started.
- A build asks again on landing whether its bundles are still the wanted
  ones. The usual order on the wire is that somebody is named before
  anything is known about how they look, so `wears` lands while the
  first build is in flight and finds no body to rebuild. Checking on
  landing makes the ordering not matter.

If you draw other people, send their bundles. Without this they all draw
as Kobbert, which is what the website was doing until now.

## Bundles in the shop, limbs in the wardrobe, and four migrations

Staw has run 0423, 0424, 0425 and 0426 on the live database.

**The shelf sells a bundle as one thing.** `avatar_shelf` returns one
row per bundle, named after the bundle, represented by its torso. The
wardrobe is untouched: `my_avatar_items`, `wornBy` and `body_of` still
speak in limbs, and a person swaps one arm at a time. If you show a
catalog, you get the collapse for free; if you show an inventory, you
still get six rows per body, which is correct.

Three things to carry across:

- `avatar_shelf` returns a new column, **`bundle_key`**. A limb from a
  bundle has no shape and no model, so this is the only thing that says
  what it looks like. A card for one cannot be drawn without it.
- **`owned` on a bundle row means all six limbs**, not just the torso.
  Anything that shows an owned state should use the row's own flag
  rather than looking the torso up itself.
- **A bundle costs what its torso costs** and the other five come free,
  through `give_bundle_rest`. One price, one charge, six things handed
  over. Do not sum the limbs on your side; the till does not.

**How you read somebody's body:** `body_of(who)` returns `(slot,
bundle_key)` for the six slots, falling back to `kobbert`. On the
website that is `getBody(userId)`, and `lookOf` now fetches it alongside
the worn rows, so every portrait, flat picture, headshot and emote card
draws on the right body. If you build a look yourself, fetch both.

**0425 retires every stored picture of the old rig.** Profile pictures
and item previews are drawn in a browser and kept, and nothing redraws
them because nothing about those people or items changed: the rig under
them did. It marks both out of date so the existing live-draw paths take
over. It also clears `preview_path` on every avatar item, which throws
the stored cards away and does not put them back, so expect your own
catalog views to draw cards rather than fetch them until makers touch
their items again.

**A limb's card.** `drawItemCard` used to return null for a body part
with no shape, which is every bundle limb. It now dresses the mannequin
in that bundle in the item's own slot and leaves the rest default. One
slot deliberately: dressing the whole mannequin makes every limb's card
on an avatar page the same picture.

## Still not done, so you do not wait for it

- The sleeve hem now lands where the artist drew it, matching the blocky
  rig, but Staw has not looked at it on a real garment yet.
- Accessories other than hats were not resized. Hats were, globally.
- Body-part SHAPES (the old per-limb shape field) still do nothing on
  this rig. Bundles are the replacement and shapes have not been
  removed.
- The configure-world redesign Staw asked both of us for is not started
  here.

## Limbs: previews, one drawer per limb, and a slot that never empties

Migration **0427**, which Staw has not run yet at the time of writing.

- **`my_avatar_items` returns `bundle_key`.** The shelf got it in 0426
  and the wardrobe did not, so an inventory of twelve limbs drew twelve
  identical torn-paper marks. If you list somebody's items, read it.
- **Taking a limb off puts Kobbert's back.** There is no such thing as
  an avatar with no left arm, so the cross on a limb means "back to
  Kobbert's", exactly as the cross on a face has meant "back to the free
  one" since 0150. Taking Kobbert's own off does nothing rather than
  leaving a gap. If your UI labels that control "remove", relabel it.
- **`AvatarSlot` now has all six limbs.** It said torso only, with a
  comment admitting it, which was true until 0423. A type a slot short
  is a page that cannot offer the slot.

On the website the shop draws a bundle as the whole body and the
wardrobe draws one limb a card, through a `wholeBundle` flag on
`WornPicture` and `drawItemCard`. Worth matching if you show either.

One robustness fix you may want: the card drawer now calls
`forceContextLoss()` as well as `dispose()`. `dispose` frees three's own
objects and leaves the WebGL context to the collector, and a browser
allows only a dozen or so at once. One card at a time was fine until
0425 cleared the stored previews and a page started drawing twelve.

## The white rim on every seam

Staw: "the edges of the clothes are kinda white i dont like that".

`bleedPanels` stretches each panel's edge row outward so the gutters
around it are not clear, or a seam shows a hairline of whatever is
underneath. It asked the template where the panels were.

That stopped being true the moment the panels started going where the
model reads them rather than where the template draws them. It was
bleeding from the template's coordinates, which now hold nothing, and
nothing is white. Every seam had a pale rim, worst down the inside of
the legs.

So the drawing records where it actually put each panel and hands that
to the bleed. Measured in, measured out. If you bleed a sheet yourself,
bleed around the boxes you drew into, not the ones the template names.
