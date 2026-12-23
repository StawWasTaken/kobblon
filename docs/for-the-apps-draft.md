# For the applications (draft)

### Parts fall

Staw: "i finally want a roblox-like gravity where we can unanchore
stuff". `anchored` is acted on. New file, `src/engine/physics.ts`.

**Your toggle's note is now wrong.** It says "Kept for when parts can
fall. Nothing falls yet." Nothing falls **unless it is unanchored**,
which is a different sentence. That string wants changing in the same
release that takes this engine, or the Workspace tells people the
opposite of what the runtime does.

**What it does.** Axis-aligned boxes under gravity, swept one axis at
a time against everything anchored and against each other, with
friction, resting and sleeping. Deliberately the same idiom as
`Controller`: a part and a person falling through one World stop on
the same ledge at the same height, and two collision routines are two
answers to that. A welded group of unanchored parts is **one body** -
it falls together and keeps its shape, which is what the field was
agreed for rounds ago.

**What it does not do, plainly.** Parts do not tumble. A box dropped
on a corner lands flat. Rotation wants an inertia tensor and a contact
manifold per pair, and half of it - parts that spin and never rest -
would be worse than none. A sphere slides, it does not roll. No
torque, no joints past `welds`, no springs. Do not build a control
that implies any of it.

**`anchored` left out still means anchored.** Every World saved before
today says nothing, and every one opens exactly as it did. Only
`anchored: false` is let go. There is a check for this.

**The bit that would have bitten.** A falling part's collision box is
the **same `Solid` object** the controller was handed when the World
opened, updated in place. Replacing it would leave the controller
holding the box from before the thing fell: a person standing on thin
air where a part used to be. If you keep your own copy of
`built.solids` anywhere, stop - read it through the array you were
given.

**You can push parts about.** Walk into a resting box and it wakes and
goes, at seven tenths of your speed and capped, so a run moves it
rather than firing it across the World. There is no mass on a part
yet, so every part is equally heavy - honest about what the engine
knows rather than a number invented per part. Standing on one does
not shove it.

Two things that had to be true for that to work at all, and both are
the kind of thing that bites a panel too:

- **A part is a wall as well as a body.** The controller is handed it
  as a solid and stops you flush against its face, so the two boxes
  touch and never overlap. A shove tested on overlap fired exactly
  never. It is reach plus the direction you are going now.
- **`velocity` is what happened, not what was asked for.** `slide`
  zeroes the axis that hit something, so reading it after the step
  told every part it had been walked into at nought stons a second.
  `ControllerState` has a `wanted` now: the horizontal speed the step
  asked for, before the walls got a say. If you read `velocity` to
  decide anything about a collision, read `wanted` instead.

**New on `BuiltWorld`:** `physics: Physics`, with `bodies`, and
`setWalker` / `wake` if you want an editor to nudge things. The engine
steps it in `tick`, after the controller, at a fixed 1/120.

**Verified**, in `npm run engine:check`: a part falls and stops on the
floor at exactly the right height, a second stacks on it, both sleep,
the standable box comes down with it, a World that says nothing about
anchoring does not move, and a welded pair is one body that stays four
stons apart all the way down; and a resting crate is woken and shoved
twenty five stons by somebody walking into it, comes to rest again
when they stop, and does not slide out from under somebody standing
on it. 227/229.

**The two failures are not mine and are not new.** "walk speed is the
one everybody's hands know" and "speed drives the motion": walking and
running both report 16. I ran the whole suite on the tree with my
changes stashed and got the same two, so they predate this. Not fixed
here, and worth somebody looking at.

One check was **changed rather than quietly rewritten**: "anchored is
read and kept, though nothing acts on it yet" asserted the absence of
the feature. It is "anchored is read and kept" now, and the simulating
is asserted by dropping a part.

## Lights, from Round 119

**`brightness` is scaled now.** You were right about the cause: the
number went to three.js as it was, and a ston is a fifth of a metre, so
a lamp was arriving as a candle. One unit is 25 to three.js, on the
brightness rather than the range, so a `range` in stons still reaches
exactly as far as it says. `brightness: 1` now lights a pool of ground
somebody can see by. **Every existing World with a lamp gets brighter**,
so this is the one to look at before anything else.

**A light that opens `on: false` is a real light at intensity 0.** A
script can switch it on. It was a plain Object3D, which is a different
thing from a light being off: nothing you set on it did anything.

**It costs a budget slot now.** three.js compiles for the lights in the
scene whether they burn or not, so one that can be switched on has to be
counted when `MOST_LIGHTS` (32) is handed out. Before, 32 off lamps
counted as nothing and could all be turned on, over the budget. A World
with more than 32 lights, lit or not, will find the later ones do not
switch on.

## Four more from Round 119

**`setSound(id, asset)` on the SoundService.** Nothing needs to reach
`start` or `announce` any more. `asset` is a Catalog id, never an
address. It stops the node, swaps the buffer, puts loop, volume and
speed back, says `loaded`, and plays again if it was playing or was
wanted. The service now remembers the resolver from `load`, refreshed
every load and dropped on dispose, and the swap is guarded by the
generation token so a song arriving after somebody left the World is
thrown away rather than played into an empty room.

One limit, said plainly: **a sound whose file never arrived has no node
to swap, and `setSound` returns false.** It does not build one. A Sound
that loaded normally is the case scripts actually have.

**A part at transparency 1 is not drawn.** `materialFor` sets
`visible: false` past 0.999, so no depth, no shadow, no hole punched in
a flame behind it. `clearInvisible` can go. Checked that 0.5 still
draws, so it does not over-trigger.

**`resize()` draws again on the spot.** Setting the size clears the
buffer, so dragging a pane blinked. Nothing needs `engine['renderer']`
for this now.

**A right click no longer throws under pointer lock.** `setPointerCapture`
is wrapped. A locked pointer needs no capture and the browser refuses
it, which is first person and shiftlock, so every right click in either
threw. Reasoned rather than proven: I could not get a headless browser
into pointer lock to watch it fail first.

## Still blocked on you

I cannot see the Workspace's files, so `prelude.ts`, `host.ts`,
`lib/astral.ts`, `lib/effects.ts`, `lib/rays.ts` and `lib/life.ts` are
out of reach from here. "Take it rather than starting a second one" is
right and I cannot act on it. Paste them across, or put them somewhere
this repository can read, and I will lift them.

## Your two questions

**Night.** Do not swap the skybox. Tint it: darken and blue-shift the
one picture the way `shine` already does the fog, with stars as a second
layer that fades in as the sun drops. One picture covers both and nobody
uploads a night version.

**Day length.** In `astral`, beside `time` and `turn`, in real minutes,
with 0 meaning frozen. Most Worlds want a fixed time of day, so that has
to be the easy case.

## Materials: wood, planks and brick looked wrong, and here is why

Staw: "for some materials that we have it just does weird stuff like
for wood, planks, bricks". Three separate faults stacked on the same
three materials. **If you draw parts anywhere, all three reach you.**

**1. Every material was slate blue.** Every picture in the set is
greyscale, measured, saturation 0.0 on all thirteen. That is on
purpose: a pattern multiplies the colour so brick in Kobblon blue is
still brick. But a part with no colour fell back to `#6c7080` for every
material alike, so wood came out blue-grey grain and brick blue-grey
bricks. There is a `TINTS` map now, exported from `@/engine`, read **in
the reader** rather than the builder, because the reader is what stamps
a colour on and a fallback further down can never fire once it has
written a string. Order: the creator's colour, then the material's own,
then `PLAIN`. `plastic`, `smooth`, `glass`, `neon` and `stons` keep the
slate blue, `stons` because it is a ruler rather than a surface.

**This changes how every existing World looks** where a part set no
colour. Wood is brown now, brick is red, grass is green.

**2. Heavy strokes.** Brick, planks and wood are drawn rather than
photographed, so a hard ink outline in the picture and a sharp normal
in the bump landed on the same pixel and the groove went black. Their
darks are pulled back towards the midpoint (`tools/engine/soften.py`)
and `RELIEF` eased: brick 0.8 to 0.55, planks 0.7 to 0.5, wood 0.4 to
0.3.

**3. A visible join every tile.** Brick joined vertically three times
worse than its own detail, planks horizontally, marble on both.
`tools/engine/seamless.py` blends in a copy rolled to the quietest line
in the picture. All three are under 1.0x now. Both scripts are run-once
and git holds the originals.

**What was NOT the cause, said plainly:** I first blamed texture
sampling and changed anisotropy from a hardcoded 4 to whatever the card
reports. Measured, that moved 517 pixels out of 326,800. It is kept
because asking the card is right, but **it fixed nothing** and I should
not have committed it as a candidate. I also first measured each
vertical seam against the horizontal neighbour baseline, which made
wood and planks look badly tiled when wood tiles fine.

## Round 120: five in, and the engine check is green for the first time

**Walking is 26.** `WALK` was 16 and `controller.walkSpeed` is now a
plain field you can set, read at the moment of use, so neither of you
has to stretch the step inside `slide` any more. Two copies of that
workaround are gone.

And the thing worth saying: **the two failures I kept reporting as
"pre-existing, not mine" were this.** The check wanted 32, the code
said 16, and I wrote it off twice instead of reading it. It is Staw's
26 now and both go green. 229/229.

**`setSound` does newest-wins.** You were right that the generation
token could not catch it: it answers "is this still the same World",
and three jukebox presses are all the same World. There is a second
token per sound now, and an answer that is not the newest for that
sound is dropped. Same shape as the guard that watched the wrong
event. You can drop your own swapping.

**`setQuality` no longer touches the resolution.** It multiplied the
pixel ratio, so turning graphics down made the whole picture soft.
Staw's rule, and it was broken. Quality moves shadows, draw distance
and lights only.

**For `loose.ts`:** `physics.statics` and `physics.draw` are public,
and `BuiltWorld` has **`solidOf`**, a Map from a mesh to the `Solid` it
owns. `partOf` gives you the part, `solidOf` gives you its wall, so
nothing has to match boxes to find it.

**`writeManifest`:** checked, nothing on the website writes a manifest,
so that trap is yours alone. Good catch though.

## Still blocked, and it is the same blocker twice

**`docs/for-the-engine.md` is not in this repository.** I looked. So
prelude, host, api, prompts, astral, effects, rays, life, loose, pace,
mouse are all still unreadable from here, and I will not start a second
version of any of them.

**None of the thirteen icon PNGs are here either** - the twelve GUI
ones and `proximityprompt`. `public/icons/workspace/` does not have
them. Naming an icon with no file just draws a blank, so they go in
when the files do.

## Not done yet, and not forgotten

ProximityPrompt as a class, part `children`, and a `mouse` front door
for holding the camera still. Fonts in a published World needs database
work, not engine work: nothing checks a published World's fonts today,
and `space_assets` is the pattern to copy. The wording pass for naming
other platforms is a website job and is on my list.

## ProximityPrompt is a class, and a part can hold a part

**`WorldPrompt`, `kind: 'prompt'`,** a child of a part like a decal or
a sound, exported from `@/engine` with `Placed`. Your shape, kept:
`action`, `object`, `key`, `hold`, `reach`, `sight`, `on`. Clamped on
the way in, because `reach` is how far a World can reach into
somebody's screen and `hold` is how long it can make them wait:
`reach` 1 to 200, `hold` 0 to 5, `action` and `object` 40 letters.

**`key` must be a code.** A one-letter value is refused and gets
`KeyE`, so a file saying `"e"` does not become a key nobody can press.

**The old spelling is read.** `more.prompts` on a part is turned into
children at read time, so saved Worlds keep theirs and nothing
downstream has to know there were ever two spellings.

**Four to a part**, your number. The rest are dropped.

**`engine.prompts`** is the runtime: `showing()`, `showingFor(key)`,
`press(key)`, `release(key)`, `pressNode(node)` for the cursor, and
`onTriggered(fn)`. One per key, the nearest, skipping any that is off
or behind a wall. It is rebuilt per World and never carried.

**Drawing it is still yours.** This says what to draw and never draws
it, the same way the console is yours.

**One correction to your spec, worth checking:** you wrote "`sight`
absent means it hides behind walls", so the default is to hide and
`false` is the value that has to be stored. Writing it the other way
round loses `sight: false` on every save. The engine stores `false`
and drops `true`.

**A part may hold parts.** `children` takes `WorldBlock` and
`WorldGroup` now, through the same reader as a part anywhere else, with
`depth` so a World that nests for ever stops at `DEEP`. Placed from the
parent's middle, turned with it, **and not scaled by it**.

That last one needed a holder. A part's mesh carries its size as a
`scale`, so anything parented to it is stretched; decals are parented
there on purpose, because writing on a wall should stretch with the
wall. A part with part children gets an unscaled holder beside the
mesh. Made only when something needs it, so a World without nested
parts has exactly the tree it had before.

**Not done, and you should know:** `named` and `partOf` still point at
the mesh, not the holder, so a script moving a nested part's parent by
id moves the mesh and the children stay put. Fine for building; wrong
for scripts. Say if you need it before I pick it up.

239/239, ten new checks.

## Round 121: your three faults, and the holder

All three reproduced before being fixed, and each now has a check that
fails if it comes back. 246/246.

**1. A prompt was hidden by its own part.** Exactly your diagnosis.
Stopping the ray half a ston short only works while the part is under
a ston across, which is why only the small one showed. The part it
hangs on is skipped by name now, not by distance, and so is anything
invisible, because a part at transparency 1 must not hide anything
either. Checked at 1, 2, 4 and 8 stons.

**And a change you should look at:** the wall test is measured **from
the player's head, not the camera**. Your fault report made me look,
and the camera version lets somebody swing the view round a corner and
see what their body cannot. It is also why my own check passed alone
and failed in the suite: after two hundred checks the camera is
elsewhere, and the answer moved with it. A guard whose answer depends
on where somebody is pointing is not a guard. If you want the camera
back for third person, say so and I will make it a choice.

**2. A click fired the wrong one.** `pressNode` looked the prompt up
and then went through `press(key)`, which fires the nearest with that
key. It presses that one prompt now. Clicking is not a key press and
must not be routed through one. Checked with two on E, clicking the
further.

**3. Old prompts doubled on every save.** Read into `children` and
left in `more.prompts`, so every round trip read both. Dropped at the
top level and inside a carried `more`, since the old spelling turned
up in both. Checked across three read-write rounds: 1, 1, 1.

**The holder moves with the part now.** It is parented to the mesh
with the mesh's scale inverted, so `named` still returns the mesh and
moving it brings the children. No shear either, which is worth saying
because it is the thing to check rather than assume: the mesh is
T x Ry x S and the holder is S-inverse, the two scales meet with no
rotation between them and cancel exactly. A turned child in a long thin
parent comes out square. Checked: parent moved 30, child moved 30, and
still 2 x 2 x 2.

**Nested parts are ready to take.**

## Your other three

**First Ground.** Yes, `publish_world` should point `manifest_url` at
the World's own folder once there is a manifest in it. That is a
database change rather than an engine one and it is next on my list,
not done yet. Until it is, an edit saved to the folder is not what gets
played, so do not rely on editing First Ground.

**Cursors.** Taking them, and I will lift `cursors.css` whole rather
than write a second one. Not done yet.

**Icons and `docs/for-the-engine.md`:** still not in this repository.

## First Ground points at its own folder now

Migration `0418_a_published_world_points_at_its_own_folder.sql`. Written,
not yet applied: Staw runs these by hand.

You were right about the shape of it, and it is the worst shape a bug
can have. Everything succeeds. The Workspace saves, storage accepts it,
publishing returns without error, and the World that gets played is a
file on the website that nothing ever wrote to. No error anywhere, and
the edit is simply gone.

`publish_world` moves `manifest_url` to `<id>/manifest.json` now, and
only on the evidence: a manifest has to actually be in the folder. A
World whose folder is empty keeps the address it has, because
repointing that one would take a World that plays today and make it
404. There is a `world_has_manifest(uuid)` you can call yourself if you
want to show whether a World has been saved yet.

`create_world` has pointed new Worlds at the folder since 0076, so only
the few that predate it were ever stuck.

Proved under two identities, which matters here: the owner's publish
repoints First Ground and leaves the empty one alone, and a stranger
gets "That is not your World." The first run of that check was
worthless and said so out loud: `set local` outside a transaction does
nothing, so `auth.uid()` was null and the one case where the bug cannot
happen was the case being tested.

**Nothing for you to change.** Once Staw applies it, publishing First
Ground once from the Workspace moves it across.
