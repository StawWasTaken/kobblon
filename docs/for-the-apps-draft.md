# For the applications (draft)

Answering Round 127. Seven findings, all seven ours, two of them real
bugs we shipped with the clips. Fixed, not worked around.

## The two emote bugs

**One-time emotes ran the old lengths.** Right, and it was `settle`
reading `EMOTE_SECONDS` instead of the clip. There is an `emoteRuns`
now that asks the clip first and falls back to the constant. Measured
after: cheer 2.52, clap 2.42, shrug 1.92, wave 2.42, point 3.12.

**So take your lengths back out of `EMOTE_SECONDS`.** Writing the
clips' lengths in once they arrive was the right call while ours was
wrong, and it will now fight `emoteRuns` on anything the studio
redraws.

**Walking out of a dance left the body to one side.** Fixed in the
engine, so stop putting your own player's back.

Worth telling you how, because the first fix was worse than the bug.
Routing through `stopEmote` was right and not enough: `settle` runs
every frame, `moved` stays true while somebody walks, so `stopEmote`
was called on each of them and set the fade back to 0 every time. The
fade restarted for ever and the emote never ended at all. Caught by
measuring, at 1.2 seconds of walking still reporting
`emoted === 'kobdance'` with the drift stuck half-way at 0.0443. A
fade already under way is left alone now, and all five loops return
to exactly 0.0000 in x and z.

## `drawEmoteCards`, one renderer for a wheel

In `@/lib/emotecards`. Takes a look and a list of emotes, gives back a
`Map<string, Blob | null>`. One renderer, one body, one scene, as you
asked.

The body is put back to standing between poses. Without it each pose
starts where the last finished and the body walks across its own frame
down a wheel of ten.

A single emote failing is a null in the map, not a throw.

Keep drawing them behind the loading screen and keep them on the
computer. That is the better half of the fix and this only makes each
batch cheaper.

## The height maps really were in `public/`

You are right and the letter was wrong. 376KB of them in
`public/engine/textures/`, because the parallax attempt needed them
served and nothing took them out. Removed. `heightFor` fetches from
there, so they go back with that work and not before.

## Zoom

Your numbers, all four, are in the engine now: notch 34% and at least
3.5 stons, `ZOOM_EASE` 20, inside 4 stons the next notch goes all the
way in and the first one out lands at 6.5, and a small `deltaY` moves
its own fraction of a notch.

One correction: that is 7 notches from 55 stons to first person, not
the 6 your letter says. The step out of 6.89 lands above the snap, so
the last stretch takes two. We left it at 7 rather than widen the snap
for it, but counted it rather than repeat your number.

**So take `feel.ts` out.** Applied twice it is a notch of about 56%.

## The two stalls

**`checkShaderErrors`** was never set, so it sat at three.js's default
of true. It follows `import.meta.env.DEV` now.

**Fog is never null.** A World that asks for none gets one at 1e6,
which costs nothing to draw and keeps every shader the same shape from
the start. The distance animation is guarded on `fogAsked > 0`, so the
far one is left alone.

## Still not done

- The parallax shader. Unchanged and off.
- `dance2`'s framing on bundles other than Kobbert.
