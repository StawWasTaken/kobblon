/*
 * ACCS-1608 goes up, and everybody already owed it gets it.
 *
 * It is published but not for sale: `earned_by` is what stops the
 * Catalog selling it, and the button sends you to Brixback instead.
 *
 * The backfill is every account that exists right now, which is what
 * Staw asked for. Brixback 2026 is open to all of them and the hat
 * arrived after some of them had already watched theirs, so being
 * exact here would punish the people who were early.
 *
 * No `brixback_finished` rows are written for them. Recording that
 * somebody watched a thing when nobody knows whether they did is a
 * lie stored in a table, and it would stop `finish_brixback` ever
 * firing for them. They get the hat; the record fills itself in
 * honestly from here.
 */

begin;

update public.avatar_items
   set earned_by  = 'brixback',
       price      = 0,
       status     = 'approved',
       is_public  = true,
       is_removed = false,
       updated_at = now()
 where content_id = 1608;

do $$
declare up int;
begin
  select count(*) into up from public.avatar_items
   where content_id = 1608 and earned_by = 'brixback' and is_public;
  if up <> 1 then
    raise exception 'ACCS-1608 is not published and won by Brixback. Nothing changed.';
  end if;
end $$;

/*
 * Everybody, once. `on conflict do nothing` so running this twice
 * costs nothing and takes nothing away.
 */
insert into public.avatar_owned (user_id, item_id, paid)
select p.id, i.id, 0
  from public.profiles p
  cross join public.avatar_items i
 where i.earned_by = 'brixback'
   and i.is_public and not i.is_removed and i.status = 'approved'
on conflict (item_id, user_id) do nothing;

/*
 * Read it back and refuse if anybody was missed, because a backfill
 * that half ran is worse than one that did not: nobody would look at
 * it again.
 */
do $$
declare missed int;
begin
  select count(*) into missed
    from public.profiles p
    cross join public.avatar_items i
   where i.earned_by = 'brixback'
     and i.is_public and not i.is_removed and i.status = 'approved'
     and not exists (
       select 1 from public.avatar_owned o
        where o.user_id = p.id and o.item_id = i.id);
  if missed > 0 then
    raise exception '% people were missed by the backfill. Nothing changed.', missed;
  end if;
end $$;

commit;
