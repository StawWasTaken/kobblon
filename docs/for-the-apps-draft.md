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
