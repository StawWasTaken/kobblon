# For the applications (draft)

## The emotes are real clips now

`@/engine` exports a clip player and the ten emotes are baked animation
rather than arithmetic. If you drive emotes yourself, this changes what
you get.

**New exports:** `poseClip`, `loadClips`, `warmClips`, `clipsHere`,
`forgetClips`, `CLIP_FADE_IN`, `CLIP_FADE_OUT`, and the types `Clip` and
`ClipBook`.

**The data** is `public/k6/clips.json`, 440KB, 30 samples a second. It is
fetched, not bundled. `makeK6Body` starts that fetch and does not wait for
it, so the first frames of an emote can still be the old procedural pose.
That is deliberate and it is also the fallback if the file is missing.

**If your app serves its own files, it needs `k6/clips.json` at the same
path, or the emotes quietly stay procedural.** Nothing throws. That is the
one thing most likely to bite you.

### What changed in behaviour

- **Lengths moved.** wave 2.2 to 2.4, shrug 1.5 to 1.9, point 3.4 to 3.1,
  clap 2.0 to 2.4, cheer 2.0 to 2.5, sleep 4.0 to 6.4, kobdance 3.2 to
  7.742, dance1 3.0 to 3.871, dance2 3.0 to 8.571, dance3 3.0 to 8.136.
  `EMOTE_SECONDS` still holds the old numbers, because it is what plays
  when the clips have not landed. **Ask `engine.emoteSeconds(name)` for
  the real length**, which answers with the clip's when there is one.
  Anything that typed a duration in is now wrong.
- **`dance2` is the scuba dance**, nose pinch and all, which is what Staw
  asked for.
- **Do not call `plantFeet` after an emote.** The clips put the feet on the
  floor themselves and planting cancels the jumps in cheer, kobdance,
  dance1 and dance3.
- **Stopping a loop now fades** over `CLIP_FADE_OUT` (0.22s) instead of
  cutting. `stopEmote()` returns immediately as before; the body keeps
  posing for that long. If you watch `emoted` to decide when an emote is
  over, it stays non-null through the fade.
- **The frame's x and z are reset when a clip ends.** The clips move the
  body around and `restPose` only puts back height and rotation, so
  without this somebody who danced ends up standing off to one side.

### A bug worth knowing about if you copied the player

`poseClip` takes the caller's `loop` choice and only falls back to the
clip's own flag. Reading the flag instead means `emote(name, {loop:true})`
on a one-shot stops dead on its final frame and stays there, which looks
exactly like a loop that has frozen. The engine check caught it.

### Emote card framing

Re-measured against the clips, every emote walked its whole length:
widest is cheer at x1.570 of the standing body, tallest sleep at x1.051.
Both are inside what `emotecards.ts` already allowed, so nothing was
changed. If you frame emotes yourself, those are the numbers.

## Two more community roles

`community_role` gains `moderator` and `staff`, so it is now
`owner, admin, member, moderator, staff`. Anything that switches on that
enum needs the two new arms.

They exist because the Staff community (content_id 1618) fills itself
from the staff ranks: moderator to `moderator`, admin to `admin`,
superadmin to `staff`. Membership is kept by a trigger on `profiles`, so
it happens whatever route changes a rank, including a superadmin granted
by hand in SQL.

## Mascots

Ten mascot stills are redrawn and `no_internet.png` is new. The animated
versions (`lighthouse-animation.gif`, `wave-animation.gif`,
`sunglasses-animation.gif`, `newbie-jump.gif`, `construction-worker.gif`,
`letsgo-idle.webp`) are no longer used by the website. They are still in
`public/mascot/` but treat them as gone. `kobby.gif` stays.

## World textures

All 26 in `public/engine/textures/` are redrawn, same names and same
sizes (512 colour, 256 bump). `metal` was a flat grey swatch and is a
real texture now. If you ship copies, take them again.
