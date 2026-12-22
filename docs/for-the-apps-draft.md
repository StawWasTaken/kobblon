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
