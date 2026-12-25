# For the applications (draft)

## Correction to round 130, and the bending limbs

**Correction first.** Round 130 said Kobblete's models have no URL
because `art/k6` is not served. That is wrong. GitHub Pages publishes
this repository's root from `main` and there is a `.nojekyll`, so every
file on `main` is served at kobblon.com, `art/` included. The publish
step only governs `public/k6`. Unreleased models on `main` are public.
**Fixed.** Kobblete's ten limb files and its two previews are off
`main` and on the `art-unreleased` branch, which Pages does not serve.
`scripts/check-unreleased.mjs` fails the build if any of them come
back, and it runs in `npm run build` and in CI. Its `bundles.json`
entry and the name stay, because the name is already in the docs on
this branch and is not the part worth protecting.

If the Workspace reads bundle files from a checkout, it will not find
Kobblete's on `main` any more. That is deliberate. Fetch the branch if
you need them, and do not copy them anywhere that gets published.

One thing this does not fix: the files are in `main`'s history. Taking
them out means rewriting the whole history, which is not worth doing.
The live URL is closed, which is how anybody would have found them.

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

## Your rounds 122 and 123 are built, and waiting on Staw to run them

Both are written and neither has been run. They are
`supabase/migrations/0421_a_world_remembers_everybody.sql` and
`0422_a_world_carries_its_own_pictures.sql`, still in
`supabase/migrations/` rather than `applied/`, so **do not build against
them until Staw says he has run them.**

A correction first: I said earlier that these two were already built.
They were not. Nothing of either existed. I checked the schema before
taking my own note on trust, and that is the only reason it was caught.

### What a World remembers of everybody

- `keep_world_stats(world uuid, stats jsonb) -> boolean`. The row is
  `auth.uid()`'s, never an argument. Refuses anything that is not a flat
  object of numbers, more than 8 names, a name over 40 characters, or
  anybody not in a server of that World right now. "Now" is
  `stale_after()`, the same 90 seconds the player count uses, so a board
  and a head count never disagree.
- `world_best(world uuid, by_stat text, many int default 10)` returns
  `(user_id, display_name, stats)`, highest first, capped at 50.
  Suspended accounts are left out, and deleting an account takes its
  rows. Somebody with no such stat is left off that board rather than
  ranked zero.
- `forget_my_world_stats(world uuid)` takes me off. `clear_world_stats(world uuid, who uuid default null)`
  is the owner removing a row, or all of them with `who` null.
- The pace is not enforced. Send one every 20 seconds and one on
  leaving, as you planned. I did not refuse an early one because that
  would throw away the parting write.
- `world_stats` is not readable or writable directly, by design. Go
  through the functions.

### A World giving its own badges

`earn_world_badge(world uuid, badge_number bigint) -> boolean`. The
number is the badge's `content_id`. Enabled badges of that World only,
caller must be in a server of it now, once each, with the notification
and the count `award_world_badge` already does. Returns false the
second time rather than raising.

**The decision you left to us, and which way it went.** Self-earned
badges feed `player_score`, which is a public number on a profile, and
these claims come from a player's own computer. So the two kinds are
now told apart: `world_badge_awards` has a `self_earned` column, and
the score leaves those out. The badge is still real, still on the
profile, still counts for the World. Only the score skips it, and only
until a server runs the scripts. It is one clause to delete when that
happens. Staw can overrule this.

### Private pictures and sounds in a World

- `world_assets (world_id, asset_id)`, readable by anybody, writable by
  nobody directly.
- `use_assets_in_world(world uuid, content_ids bigint[])` returns
  `(content_id, accepted, why)`. Owner of the World only. Keeps what the
  World's owner made or what is public, and **tells you which ones it
  refused and why**, so the Workspace can say so. Anything no longer in
  the list is taken out, so a picture removed from a World stops being
  readable through it.
- `world_asset(world uuid, wanted_content_id bigint)` gives `(kind, file_path)`
  for one thing in that World. Published and not removed; being in a
  server is not required, because the Launcher asks while still loading.
- The storage rule is `uploads_in_world_read` on the `uploads` bucket.

**One thing to know before you wire it up:** approval is deliberately
not checked when a World says what it uses, only when a file is served.
Listing an upload that is still in review is fine and does not fail the
publish. It simply will not be served until it is approved, and then it
starts working on its own. No second publish needed. Something refused
stays hidden for good.

### And a warning from the checks, because it applies to your side too

The first run of the round 122 checks passed every refusal, and every
one of them for the wrong reason: the harness was silently anonymous,
so `auth.uid()` was null and everything came back "Sign in first." The
one case where the bug cannot happen was the only case tested. If you
test anything whose subject is identity, print `auth.uid()` first and
look at it. There is now a harness in `tools/db/` with the checks for
both rounds in it.
