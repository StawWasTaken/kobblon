# Running the migrations locally

CLAUDE.md asks for every migration to be applied twice against a local
Postgres, with behavioural SQL proving the refusals under at least two
identities. There was no harness for that, so this is one.

## Why it exists at all

Two of the traps in CLAUDE.md are only catchable here:

- **A check that runs anonymously proves nothing about a guard whose
  subject is identity.** With no JWT claim set, `auth.uid()` is null, the
  guard exempts the write, and the one case where the bug cannot happen is
  the case that was tested. The first run of the round-122 checks did
  exactly this: every refusal came back "Sign in first" because the
  harness was silently anonymous, and every one of them passed for the
  wrong reason.
- **`auth.uid()` here reads `request.jwt.claim.sub`.** A harness that sets
  `request.jwt.claims` as JSON is anonymous and does not say so. So
  `bootstrap.sql` defines it the same way the real schema does, and every
  check should start by printing `auth.uid()` and looking at it.

## Doing it

```bash
D=/var/lib/postgresql/kob
rm -rf "$D"; mkdir -p "$D"; chown postgres:postgres "$D"; chmod 700 "$D"
su postgres -c "/usr/lib/postgresql/16/bin/initdb -U postgres -A trust -D $D"
su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $D -l $D/pg.log -o '-p 5433' -w start"
psql -h 127.0.0.1 -p 5433 -U postgres -d postgres -f tools/db/bootstrap.sql
bash tools/db/apply.sh
```

`apply.sh` runs both migration folders as one list in number order, each
file whole, the way the Supabase SQL editor runs it. That difference
matters: `psql -f` would otherwise put each statement in its own
transaction and let a file pass here that fails there.

## What fails, and why that is fine

Four of the historical files do not replay on an empty database:

- `0031` wants a column that a later migration renamed away;
- `0302`, `0303` and `0351` seed real accounts (`kobblon`, `berryhop`)
  that only exist in the live database.

They are history, they have already run for real, and nothing new depends
on them. Everything after them applies.

## Writing the checks

Under at least two identities, always including the owner and a stranger,
and read the row back afterwards rather than trusting the function's
return value. `set local role` and `set local "request.jwt.claim.sub"`
need a real transaction block - outside one, Postgres warns and ignores
them, and then the whole check is anonymous again.
