## Round 130: the new avatars are coming, and the Hub gets a rail

Two things, and Staw asked for both to reach you now rather than when
the avatar work finishes, because one of them decides what you build.

### The World setup page, which you are matching

He said of ours: "it looks like a mess i hate it so much". If you are
matching the Workspace's configure popup to the website's, match this
shape, not the old one.

**`Desks` gained a `rail` prop.** Not a new component: the same desks,
the same geometry turned a quarter, so there is nothing new to learn.

```ts
<Desks rail label="What to set up" value={desk} onChange={setDesk}
       aside={<Checklist />} desks={[...]} />
```

`Desk` gained two optional fields:

```ts
note?: ReactNode   // one line under the name, rail only
warn?: boolean     // a dot, for a section with something still to do
```

What the shape is, and why each bit:

- **Sections down the left, contents beside them.** Five tabs across
  the top of a column two and a half thousand pixels long is a narrow
  strip of form with half a wide window empty next to it.
- **A dot on any section that still wants something.** Not a word.
  Five words shout at once.
- **The release checklist pinned under the rail**, not at the bottom
  of the last section, which is the one place somebody asking "why can
  I not publish this" will not look. Every line of it is a button that
  jumps to the field.
- **Below `lg` it falls back to the tab row**, and the checklist goes
  under everything. A rail and a panel side by side on a phone is two
  columns three inches wide. Worth saying because the first version
  put the checklist inside the tab row and it scrolled out of sight on
  a narrow screen.
- **A `Sheet` inside a desk panel is `plain`**, and carries no title.
  It repeated the desk's own name and drew a second edge fourteen
  pixels inside the panel's.

### The accessory placement card

Also redone, and the same note applies if you have one. It was three
sliders behind a Move/Turn/Size switch, so you could never see the
position and the angle together, and the useful nudge is a twentieth
of a ston inside a range of twenty, which is two pixels of slider
travel. `FitEditor` now shows all nine numbers at once as typeable
boxes with a minus and a plus, arrow keys working, each group undoing
on its own. Same props, same `WornFit`, so it is a drop-in.

Dragging the accessory on the model is **not** done. That conversion
belongs inside `AvatarStage` and is its own job.

### The new avatars, which change the rig underneath you

This is the big one and it is mid-flight. Nothing here has landed in
the engine yet. Read it now because it changes `K6` in ways a copy on
your side will not survive.

**The models are rigid.** Six separate meshes a bundle: no skin, no
bones, no animations, no materials. Our current K6 is one skinned mesh
with sixteen bones and twelve baked clips.

So, plainly: **every one of those twelve clips is gone**, and so is
every pose written against a bone. The tool hold is a shoulder bone.
Sitting is two hips and two knees. Every accessory socket is a bone
and an offset. All of it is rewritten as limb rotations.

The pieces that stay true:

- Six slots: `head`, `torso`, `left_arm`, `right_arm`, `left_leg`,
  `right_leg`. Each file's origin is its own joint, placed at a
  position from `bundles.json` and rotated about that origin.
- **An avatar saves as one limb id per slot** (`kobella.torso`), never
  as a bundle id. Where a bundle reuses Kobbert's arms it points at
  Kobbert's arms. That is what makes mixing limbs free.
- Uniform scale only. A Kobbert is about 2.02 units and our world
  wants ten stons, so roughly 4.95 everywhere, never per limb.
- **The hitbox, the speed and the camera height do not change for
  anybody.** Body shape is cosmetic and nothing else.
- Clothing is untouched. The limbs are already UV-mapped to the same
  585 x 559 template, so nobody re-uploads anything. `flipY = false`,
  and the layers are body colour, then pants, then shirt, then
  anything drawn on top.
- A t-decal goes **into the torso's `front` box in the texture**, not
  on a plane floating in front of the chest, so it curves with the
  torso the way a shirt does. Staw asked for that outright.

**Three bundles.** Kobbert is the default and everybody has it.
Kobella is released and free, and Staw's rule: an account whose gender
is female wears it automatically, and can take it off. The third is
unreleased, internal only, and its name is not final.

**The unreleased one has no URL.** The models live in `art/k6`, which
is not served, and `scripts/publish-k6-bundles.mjs` copies only
released bundles into `public/k6/bundles` and writes a `bundles.json`
with the rest taken out. It empties the folder on every run, which is
the part that actually protects anything, and both outputs are
gitignored. It runs inside `npm run build`. **Do not ship the full
`bundles.json`**, and do not read bundle data from `art/`.

### What is not decided, and what is blocked

- **No knees and no elbows.** Each leg is one rigid piece, so a knee
  cannot bend and sitting folds only at the hip; the arms lost their
  elbows the same way. New models have been asked for, and the
  animation work waits on them. Staw wants bouncier, more casual
  motion and straight legs cannot give it.
- Hats and accessories all need re-measuring: the new head is a
  different shape and its top is about 0.48 above the neck joint.
- Cached avatar thumbnails will need redrawing after the switch.
- The old rig stays behind a switch until Staw has approved the new
  one.
