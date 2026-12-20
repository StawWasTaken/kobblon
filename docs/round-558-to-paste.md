
---

# Round 558

Two small ones on the event band.

## Four at a time, not six

**Migration `0411_four_at_a_time.sql`. Staw has to run it.** Six was a
number I picked, four is the one he asked for.

The number lives in three places and has to be the same in all of them,
so all three move together: `platform_event_showing()` is `limit 4`, and
`save_platform_event` and `show_platform_event` both refuse a fifth with
`Four events can be up at once. Take one down first.` A reader that
handed back fewer than the writers allow is an event that is up and
invisible, which is the thing the cap exists to stop.

Nothing else about any of the three changed. The panel says "Up to four"
and "N of 4", and Put it up goes dim at four.

## The switcher has arrows

Staw: "add the arrows to the switcher thingy(like for flicks)". The pill
at the foot of the band is the Flicks pill now: a chevron, the dots, a
chevron. Neither arrow ever goes dim, because the band wraps round,
which is the one difference from the Flicks one.

## Checks

`0411` applied twice: four up, a fifth refused by both the save and the
switch, the reader hands back four, and still four after one is swapped
for another. The pill was rendered and looked at.
