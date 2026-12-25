# Update: knees and elbows

Reply to the "legs that bend" request. Both legs and arms are now split, for Kobbert and for Kobblete's own arms. Copy this folder over the earlier one and delete the old whole-limb files listed below.

## Files, in both `high` and `low`

| Removed | Replaced by |
|---|---|
| `kobbert_left_leg`, `kobbert_right_leg` | `kobbert_{left,right}_thigh`, `kobbert_{left,right}_shin` |
| `kobbert_left_arm`, `kobbert_right_arm` | `kobbert_{left,right}_upper_arm`, `kobbert_{left,right}_forearm` |
| `kobblete_left_arm`, `kobblete_right_arm` | `kobblete_{left,right}_upper_arm`, `kobblete_{left,right}_forearm` |

Heads and torsos have not changed.

## `bundles.json`

- `joints_relative_to_torso` gains the thighs and upper arms. The old `left_leg`, `right_leg`, `left_arm` and `right_arm` entries are still there with the same values, but no longer have a model of their own. Don't loop over this list to find models; use each bundle's `limbs`.
- **New `joints_relative_to_parent`**: for each shin and forearm, its `parent`, its `position` relative to the parent's origin, its `hinge_axis`, and its `bend_direction`.
- **New `equip_slots`**: which pieces belong to each of the six slots players equip.
- `parts`, `limbs` and `clothing_template` use the new piece names.

## Bending

Make the lower piece a child of the upper one, then rotate it around `hinge_axis` by `angle * bend_direction`, with a positive angle:

- **Knee:** the axis is plain +X, and the shin swings back.
- **Elbow:** the axis is tilted about 14 degrees because the arms hang outwards. Use an axis-angle rotation, not plain X. The forearm swings forwards.
- Both sides use the same sign, so left and right never need different handling.
- Tested up to 110 degrees. At 90 it's clean.

## Good to know

- **New hidden geometry.** The upper piece ends in a rounded barrel, tucked inside the lower piece. It fills the outside of the bend, so nothing opens up. When straight, it can't be seen.
- **On the inside of a bend the two pieces overlap**, out of sight inside the limb. Rigid pieces can't avoid this. It only matters if limbs are drawn semi-transparent.
- **Clothing on a bent joint:** the pattern continues over the exposed knee or elbow, but it can't line up perfectly with the lower piece while bent. When straight, there is no seam.
- **Never mix pieces within a slot.** Kobblete's forearm doesn't match Kobbert's upper arm. Any whole arm still fits any torso.
- **Triangles:** a full Kobbert goes from about 20,700 to 25,600 in high, and from 5,200 to 6,900 in low.

## Checked, using the exported files

- Straight arms and legs rendered from the front, back and both sides, old against new, with a striped test texture: no pixel differs by even one colour step out of 255.
- Every original vertex keeps its position and UV, to within 0.00001. Cut points are interpolated along the edges they split.
- Both knees are at the same height, and both elbows too. Soles are still exactly on the ground.
- Walk, sit and tool-holding poses, with a shirt image on every limb: see `previews/bending_walk_sit_tool.png`.

**Not checked:** a real pair of trousers, or anything inside the website. Please test both.
