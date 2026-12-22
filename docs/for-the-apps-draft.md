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

A person is an obstacle to a falling part, so a part lands on your
head rather than through it. Walking does not shove parts about yet.

**New on `BuiltWorld`:** `physics: Physics`, with `bodies`, and
`setWalker` / `wake` if you want an editor to nudge things. The engine
steps it in `tick`, after the controller, at a fixed 1/120.

**Verified**, in `npm run engine:check`: a part falls and stops on the
floor at exactly the right height, a second stacks on it, both sleep,
the standable box comes down with it, a World that says nothing about
anchoring does not move, and a welded pair is one body that stays four
stons apart all the way down. 223/225.

**The two failures are not mine and are not new.** "walk speed is the
one everybody's hands know" and "speed drives the motion": walking and
running both report 16. I ran the whole suite on the tree with my
changes stashed and got the same two, so they predate this. Not fixed
here, and worth somebody looking at.

One check was **changed rather than quietly rewritten**: "anchored is
read and kept, though nothing acts on it yet" asserted the absence of
the feature. It is "anchored is read and kept" now, and the simulating
is asserted by dropping a part.
