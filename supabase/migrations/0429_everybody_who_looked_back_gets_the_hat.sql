/*
 * Winning the Brixback hat, and giving it to everybody already owed it.
 *
 * Its own file because 0428 adds `earned_by` and this reads it. A
 * column added and used in one transaction is the shape that has
 * already bitten this project once, with `unsafe use of new value
 * "mesh" of enum type asset_kind`: the Supabase editor runs a file as
 * one transaction and Postgres will not have it.
 */

begin;

/*
 * Reaching the end of your Brixback.
 *
 * Idempotent on purpose. Somebody who watches it twice, or refreshes
 * the last screen, must not get a second notification, and the page
 * calls this every time it reaches the end rather than trying to
 * remember whether it already did. Asking at the moment of use beats
 * a value captured earlier and kept.
 *
 * `security definer` so it may write `avatar_owned`, which nobody may
 * write directly. Note what that does NOT change: `auth.uid()` is
 * still the caller, which is exactly what is wanted here, and is the
 * trap that cost this platform its worst week when it was assumed
 * otherwise.
 */
create or replace function public.finish_brixback(for_year int default null)
returns boolean
language plpgsql security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  yr int := coalesce(for_year, extract(year from now())::int);
  fresh boolean := false;
  won int := 0;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  insert into public.brixback_finished (user_id, year)
  values (me, yr)
  on conflict (user_id, year) do nothing;

  fresh := found;

  /*
   * Everything won by Brixback, not one hardcoded hat. If a second one
   * is added next year this needs no change.
   *
   * Granted even when the finished row was already there, because the
   * hat may have been added after somebody watched it. The insert is
   * the thing that decides whether anything is new, not the row above.
   */
  with given as (
    insert into public.avatar_owned (user_id, item_id, paid)
    select me, i.id, 0
      from public.avatar_items i
     where i.earned_by = 'brixback'
       and i.is_public and not i.is_removed and i.status = 'approved'
    on conflict (item_id, user_id) do nothing
    returning 1
  )
  select count(*) into won from given;

  /*
   * One notification, and only when something actually arrived. A
   * notification saying you won a thing you already had is worse than
   * none.
   */
  if won > 0 then
    insert into public.notifications (user_id, kind, body, link)
    values (me, 'brixback_prize',
            'You won the Brixback hat! Go and put it on.',
            '/my/avatar');
  end if;

  return won > 0 or fresh;
end;
$$;

grant execute on function public.finish_brixback(int) to authenticated;

comment on function public.finish_brixback(int) is
  'Marks your Brixback finished and hands over anything won by it. '
  'Safe to call again: it grants and notifies only what is new.';

commit;
