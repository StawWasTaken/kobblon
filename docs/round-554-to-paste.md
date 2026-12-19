
---

# Round 554

One fix, and it is the other half of round 553.

## Several events could show, but nothing could put a second one up

`0407` changed `platform_event_showing()` from `limit 1` to `limit 6`, so
the reader was ready. The writers were not. Both `save_platform_event`
and `show_platform_event` carried this, from `0321`:

```sql
update public.platform_events set showing = false
 where id <> which and showing;
```

Putting one up took every other one down. The rule lived in the writers,
so changing the reader meant nothing at all, and the homepage carousel
had nothing to turn through. The panel looked right the whole time.

**Migration `0408_several_events_can_be_up.sql`. Staw still has to run
it.** It rewrites both functions, unchanged apart from that block, which
becomes a cap instead:

- Putting one up no longer takes the others down.
- A seventh is refused: `Six events can be up at once. Take one down
  first.` Six because the reader stops at six, and an event that is up
  and invisible is worse than one the panel refused.
- `show_platform_event` now checks the event exists before the cap, so an
  unknown id still says `There is no such event.`

Nothing else about either function moved. Same signatures, same
validation, same admin log.

## The superadmin panel

`EventSection` modelled one up event (`rows.find(one => one.showing)`).
It now lists them: an `Up now` section with each band, its own Change it
and Take it down, a `1 of 3` label when there is more than one, and
`N of 6` in the header. `Put it up` goes dim once six are up.

## Checks

Applied twice against a stub `platform_events` with the real function
bodies: two up at once, a third through the switch, one taken down, six
filled, the seventh refused by both the save and the switch, the count
still six afterwards, and an unknown id refused by name.

## What this means for the applications

Nothing imported changed. But if the Workspace reads
`platform_event_showing()`, **it now really can get more than one row**,
which until this migration it could not in practice.
