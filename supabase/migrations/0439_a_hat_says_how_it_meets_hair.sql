/*
 * A hat says how it meets the hair under it.
 *
 * Staw: "would it be possible to make a system that automatically adjusts
 * the position and angle of hats/head accessories based on the hair youre
 * wearing? if yes then i wanna do that".
 *
 * The engine does the lifting. This is the server's half: `fit` may now
 * carry a `meets` key, and it may only be one of three words.
 *
 * Why the server has to care about a key the engine merely reads. `fit`
 * comes from whoever is signed in, and `sane_fit` today checks p, r and s
 * and says nothing about anything else - so an extra key sails straight
 * into the column. The engine ignores a value it does not know, so nothing
 * breaks today, but "the client only ever sends three words" is a
 * client-side guarantee and those are not guarantees. Anything that reads
 * this column later inherits whatever was written.
 *
 * Leaving `meets` out stays valid and means `ignores`, so every item that
 * exists keeps the fit it has and nothing has to be backfilled.
 */
begin;

create or replace function public.sane_fit(fit jsonb)
returns boolean
language sql immutable
set search_path = public, extensions as $$
  -- `coalesce(..., false)` because `jsonb_typeof` of a missing key is null,
  -- not a mismatch, and `if not null` is not true - so without it an object
  -- with no `p` at all sails through a guard that looks like it checks
  -- everything. A guard that answers "I don't know" answers yes.
  select coalesce(fit is null or (
    jsonb_typeof(fit) = 'object'
    and jsonb_typeof(fit->'p') = 'array' and jsonb_array_length(fit->'p') = 3
    and jsonb_typeof(fit->'r') = 'array' and jsonb_array_length(fit->'r') = 3
    and jsonb_typeof(fit->'s') = 'number'
    and (select bool_and(abs(v::numeric) <= 10)
           from jsonb_array_elements_text(fit->'p') as t(v))
    and (select bool_and(abs(v::numeric) <= 360)
           from jsonb_array_elements_text(fit->'r') as t(v))
    and (fit->>'s')::numeric between 0.1 and 6
    -- Absent means `ignores`, and so does an explicit null, which is what
    -- a client gets for free from a field nobody filled in. Refusing that
    -- would buy nothing: it already means the same as leaving it out, and
    -- the only thing the refusal could do is fail a save for a reason
    -- nobody could read. Anything else present must be one of the three.
    and (fit->'meets' is null
         or jsonb_typeof(fit->'meets') = 'null'
         or (jsonb_typeof(fit->'meets') = 'string'
             and fit->>'meets' in ('sits', 'swallows', 'ignores')))
  ), false);
$$;

commit;
