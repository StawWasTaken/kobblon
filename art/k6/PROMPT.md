# Task for the Kobblon website: new K6 avatars and body bundles

The folder this file is in holds the new avatar models. I want two things:

1. Our current blocky avatar replaced by the new K6 avatar everywhere it's shown (profiles, avatar editor, shop, thumbnails, and in game if this project covers it), with everyone's existing clothing still working.
2. A body bundle system where players can mix limbs from any bundles they own.

The bundle and limb-swapping idea is based on how Roblox does it, but this must be Kobblon's own version: our names, our UI style, our wording. Don't copy Roblox's assets, code, interface or branding.

**First**, copy this folder into the project, because its current location is temporary. Keep it somewhere that isn't served publicly.

**Before changing anything**, look at how the project does avatars today: rendering, animation, clothing, body colours, faces, accessories, thumbnails, the avatar editor, the shop/inventory and the database. Then show me a short plan. This file describes the models and what I want; it doesn't know our codebase, so where the two disagree about how the project works, trust the code and tell me.

## What's in the folder

- `bundles.json`: the source of truth for bundles, limb files, joint positions, the face area and the clothing template. Read values from it instead of retyping them.
- `models/high/` and `models/low/`: the same limbs at two detail levels. A full Kobbert is about 25,600 triangles in high and 6,900 in low. Suggested use: low in game, high for the avatar editor and thumbnails.
- `build_k6_rig.py`: the Blender script the models come from. Not needed for the website.
- `previews/`: how the results should look, wearing one of our shirts. The shirt image is also on the legs in these pictures, only to test the fit.

## The bundles

| Bundle | Status | Own limbs | Everything else |
|---|---|---|---|
| **Kobbert** | Default, everyone owns it | All six | - |
| **Kobella** | Released | Torso | Kobbert's limbs |
| **Kobblete** | **Not released**, internal test only | Torso, left arm, right arm | Kobbert's limbs |

"Kobblete" is a working name and may change before release. Always show the `name` value from `bundles.json`, and use the ID (`kobblete`) only internally, so a rename never touches saved avatars.

There are six slots a player can equip: `head`, `torso`, `left_arm`, `right_arm`, `left_leg`, `right_leg`.

Each arm and leg is made of **two model pieces** so it can bend: upper arm + forearm, and thigh + shin. `equip_slots` in `bundles.json` lists the pieces for each slot. Always swap both pieces of a slot together, and never offer them to players separately: a forearm from one bundle doesn't match the upper arm of another.

Rules:

- A player can equip a whole bundle in one click, or choose each slot separately from any bundle they own. Example: Kobella torso with Kobbert arms.
- Every equipped slot fits every other slot, because they all share the same joints. No combination needs special handling.
- Save the avatar as one ID per equip slot (such as `kobella.torso` or `kobbert.left_leg`), not as one bundle ID, and look up the pieces through `equip_slots`. IDs saved before the limbs were split stay valid.
- Where a bundle reuses a Kobbert limb, point to the Kobbert limb. Don't duplicate it or show it as a separate item.
- Check ownership and release status **on the server** when saving. If a saved limb is missing or not allowed, use Kobbert's limb for that slot.
- Kobblete must not appear in the shop, inventory, editor or public API responses, and normal players must not be able to equip it. Let only admins or developers test it. Releasing it later should only take changing its `released` value.
- Don't publish Kobblete's files by accident. Keep its models, its preview and the full `bundles.json` out of publicly served folders, and send browsers a version without unreleased bundles.
- Adding another bundle later should only need new model files and a `bundles.json` entry, not new code.
- Changing limbs must not change the player's clothing, body colours, face or accessories.
- Body shape is only cosmetic. Keep the same hitbox, speed and camera height for everyone.

I haven't decided the price of Kobella or how players get it. Ask me; don't invent one.

## Putting a character together

- Axes are standard glTF: +Y up, the character faces **+Z**, and the character's own left is **+X**. "Left" always means the character's left, not the viewer's.
- Each file's origin is that piece's joint (neck, shoulder, elbow, hip or knee; the torso's is its centre). Rotate each piece around its own origin to animate.
- Place the head, upper arms and thighs at their `joints_relative_to_torso` position with no rotation.
- Make each forearm a child of its upper arm, and each shin a child of its thigh, at the `position` in `joints_relative_to_parent`, with no rotation.
- To bend a knee or elbow, rotate the lower piece around its `hinge_axis` by `angle * bend_direction`, with a positive angle. Knees bend backwards, elbows forwards. The elbow axis is slightly tilted because the arms hang outwards, so use an axis-angle rotation, not plain X. Keep the angle between 0 and about 110 degrees.
- The torso centre is `torso_height_above_ground` above the floor, which puts the soles exactly on the ground.
- A Kobbert is about 2.02 units tall. Scale the **whole character uniformly** to fit our world. Don't stretch individual limbs to old block sizes.
- The standing pose is built in. With all rotations at zero, the arms hang about 13 degrees outwards. Existing animations should mostly carry over because the joints work the same way, but their pivots and offsets need checking.
- The files have no materials. Use the project's own.

## Clothing: this must keep working

The new limbs are already UV-mapped to the classic **585 x 559 shirt/pants template** our existing clothes use. **Don't change the UVs, and don't convert or re-upload anyone's clothing.**

- **Shirt image:** apply the whole image to the torso and all four arm pieces.
- **Pants image:** apply the whole image to the torso and all four leg pieces.
- Each limb's UVs already select the right part of the image. The old avatar may crop the image per face; the new limbs don't need that.
- **Layer order**, bottom to top: body colour, pants, shirt, then anything we draw on top, such as T-shirts or the torso logo.
- Clothing images have transparent areas (hands, for example). Blend them **over the body colour** in one opaque material. If the limb itself is drawn transparent, it will have holes.
- UV origin is the **top left**, as glTF defines it. In three.js, for example, that means `texture.flipY = false`. If clothes appear upside down or scrambled, check this first.
- Images at other sizes work if they have the same proportions, because UVs are relative.
- Boxes on the template are only about 2 pixels apart. If colours bleed at seams from far away, limit mipmaps or pad the box edges. Don't edit the UVs.
- Sleeves intentionally end higher on the arm than on the old avatar, to show more hand. This is built into the arm UVs, so don't "fix" it.
- All bundles use the same template, so one shirt fits every body. Some stretching is expected: the new torso is taller than the old square one, and straight lines curve at Kobella's waist.
- Anything the old avatar drew straight onto the torso front needs to be placed inside the torso `front` box from `bundles.json`.

**Head and face:** the head doesn't use the clothing template. Its `face_area_uv` in `bundles.json` is the flat front, facing the right way and not mirrored. Draw the face there over the head colour, centred, keeping its proportions. Don't stretch the face over the whole head texture.

**Hats and accessories:** the new head has a different shape and size, so re-check their attachment points. The top of the head is about 0.48 units above the neck joint.

## Existing players

- Everyone gets Kobbert, with their current clothing, colours, face and accessories kept.
- Keep the old avatar behind a switch until I've approved the new one, so we can go back.
- Ask me before running any database migration on real data or deploying.
- Redo cached avatar thumbnails after the switch.

## Check before saying it's done

- [ ] A real existing shirt and pants look right on Kobbert, Kobella and Kobblete, from the front, back and both sides
- [ ] Left and right sleeves are not swapped, and any text on a shirt is not mirrored
- [ ] Transparent clothing areas show the body colour, with no holes
- [ ] An avatar with no clothes, only a shirt, and only pants all look right
- [ ] Mixed limbs work, stay after reloading, and look the same to other players
- [ ] Walk, run, jump, land, sit, idle and tool-holding poses bend at the knees and elbows, with no gaps at the joints
- [ ] Feet touch the ground without sinking or floating
- [ ] The face is centred, upright and not stretched
- [ ] A normal account can't see or equip Kobblete, even by calling the server directly
- [ ] A normal account can't equip a limb from a bundle it doesn't own
- [ ] Performance is fine with many players on screen

Show me screenshots of the three bundles and one mixed avatar when you're done, and tell me anything you couldn't test.
