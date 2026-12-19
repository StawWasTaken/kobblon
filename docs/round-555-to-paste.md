
---

# Round 555

Timing only, website side, nothing shared.

The homepage event banner turned every 7 seconds with a 10 second grace
after a press. Staw wanted it slower: **30 seconds on each one**, and a
press restarts the count rather than being overruled by a tick that was
already most of the way there. The grace window is gone, the interval is
rebuilt on each press instead, which is the same idea with one fewer
clock to keep.

Checked in the preview with three events: `translateX(0%)` at 2s and
22s, `-100%` at 31.5s, `-200%` at 61.5s.
