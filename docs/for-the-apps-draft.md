# For the applications (draft)

## Correction to round 130, and the bending limbs

**Correction first.** Round 130 said Kobblete's models have no URL
because `art/k6` is not served. That is wrong. GitHub Pages publishes
this repository's root from `main` and there is a `.nojekyll`, so every
file on `main` is served at kobblon.com, `art/` included. The publish
step only governs `public/k6`. Unreleased models on `main` are public.
Staw is deciding what to do; until he does, treat Kobblete as visible.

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
