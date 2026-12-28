# For the applications (draft)

### ACCS-1224 changed model underneath its id

Same swap as the seven in Round 578, one pair this time. Deal With
It Shades keeps its page, number, price of 40 and owners, and now
carries the model, texture and placement that came in as ACCS-1614.
1614 is retired.

**If you cache anything keyed on an item id, 1224 changed shape
without changing id.** The card was redrawn; a cache of yours was
not.

### Two contexts of the same name hid every superadmin control

Worth the lines for the shape, not the fix.

`Staff.tsx` made a `RankContext` and provided it. `Admin.tsx` made its
OWN `RankContext`, same name, same default, and the panels living
there read that one. Two `createContext` calls are two different
contexts however alike they look, so the provider fed a context
nobody read and every `useStaffRank()` fell through to its default of
`'moderator'`. Verifying an account, taking the tick back and
appointing a moderator or admin vanished from the console for
everybody, superadmins included, and stayed gone for weeks.

Nothing threw. The rank was read, it was a real rank, and it was the
wrong one.

What kept it alive: `Admin.tsx` did have a provider, inside the old
console page that nothing routes any more. The code read as handled.

**If you share a context between two files, declare it in a third.**
And the check is never "is the value right" - that passes before the
fix. It is "put a real provider above the real component and see the
control on the screen".

### A guest can no longer change their avatar, and the database enforces it

0433 added two triggers. `guest_keeps_their_look` on `avatar_worn`
refuses insert, update and delete for a profile with
`is_guest = true`. `guest_keeps_their_colours` does the same for the
body colours on `profiles`.

**If the Workspace lets a guest dress or repaint, the write now comes
back as `P0001: Guests wear what they are given`.** It is not a
permissions bug and retrying will not help. Check `is_guest` and hide
the controls.

Both honour a transaction-local flag, `kobbleston.dressing`, which
only `give_starting_kit` raises. There is no client-side way round
them, by design.

### The starting kit gives clothes now, and no t-decal

The old kit was a face, a Kobblon t-decal and a body: no clothes at
all. It is now seven pieces for a member (shirt, trousers, hair and
the body) and a guest gets the Guest Hoodie, Guest Joggers and the
Kobblon Cap.

**The Kobblon t-decal is out of the kit** (0435) **and 0436 takes it
off anybody who never bought one.** Every new shirt has the logo
printed on it, so the decal sat on top of its own print.

Which shirt and hair somebody gets depends on `profiles.gender`, and
the pieces are free (`paid = 0`) and backdated to September.

**If you draw a starter avatar anywhere, it has clothes now.** A
mock-up showing the bare old body is wrong.

### Select draws no label

`@/components/ui/Select` takes a required `label`, and it is only an
`aria-label`. It renders nothing visible.

Worth a line because it reads like a label prop and is not one. Both
new dropdowns on the World editor shipped headingless on the first
pass, next to Inputs that label themselves, and the build was clean.
If you mount a Select in a form, write the heading yourself.

### Door's note is optional now

`@/components/create/HubShell`'s `Door` no longer requires `note`.
Without one it lays out horizontally and sizes to its label instead
of filling a grid cell. With a note it is exactly as before, so
nothing you have changes.

### Profile pictures replace the old ones now, and you should do the same

Staw wants one picture per person, not a pile: "when theres a new one,
the old one gets deleted, and if theres none then a new one gets
created, so its always the newest one shown".

Every uploader into the `avatars` bucket puts `Date.now()` in the
name and none of them ever removed anything, so a person who changed
their picture fifty times had fifty files.

**Keep the timestamped name.** Do not switch to a fixed one. These are
public with `cacheControl` FOREVER, so overwriting a file leaves every
browser and every chat that has shown it holding the old face. The new
name is what makes the new picture appear. Delete the old ones after
the upload instead.

**Delete only after whatever points at the picture has been saved.**
Sweep first and a failed save leaves the profile aimed at a file that
is gone, which is a broken image rather than an old one.

`sweepOldAvatarPictures(userId, keepUrl)` is exported from `@/lib/api`
if you want ours. It matches a bare `<digits>.<ext>`, so it leaves
`portrait-`, `emblem-` and `community-` alone.

The bucket already allows this: 0007 grants delete to the owner of the
folder, so no migration is needed on your side.

### The animations, which is the write-up that was owed

**They are procedural. There are no clips.** Nothing is loaded, there
is no GLTF animation track and there is no mixer. Every pose is
computed from a time in seconds, so there is no file to ship, cache or
wait for, and a new emote is a `case` rather than an asset.

Worth saying first because the usual assumption is the other way
round, and building a loader for animations that do not exist is a
week nobody gets back.

**Two halves.** `k6motion` moves a body that is getting about:
`Motion` is `idle | walk | run | jump | fall | land | sit`, posed with
`poseBody(book, body, motion, phase, { since, speed })`. `rateFor
(motion, speed)` says how fast the phase should advance, and
`restPose(book, body)` is the neutral stand.

`k6emotes` does the ten things somebody asks for on purpose:
`wave shrug point clap cheer sleep` and the four dances
`kobdance dance1 dance2 dance3`. `poseEmote(book, body, emote, t)`.

**`EMOTE_SECONDS` and `EMOTE_LOOPS` are the two tables to read.** A
dance loops because it is a thing somebody turns on and leaves on; a
wave is over when the hand comes down. Cut a one-shot short and you
stop it mid-gesture: `point` is 3.4s because it has a wind-up, a jab
and a hold, and 1.8 chopped it in the middle of the jab.

**The dances are locked to a tempo**, 124, 112 and 118 BPM, so they
look danced rather than wobbly. If you drive `t` from anything but
real seconds they will drift off their own beat.

**`DANCES` is the list `/e dance` picks from at random.** Add a fifth
dance to that array and every `/e dance` on the website, the Launcher
and the Workspace starts offering it with nothing else changed. That
is deliberate, so do not keep a copy of the list.

**Resolving what somebody typed is `resolveEmote(word)`**, which
handles the aliases and the group words and returns null for anything
it does not know. `emoteWords()` is the list for a help message or a
picker. You already have all three from Round 125; this is what they
are for.

`poseEmote` calls `restPose` itself before it starts and `plantFeet`
after it finishes, so you do not need to clear the previous pose and
the feet will not sink through the floor whatever the arms did. Call
it every frame with a rising `t`, not once.

On a live body, `k6body` has `emote(name, { loop })` and
`stopEmote()`, which is the easier door than posing by hand.

Everything named here comes out of `@/engine` directly. Nothing needs
`k6emotes` or `k6motion` by path.

## A hat can now place itself from the hair under it

`WornFit` has a fourth key. It is optional and leaving it out means
exactly what happens today, so nothing you have breaks and nothing
needs backfilling.

```ts
type WornFit = {
  p?: readonly [number, number, number]
  r?: readonly [number, number, number]
  s?: number
  meets?: 'sits' | 'swallows' | 'ignores'   // new, default 'ignores'
}
```

- `sits` lifts the hat so hair does not burst out of the top of it.
- `swallows` and `ignores` both leave it exactly where its maker put it.

New export from `@/engine`:

```ts
settleHats(body: { wearing(): ReadonlyMap<K6Point, readonly Object3D[]> }): void
```

`dressFrom` already calls it, once, after everything is on. You only
need it directly if you dress a body yourself piece by piece.

**Call it after the last piece, never between pieces.** Hats and hair
are measured against each other, so a hat settled before its hair sees
nothing. It is safe to call twice: each hat remembers its own lift and
takes it off before measuring again.

### What it measures, and the two things that look obvious and are wrong

It raises a hat by how much hair comes through **the top of the hat**,
counting only hair **inside the hat's own footprint**.

Not by how much taller the hair is than the head. That was the first
version and the picture killed it: Kobblon Cap over Broccoli-Top Cut
reads socket 9.759, hair top 10.825, hat top 10.660. The hair is 1.066
taller than the head and only 0.165 of it comes through the cap, so
lifting by 1.066 left the cap hanging in the air.

And not the hair's whole box. The High-Score Ponytail sits at
`p = [-0.01, 0.41, -0.64]`, mostly behind the head, so a whole-box
measurement lifts hats it never touches.

### If you show a fit editor

`meets` belongs only on the `hat` slot. `fitIsPlain` counts it now, so
a hat set to sit on hair and otherwise untouched no longer reads as
untouched.

### The server half

Migration 0439 widens `sane_fit` to allow `meets` and to refuse
anything that is not one of the three words. Until Staw runs it, the
key saves fine but nothing checks it.

### What this does not fix

A vertical lift only answers hair coming through the **top**. Hair
poking out the front or the sides of a brim is a sideways clash and
stays exactly as it is. The Bobhat over the Broccoli-Top is the
example: it does not move, correctly, and the hair still shows past
the brim.
