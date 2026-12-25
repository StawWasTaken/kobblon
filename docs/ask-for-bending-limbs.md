# Request: legs that bend (and, if you can, arms too)

The six limbs in `kobblon_avatar_bundles` are rigid single meshes. Each
leg is one piece from hip to foot, so a character cannot bend a knee: it
can swing a whole leg from the hip and nothing else. We need walk, run,
jump, land and sit to read as casual and bouncy, and a straight leg
cannot do any of them properly. Sitting is the worst of it, because
without a knee a seated character folds only at the hip.

Please split the legs at the knee and send them back in the same
format as everything else you have already sent. Nothing else about
the bundles needs to change.

## What we need

Four new files per detail level (`high` and `low`), replacing
`kobbert_left_leg` and `kobbert_right_leg`:

```
kobbert_left_thigh    hip  to knee
kobbert_left_shin     knee to the sole, foot included
kobbert_right_thigh
kobbert_right_shin
```

Only Kobbert needs them. Kobella and Kobblete reuse Kobbert's legs, so
they inherit the change for free.

## The rules that must not change

- **Same conventions as the limbs you already sent.** glTF axes, +Y up,
  the character faces +Z, the character's own left is +X. No materials.
  No skinning: rigid meshes, as before.
- **Each file's origin is its own joint.** The thigh's origin is the
  hip, exactly where `kobbert_left_leg` has its origin today. The
  shin's origin is the knee. Each rotates around its own origin.
- **The standing pose stays built in.** With every rotation at zero the
  leg must be exactly the leg we have now, same silhouette, same
  length, soles on the ground at `torso_height_above_ground`.
- **The UVs must not move.** The legs are mapped to the classic
  585 x 559 shirt/pants template and people's existing clothing depends
  on it. Every vertex that survives the cut keeps the UV it has today.
  New vertices along the cut take UVs interpolated along the edges they
  split, so a pair of trousers still reads continuously across the knee
  with no visible seam or jump.
- **Cut both legs at the same height**, and mirror left and right
  exactly, so one leg does not bend higher than the other.

## What to add to `bundles.json`

- `joints_relative_to_torso` gains `left_thigh` and `right_thigh` at
  the hip positions the legs use today.
- A new entry giving each knee's position **relative to its own thigh's
  origin**, so we can place the shin without measuring it ourselves.
- The `parts` list and each bundle's `limbs` updated to the four new
  slot names.

## If you can, do the arms as well

Not required, and please do not hold the legs for it. Our previous rig
had elbows and this one does not, so arms are now straight in every
emote and in the pose a character holds a tool in. If it is cheap for
you, the same split would help:

```
kobbert_left_upper_arm   shoulder to elbow
kobbert_left_forearm     elbow to the hand, hand included
kobbert_right_upper_arm
kobbert_right_forearm
```

Kobblete has its own arms, so that one would need its four too.
Everything above about origins, the standing pose and the UVs applies
unchanged.

## How we will know it is right

- A straight leg at zero rotation is pixel-identical to the leg today.
- A pair of our existing trousers shows no seam, stretch or jump at the
  knee, front, back and both sides.
- Bending the knee leaves no gap or overlap at the joint.
- The soles still land exactly on the ground.
