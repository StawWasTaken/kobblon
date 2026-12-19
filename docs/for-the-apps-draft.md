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

### Two fixes on top of Round 551

- **Brixback keeps both cards, once.** Staw: "the 'keep it in my
  library' does both images and you can only do it once". The button
  saves the landscape and the portrait in one press, into Brixbacks,
  and "once" is a real check: the Library is asked whether this
  year's pair is already in that folder, so a reload does not hand
  somebody a second copy. Nothing changed on the server; it is the
  same `keepMyPicture` twice.
- **Folders got a different design.** Staw: "for folders i want
  another design". The chips are gone. Folders are now a shelf of
  tiles the size of a media tile, each with the newest thing in it as
  its cover, a folder mark in the corner, a lock on the ones Kobblon
  keeps, and the count. Opening one swaps the shelf for that folder's
  header: the way back, the name, how much is in it, and Rename and
  Delete where they are allowed. `Folders` takes `coverOf(id)` now
  instead of `all`.
