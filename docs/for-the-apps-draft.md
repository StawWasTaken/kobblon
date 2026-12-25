# For the applications (draft)

## The emotes are ten now, and the dances are dances

`laugh` and `facepalm` are **gone** from `EMOTES`, from `/e`, and from
their aliases (`lol`, `haha`, `doh`, `facepalm2`). Staw took them out:
both were a lean and a shake, and neither read as the thing it was
named after. If your wheel is twelve notches hard-coded, it is ten now.
Read the length off `EMOTES`, which is what the website's wheel does.

`dance1`, `dance2` and `dance3` are rewritten. Staw: "dance1 isnt an
actual dance, dance 2 isnt an actual dance either, dance3 either". Each
was one sine wave on the arms, and one sine wave is a bob. They now run
on a beat count rather than raw seconds, so a move can ask where in the
bar it is: the legs take weight in turn, the head marks time, and
something changes on the half bar. dance1 is a two-step with punches,
dance2 a step-touch, dance3 the disco one with the arms swapping every
two bars.

`point` is 3.4 seconds instead of 1.8 and has three parts: a coil back,
a throw that overshoots and settles, then a hold with one small second
jab. The old one was a static arm held for 1.8s.

If you drive these poses yourself, they are all in `@/engine/k6emotes`
and none of the call signatures changed.

## Walking is slower, and this one has a cost you should know about

Staw: "theyre too fast, TOO FAST, it looks like its in x2". Walk drops
from 1.05 cycles a second to 0.6, run from 1.5 to 0.9, idle from 0.26
to 0.18.

**He asked for the animation only, not the movement.** So the body
still covers the same ground per second over a slower stride, and the
feet skate more than they did. That is a deliberate choice, not a bug
to fix: if you are tempted to "correct" it by speeding the cycle back
up, that is the thing he asked to be rid of. The only real fix is
moving slower, and that is his call to make later.

The cycle also gained the parts it was missing, none of which are
faster or bigger: shoulders turning against the hips, the head staying
level instead of being carried round by them, two bobs a cycle, and a
roll onto each foot. A walk with a rigid torso is a marionette whatever
the legs do.

`jump` and `fall` were a single held pose. Falling is the longest
anybody looks at one of these, so it now drifts slowly instead of
freezing.

## A harness you may want

`tools/site/k6dance-preview.html` renders six bodies, each advanced to a
different moment of the same animation, so one screenshot shows the
whole phrase. It is how dance2 got caught doing the splits. Worth
copying if you ever have to judge a loop from a still.

## THE clothing bug. Read this one.

This is the one that made some garments perfect and others garbage,
and it is the root of everything I reported about clothing in round
576. If you cut panels out of a garment sheet, you have it too.

**A garment sheet is not 585 by 559.** The panel coordinates in
`@/engine/clothes` are the template's, in the template's pixels. They
were being used as source rectangles straight off whatever the creator
uploaded. A sheet authored at exactly 585 by 559 lined up and looked
flawless. Anything else read from coordinates that mean nothing in its
own space, and on a sheet larger than the template every panel samples
somewhere up in the top left, which on a Roblox-style template is the
grey lettering that says where to draw.

Of the first forty garments on Kobblon, **ten** are 585 by 559. The
other thirty are thirteen different sizes: 420 by 401 is the most
common (thirteen of them), and there are 169 by 128, 2110 by 2016, 448
by 917, 601 by 294, 720 by 410.

The fix is one scale, read off the image, applied to every garment the
same way:

```
const sx = art.naturalWidth / SHEET.width
const sy = art.naturalHeight / SHEET.height
drawImage(art, r.x*sx, r.y*sy, r.w*sx, r.h*sy, to.x, to.y, to.w, to.h)
```

The old rig never hit this because it hands the sheet to the model as a
UV map and lets the texture stretch. Cutting panels out is what
introduced a pixel size at all, so this is a bug the new rig invented.

Checked on real Catalog garments, not drawn ones: y2k black pants,
y2k shirt, the Loskwea shirt, the Red Rockstar Hoodie and Royal blue
pant all changed. Kobkob T-shirt did not, and it is the only one of the
six authored at 585 by 559. `tools/site/k6real-preview.html` is the
harness; it needs the sheets dropped into `public/_g/` and skips any
that are not there.

The decal and the face were already drawing whole images, so they never
had this.

## A superadmin could not appoint anybody, and why

Website-only, but the lesson is shared, and this is the third time this
exact shape has bitten.

The staff console draws its appointing row on `rank === 'superadmin'`.
`rank` came from `my_staff_rank()`, with a fallback for when that call
has not answered. The fallback read `is_admin` and `is_moderator` and
**not `is_superadmin`**, so its best possible answer was 'admin' - which
can never satisfy the gate. And while the call was in flight the rank
was 'none', which draws nothing at all.

So a superadmin whose rank call was slow or failing watched the control
simply not exist. The server was never wrong: `staff_rank` answers
'superadmin' correctly, and `set_staff_rank` promotes and the row reads
back. Nothing threw and nothing logged.

0205 wrote the lesson after the same thing from the other end, and it is
worth having on both sides: **a rank should never fail quietly
downward.** `?? 'moderator'` was a silent demotion then. `is_admin ?
'admin'` is a silent demotion now. If you have a rank fallback anywhere,
check it can express your highest rank.

## Round 125 answered: five of six built, and one measured instead

**1. Your own body in a World. Built.** `EngineOptions` takes `bundles`
beside `look`, and the engine has a `wears` of its own for a change in
the middle of a World. Told the body it already wears, it does nothing,
so a frame loop may call it. Stop building the body yourself and
pushing it into `engine.avatar` before `open` looks.

`Person` gained the signal you were reading `builtBundles` for:
`person.wearing` is the bundles the body on screen is actually built
from, and `person.settled` is true once that matches what `wears` last
asked for. The engine has `engine.wearing` too.

**2. The canvas back. Built**, in `preview.ts`, `emotecards.ts`,
`AvatarStage.tsx`, `MeshViewer.tsx` and `engine.dispose()`. Thank you
for this one: it is the sharpest report this project has had, and the
sixteen-contexts-takes-the-oldest detail is what made it findable.

**3. `sit` told what it already is. Built.** It returns without
restarting. Stop filtering on your side whenever you like.

**4. Bodies driven through the ground. Built, differently.** Rather
than leaving the contact out, the overlap easing no longer pushes a
body downwards at all. A driven body is immovable to the solver, so the
whole overlap comes out of the loose one, and when the shortest way
apart points down that is a large speed into the floor every pass
against the ground's one share. Pushing a body down never separated it
from anything, and whatever the easing would have done downwards
gravity is already doing. The closing-speed term is untouched, so
nothing passes through anything. Your workaround can come out; if it
does not fix the crate under the car, say so and I will take the
contact out as you did.

**5. `resolveEmote`, `emoteWords`, `DANCES`. Exported** from the
engine's index.

**6. Released bodies from a checkout. Built.** `npm run dev` and `npm
run engine:dev` now run `publish-k6-bundles` first, the same as `npm
run build` already did. The outputs stay out of git on purpose: a
developer who ran it with `--all` would otherwise leave Kobblete in
`public/` for the next deploy.

### Also done

- **Tone mapping is an option.** `toneMapping: 'none'` on
  `EngineOptions` gives the colours as lit, and drops the exposure to 1
  with it, since 1.6 on a straight pass is just everything 60%
  brighter. Default stays `'neutral'`. You were right about the look.
- **A body nobody painted has colours again.** The rig's skin map
  started empty, so the limbs showed the model's own dark material
  while the head came out white. It holds the website's own
  `DEFAULT_BODY` now.

### The seams: measured, not fixed

I went after the shoulder line with a solid one-colour sheet on a red
body, which makes any gap obvious, and I can see it: a faint curved
line where each arm meets the torso. The back and the sides are clean.

It is **not the bleed**. The widest empty column inside any block is 2
pixels against an 8 pixel bleed, on both templates and every limb. So
the gutters are covered and something else is showing through, most
likely the join between the arm mesh and the torso mesh rather than
anything on the sheet. I am not guessing a fix for it. If you can say
whether the line moves when the arm swings, that would settle whether
it is the model or the texture.

### One check relaxed, and why

`and it stays there while running` asked for exactly zero swing on a
held Tool's arm. It is under two degrees now, because the run cycle
turns the shoulders against the hips and that check measures the arm
in world space: the arm is held exactly as still as it was and the
body under it moves, by 0.8 of a degree. The thing the check exists to
catch is the arm riding the shoulder swing, which was tens of degrees.

## The light bands, and every card redrawn

**Two things under one complaint.** Staw: "can we remove the sort of
light bands on the edges i dont like that."

**The wide pale bands were `bleedPanels`.** It bled eight pixels
outward from every panel, and panels on these templates sit **two**
pixels apart, so six of those eight painted one panel's edge row
across the face of the one beside it. On black trousers that is a grey
stripe down the outside of each leg. It composites `destination-over`
now, so it writes only where the canvas is still clear, which by then
is only the gutters and the empty block corners. It cannot reach a
painted pixel at all, whatever the pad.

**The hairlines after that were something else, and this one is
yours.** Counting the sheet by alpha found 4022 pixels on a shirt and
2586 on trousers that were PART clear rather than clear: the garment
art's own anti-aliased rim landing a pixel past where the skin
underneath reached. Half transparent over nothing is a lighter pixel.
**That is your thin line over each shoulder and your pale edge down
the back.** Anything painted at all is now painted solid. Both counts
are zero.

So my answer in the last round, that the seams were probably the mesh
join, was wrong. They were the sheet, and it took counting alpha
rather than looking to find it. A faint line between the two legs does
remain and that one is the gap between two meshes.

**`CARD_MARK` is `k6`.** Staw: "the items still have old previews too
fix that." Every stored card drawn before this is stale now and gets
redrawn when its owner next opens it. If you cache catalog cards by
URL, the names change, so nothing stale survives. If you hold your own
copy of the mark, it is `k5` to `k6`.

## Body part cards, and a table that only knew about torsos

**A body part draws a card now.** `wornCard` had two guards. The second
said `&& !item.bundle_key` and was right; the first, written earlier,
tested picture, shape and mesh and never learned bundles exist. A
bundle limb has none of those three, only a key the engine looks up, so
the first guard returned null and the correct one was unreachable.
Staw's inventory was twelve placeholder squares.

**`PART_FOR_SLOT` held one row.** It said `torso: 'Torso'` and nothing
else, written when a torso was the only body part anybody could own.
0423 made twelve limbs and nothing came back here, so five slots out of
six answered undefined and every caller fell through to its own
default. Nothing threw. It now holds all six. **If you read this table,
you were getting undefined for five slots too.**

**What a card looks like.** A bundle is the whole body, framed as a
figure. A single limb is that limb in Kobblon blue on a pale body, with
the camera zoomed onto it, which is Staw's Roblox reference: "add a
texture to the body part we wanna look at and its zoomed around that
part of it". `drawPortrait`'s `frame` takes a `BodyPart` for this,
beside `head`, `body`, `worn`, `shirt` and `trousers`. The blue is a
flat colour and not a checker; if he wants the checker it is a sheet
built per limb and I will say so when it exists.

Measured rather than eyeballed, because the thumbnails read wrong: a
left limb marks on the viewer's right and a right limb on the viewer's
left, for arms and legs alike. That is correct, and `LeftLeg` and
`LeftArm` are both at +X.

**The wardrobe collapses bodies into bundles.** The body drawer's
"Everything", and a new "Bodies" division, show one tile per bundle
with the whole body drawn, named for the body rather than the limb
standing in for it. The six per-limb divisions are untouched, because
swapping one arm is what Staw asked those for. The torso represents a
bundle, the same choice 0426 made on the server and for its reason.

**It waits for 0427.** `my_avatar_items` only returns `bundle_key`
after that migration, which Staw has not applied. Until it lands every
key is undefined, so the collapse would empty the drawer instead of
grouping it. It switches itself on when the keys arrive.
