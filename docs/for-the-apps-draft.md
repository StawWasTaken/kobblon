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
