
---

# Round 559

No migration. One panel fix, and the reason behind it.

## Up is not the same as on Home

Staw: three events up and the homepage drew two.

Nothing is capped at two. The two readers answer different questions:
`platform_events_all()`, which the superadmin panel uses, reads the
table, while `platform_event_showing()`, which Home uses, also drops any
event whose day has passed (`until > today`, and `until` is the day
*after* the last day). So an event switched on with today's date or
earlier sits in the panel's "Up now" and is on nothing.

The panel never said so, which made it look like a cap. It says so now:

- The header reads "N of 4 on Home", and adds "· N over" where some of
  the ones up are past their date.
- Each one whose day has passed carries a line under it: "Its day has
  passed, so Home is not drawing it. Change the end date to bring it
  back!"

The rule itself did not change. A band that outlives the thing it is
about is worse than no band, and Home is still the one deciding that
rather than the page.

**For the applications:** if anything over there lists platform events
from the table rather than from `platform_event_showing()`, it has the
same gap, and the date is the thing to check.
