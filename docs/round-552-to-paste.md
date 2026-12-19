## Round 552 - Brixback keeps both cards, and folders got a new design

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
