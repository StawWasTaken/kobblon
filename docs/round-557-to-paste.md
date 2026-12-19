
---

# Round 557

Four things. Two migrations to run.

## 1. Brixback starts its own music

The theme used to start on the press of "Start it". Staw: "make it so
when u get into the brixback page the song automatically starts even
without clicking start it". The effect no longer waits on `started`, so
the track and the analyser the wave field rides both come up with the
page. Getting there is a press on a card or a menu, which most browsers
count as the gesture they want, and where one does not `startSound`
still waits for the next press rather than leaving a silent page.

"Start it" is also much bigger now: `h-16 px-14 text-2xl`, and
`4.5rem / px-20 / text-3xl` from `sm` up. It is the only thing to press
on that screen.

## 2. A band chooses its button

**Migration `0409_a_band_chooses_its_button.sql`. Staw has to run it.**

Two columns on `platform_events`: `action_look` (`blue`, `green`,
`gold`, `red`, `white`, `black`, `custom`, default `blue`, with a check
constraint) and `action_colour` (`#rrggbb`, only read on `custom`, and
cleared by the save whenever the look is not custom so a leftover colour
cannot come back on the next change).

`platform_event_showing()` and `platform_events_all()` both return the
two new columns, so **both readers changed shape again**. A caller that
names its columns is fine; one that reads by position is not.
`save_platform_event` takes `action_look` and `action_colour` at the end
and is dropped by its old 14-argument signature first, for the usual
reason.

On the website side `@/lib/event` now exports:

- `EventButton` - the seven names.
- `EVENT_BUTTONS` - the six fixed ones, each with a `label`, a `colour`
  for a swatch, and the `look` classes. `group-hover`, because the band
  is the link and the button is a span inside it.
- `customButton(hex)` - the custom one's face, lip and ink. One colour
  in: the lip is it turned down 45% and the words go black or white by
  how light the face is, so nobody can end up with white words on
  yellow.

The superadmin panel has the picker under the theme row, and the live
preview wears the choice.

## 3. Nothing goes into a folder Kobblon made

**Migration `0410_kobblons_own_folders_are_closed.sql`. Staw has to run
it.**

Staw: "make it so you cant put images & videos put into a kobblon-made
folder, so including brixbacks". `put_media_in_folder` took any folder
the caller owns, and an `auto` folder is one of those, so Brixbacks
could be filed into by hand even though it cannot be renamed or deleted.
It refuses one now: `Kobblon fills that folder itself.`

Which left the question of how Kobblon fills its own, so there is a
second door: `put_media_in_kept_folder(kind, which, folder_name)`, which
takes the folder **by name** and checks that name against the same
literal list `kept_media_folder` uses. It checks the media is the
caller's before it touches the folder, so a stranger naming somebody
else's picture is refused without a brand new empty folder appearing on
their own account.

`keepMyPicture` (the Brixback save) goes through the new door.
`putMediaInKeptFolder` is exported from `@/lib/api`. In the media wall
the picker leaves `auto` folders out, and a thing already in one shows
where it is and cannot be moved.

## Checks

- `0409` applied twice: the default is blue with no colour, gold saves
  as gold, a custom saves lowercased, changing off custom clears the
  colour, an unknown name, a custom with no colour and a custom with a
  word for a colour are all refused by name, and both readers hand back
  the two columns.
- `0410` applied twice, under the owner, a stranger and signed out: a
  hand-made folder takes it, the `auto` one is refused and the picture
  stays where it was, the kept door files it, naming a hand-made folder
  through the kept door is refused, the stranger is refused on both
  doors and leaves no folder behind, and signed out is `Sign in first.`
- The band was rendered with a gold and a custom (`#ff6ad5`) button and
  looked at.

## What is not done

Nothing lets an event pick a button *shape* or a size. One shape, seven
colours.
