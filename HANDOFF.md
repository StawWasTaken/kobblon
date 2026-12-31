# Kobblon animations: hand-off for the studio session

All ten emotes, as real clips. We pick **option (a), clips**, with one change: plain JSON instead of a Blender file.

## Files
- `kobblon_clips.json`: the ten clips, 30 samples a second
- `k6clips.ts`: a small player, `poseClip(body, clip, t, weight)`
- `preview_all_ten.mp4`: all ten side by side (short emotes pause, then repeat)

## The bone names
The brief lists five `J_` bones. The K6 body in `k6rig.ts` has no bones, it is ten pieces, so the clips use its piece names:
`head, torso, left_upper_arm, left_forearm, right_upper_arm, right_forearm, left_thigh, left_shin, right_thigh, right_shin`.
**Those ten names are the contract.** If you need the five `J_` bones instead, tell us: elbows and knees would be lost.

## Format
- `joints[piece][i]` = local rotation, quaternion `[x, y, z, w]`
- `root[i]` = `[x, y, z]` offset of `body.frame` from standing, in model units
- The `torso` rotation goes on `body.frame`, not on the torso piece. The player does this.
- Each clip has `frames + 1` samples. In loops the last one equals the first.

## Clips
| key | seconds | loop | BPM | beats | what happens |
|---|---|---|---|---|---|
| wave | 2.4 (was 2.2) | no | | | little dip, hand up, six swings, down |
| shrug | 1.9 (was 1.5) | no | | | sinks, arms out, head tips one way then the other |
| point | 3.1 (was 3.4) | no | | | wind-up, jab with a step, two small re-jabs, hold |
| clap | 2.4 (was 2.0) | no | | | eight claps |
| cheer | 2.5 (was 2.0) | no | | | crouch, big jump, two small hops |
| sleep | 6.4 (was 4.0) | yes | | | dozes off standing, tips over, catches itself |
| kobdance | 7.742 (was 3.2) | yes | 124 | 16 | stacks bricks, kicks the K shape both ways, spins, pumps, jumps |
| dance1 | 3.871 (was 3.0) | yes | 124 | 8 | running man, then two jumping jacks |
| dance2 | 8.571 (was 3.0) | yes | 112 | 16 | **the scuba dance**: nose pinch and sink, breaststroke with frog kick, front crawl |
| dance3 | 8.136 (was 3.0) | yes | 118 | 16 | disco points, rolling hands, spin |

The JSON holds the exact lengths. Dance loops are whole beats so they stay on the music. There is no fifth dance yet.

## Please watch out for
1. **Do not call `plantFeet` after `poseClip`.** Feet are already on the floor, and planting cancels the jumps.
2. Non-looping clips start and end in `restPose`, blend included. Do not add the old `ramp` to those.
3. Loops start mid-dance, so fade in over about 0.18 s with `weight` and fade out over about 0.22 s. `weight` blends from the pose the body is already in, so pose the body (for example with `restPose`) first every frame.
4. `restPose` sets the frame's height and rotation but not `frame.position.x` or `z`. Set both back to 0 when a clip ends, otherwise the body can stay slightly off centre.
5. Head-to-hand poses (dance2's nose pinch) were made on Kobbert. Check the other bundles.

## Framing the preview pictures
Furthest reach of the bare body from its centre, in model units, over all ten clips:
- **highest:** cheer, 2.56 (still the highest)
- **widest:** sleep, 0.95 to a side (cheer and kobdance: 0.88)
- **deepest:** point, 0.87

So cheer no longer covers everything. Please re-measure, and leave room for hats.
Good moments for a still, in seconds: wave 0.8, shrug 0.55, point 0.95, clap 0.76, cheer 0.68, sleep 3.4, kobdance 2.2, dance1 2.95, dance2 1.0, dance3 1.05.

## Tested
The player was run on the site's own three.js against our animation maths: 300 joint positions matched to within 0.0001 units. It has **not** been run inside the studio or the site.
