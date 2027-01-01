# Brixback, archived

Brixback was Kobblon's year in review: your year on the platform,
counted once and shown as its own fullscreen room.

It finished. Staw: "close brixback - it finished (keep how we made it
tho, archive it idk)".

## What closing it meant

Two doors, both now shut:

- the card on the home page (`BrixbackCard`)
- the Brixback row in the Brix menu (`CurrencyBalance`)

Nothing on the site sends anybody there any more.

## What was deliberately kept

Everything else, working:

- `/brixback` still answers. A Brixback was a thing people shared, and
  turning a shared link into a 404 is a worse ending than letting it
  still open.
- `src/pages/Brixback.tsx`, the room itself.
- `src/components/home/BrixbackCard.tsx`, unused and intact, so
  switching it back on next year is one import and one line.
- `src/components/brixback/PixelWaves.tsx`, the waves behind it.
- `src/lib/brixback.ts`, the art and the year.
- `public.brixback(int)` in the database, untouched.

## Nothing is still running

Checked before anything was switched off, because a closed page does
not stop a job.

`public.brixback(int)` is read-only. It counts what is already in the
database when somebody asks and writes nothing: no inserts, no
updates, no rewards. There is no cron entry and no Edge Function for
it. So closing it is only a matter of the doors, with nothing left
ticking behind them.

## Turning it back on

Put `<BrixbackCard />` back on the home page with its import, and the
row back in the `CurrencyBalance` menu with `faClockRotateLeft`. Set
the year in `src/lib/brixback.ts`. The function takes a year, so an
older one can still be read.
