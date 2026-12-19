
---

# Round 556

Three fixes on the homepage event carousel from round 553. Website only,
nothing shared changed.

- **The card changed height as it turned.** The bands were block
  children, so each slide was its own height and the shorter one left a
  strip of page under it, with the dots sitting below the card instead of
  on it. The track is `items-stretch` now and each band is a flex item
  that fills the tallest one, with the words' own block growing so they
  stay centred rather than leaving dead art at the foot.
- **The stroke was square.** The edge was still the band's. `border-0`
  and `border-2` are both border-width, so which wins is the order in the
  stylesheet and not the order in the class list, and `border-2` was
  winning next to `rounded-none`. The edge is drawn on the card around
  them now, once, `rounded-2xl` with the showing event's theme colour,
  and the bands inside have theirs off with `!border-0`.
- **The two headers looked different sizes.** Same cause as the first:
  nothing about the type changed, the cards were just different heights.

`tools/site/event-preview.tsx` has a two-line name on the third event
now, so the next person to open it sees the uneven case rather than
three that happen to match.
