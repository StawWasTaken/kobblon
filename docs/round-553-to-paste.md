
---

# Round 553

Three things, all on the website side. One needs a migration run.

## 1. The Brixback wordmark sits on top of the slides

While you are going through your Brixback, the wordmark image is pinned
at the top centre of the screen: `art.wordmark`, `h-7` on a phone,
`h-9` from `sm` up, `opacity-90`, `pointer-events-none`, `z-20`. It is
on the slides only. The start screen does not get it, because the
animated logo GIF is already there.

Nothing shared changed for this. `src/lib/brixback.ts` still exports
`logo`, `decor` and `wordmark` the same way.

## 2. More than one platform event can show at once

**Migration `0407_more_than_one_event_can_show.sql`. Staw still has to
run it.** It drops and recreates `platform_event_showing()` with the
same columns and changes `limit 1` to `limit 6`. Nothing else moved.

What that means for anything that calls it: **it can now return more
than one row.** A caller that assumed one row and took `[0]` keeps
working but will silently show only the first of several. If the
Workspace shows platform events anywhere, that is the line to look at.

On the website side `@/lib/api` now has:

- `eventsShowing(): Promise<PlatformEvent[]>` — all the showing rows.
- `eventShowing()` — unchanged signature, returns the first or `null`.
  It delegates to `eventsShowing()` now.

The homepage banner uses the new one: none renders the news band, one
renders the single band exactly as before, more than one renders a
track inside a single card that slides left every 7 seconds, pausing on
hover and for 10 seconds after a press. Dots at the bottom centre.
`EventBands` is exported from `@/components/home/EventBanner` if the
Workspace wants it, but it is a website-shaped thing and nobody has to
take it.

## 3. Flicks with several pictures slide

`FlickScreen` used to render one item at a time. It now renders every
item in a track and translates it, so going between them is a slow
slide left (900ms, `cubic-bezier(0.22,0.85,0.25,1)`). Each item keeps
its own crop. A clip only mounts its `<video>` when it is the one
showing, otherwise its poster stands in, so three clips in a flick no
longer means three decoders running.

The controls changed shape. The side arrows are gone — they sat over
the picture and were hard to see. In their place is one pill at the
bottom centre: chevron, a dot per item with the active one widened to
`w-4`, chevron. `Step` is gone, `Turn({ icon, label, off, onPress })`
replaced it.

No shared component or API changed for this one.

## What is not done

- `0407` is written and verified but **not applied**. Until Staw runs
  it, `platform_event_showing()` is still `limit 1` and the carousel
  has nothing to carousel.
- Nothing was added for creating or ordering several events. Whoever
  sets them up still does it in the database.
