# The round in progress

Staw: "for the message to the other session i want it to be of the FULL
batch - when everything of this batch will be done."

So this file, not `docs/for-the-apps.md`, is where a change goes while a
batch is still being built. Nothing here has been sent. When the batch is
finished, all of it becomes **one** numbered round in
`docs/for-the-apps.md`, this file is emptied back to this header, and that
round is the thing Staw pastes across.

What that means in practice: no round per fix, no "part one of". The other
session gets one message describing a finished thing, which is also the
only kind of message it can usefully build against.

---

## The batch being built now

Nothing yet.

## The redesign batch (in progress)

Staw asked for a full redesign of seven pages, keeping every feature that
still works and dropping anything for a feature that is gone. Smallest
first. Done so far:

**Transactions** (`/brix`). The tab said "Brix" while the page is a list of
movements, so it says "Transactions" now, and so does the heading. The two
chip rows that floated above the page moved onto the boxes they filter: the
range sits on the chart's strip, the way-filter on the list's. "Coming in"
and "Going out" were two framed boxes; they are one box, "By kind", with a
line between the halves.

**Redeem a code** (`/brix/codes`). Shorter answers, one legal line instead
of a paragraph, the hero box no longer forced to 34rem of height, and the
questions sit in a `Slab` like every other named box on the site.

**`BrixShell`**, which all the Brix pages use, had `rounded-t-none` and a
two-pixel lift left over from a tab rail that was removed. Every Brix page
had a square top because of it. It is a plain `kob-cut` frame now. Anything
on the applications side that copies that shell should drop the same two.

Still to come in this batch: Avatar, Library, a community page and its
configuration, Staff, and the communities list.
