# While you were out, 26-27 December

## What you have to do when you are back

**1. Run migration 0438** if you have not. It adds `players_now`, the
count behind the badge next to Discover. Until it runs the badge
simply does not appear. (It looked applied from here, so this may
already be done.)

**2. Decide the Plunk Hat.** You sent the old one (ACCS-1444, 95
Brix) and the new one (ACCS-1683, 50 Brix) and said "yezz", which
does not pick between retiring the old one and keeping both. Nothing
has been done to either. It matters because 1444 has owners.

**3. Three Plunk accessories have no card** and show their own file
instead: Plunk Tower, Plunk Buddy Pack, Plunk Baby Carrier. They need
a mesh uploaded before a card can be drawn.

**4. The new Plunk Hat's model is worse than the old one.** Same
renderer, same detail, so it is the upload. The new one is lumpy with
blotchy patches where the old is clean and sharp.

## What got done

**Migrations, all tested twice locally.** 0435 fixed after it failed
live (the dressing flag was raised once outside a loop instead of
every time round). 0436 takes the Kobblon t-decal off anybody who
never bought one, because 0435 had dressed people in a tee with the
logo already printed and left the decal on top. 0437 reverts the six
you named. 0438 adds the player count.

**The World editor.** Genre was sixteen chips and Who it is for was
four cards; both are dropdowns now. The How it looks tab said the
same thing three times about the thumbnail and now says it once.

**Profile pictures replace the old ones.** They used to pile up
forever. The timestamped name stays, since these are cached for ever
and overwriting one would leave the old face everywhere.

**The player count next to Discover**, with the playing mark, showing
people actually inside a World rather than signed in.

**The Catalog**, partly. New stuff, Free stuff and the KobKob
Collection were 316px each and are one strip now: 688px back. The
collection is now the word AND Kobblon as maker, so no more stray
kob-words.

## Still owed to you

- **The Catalog design.** You have asked twice. The three rows are
  shrunk but Item of the day (202px) and the category doors, which
  wrap onto two lines, are untouched, and neither is redesigned.
- **The round for the other session.** The draft holds the guest
  lock, the new kit, picture replacement, the animations and two
  shared-component traps. It goes across as one numbered round when
  this batch is finished.
