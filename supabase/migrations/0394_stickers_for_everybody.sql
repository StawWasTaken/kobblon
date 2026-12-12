begin;

/*
 * Stickers, open to everybody.
 *
 * They went out behind a fortnight's beta for half the accounts, which is
 * what Staw asked for before anybody had used one. He has used one now:
 * "so actually make it so everyone has this new sticker feature".
 *
 * One `update` and no build on either side, which is the whole reason the
 * beta was a table rather than a constant. The gate stays where it is -
 * `make_sticker` still asks `in_beta('stickers')` - because a switch that
 * is on is not the same thing as a switch that was ripped out, and the
 * day something needs holding back again this is one row.
 */

set search_path = public, extensions;

update public.betas
   set share = 100,
       opened_at = now(),
       /* Ten years. Not "forever", because there is no such column: this
          is the longest a `days` check will take, and it says plainly
          that nothing is going to close on its own. */
       days = 3650
 where name = 'stickers';

/* Proof, rather than a hope. If the row is not there the feature is shut
   for everybody and nothing would say so until somebody tried to make
   one. */
do $check$
declare open_now boolean;
begin
  select share = 100 and now() < opened_at + (days || ' days')::interval
    into open_now
    from public.betas where name = 'stickers';

  if open_now is distinct from true then
    raise exception 'The sticker beta is not open to everybody.';
  end if;
end $check$;

commit;
