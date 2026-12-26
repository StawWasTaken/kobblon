begin;

/*
 * The six starter garments: free, and dated to the start.
 *
 * Staw published them at 5 Brix to get them into the Catalog. They are
 * what a new account and a guest are given, so they are not for sale.
 *
 *   1660 Newbie Pocket Tee     1663 Guest Hoodie
 *   1661 Newbie Raglan Tee     1664 Guest Joggers
 *   1662 Newbie Stripe Tee     1665 Newbie Jeans
 *
 * The date. `avatar_shelf` orders by `created_at desc` by default, so
 * today's date puts the starter kit at the front of the Catalog as if
 * it were this week's drop. September puts it where it belongs.
 *
 * The 25th, and not an earlier day, because the oldest items on Kobblon
 * are the faces of 2026-09-24. Backdating past them would make the
 * starter clothes the first things ever made here, and the Catalog has
 * an "oldest" sort that would say so on the front page. A day after the
 * founding faces is as old as this can honestly be.
 *
 * Price and date only. Nothing here touches who owns one.
 */

-- Said before anything changes: dropping a price refunds nobody.
do $bought$
declare
  paid_for integer;
begin
  select count(*) into paid_for
    from public.avatar_owned o
    join public.avatar_items i on i.id = o.item_id
   where i.content_id between 1660 and 1665
     and coalesce(o.paid, 0) > 0;

  if paid_for > 0 then
    raise notice 'Careful: % of these were bought at 5 Brix. Going free does not refund them.', paid_for;
  else
    raise notice 'Nobody has bought one of the six. Going free costs nobody anything.';
  end if;
end
$bought$;

update public.avatar_items
   set price = 0,
       created_at = timestamptz '2026-09-25 10:00:00+00'
 where content_id between 1660 and 1665;

/*
 * Read back, because an update that matched nothing reports success,
 * and six is the number that matters: five would mean one was never
 * published and the kit would hand out a hole.
 */
do $check$
declare
  n integer;
  dearest integer;
begin
  select count(*), max(price) into n, dearest
    from public.avatar_items
   where content_id between 1660 and 1665
     and price = 0
     and created_at = timestamptz '2026-09-25 10:00:00+00';

  if n <> 6 then
    raise exception 'Expected six starter garments free and dated, found %', n;
  end if;

  raise notice 'All six are free and dated 25 September. Dearest is now %.', dearest;
end
$check$;

/* And that they did not land before the faces that came first. */
do $order$
declare
  first_name text;
begin
  select name into first_name from public.avatar_items
   where is_public and not is_removed order by created_at asc, content_id asc limit 1;
  raise notice 'Oldest item on Kobblon is still: %', first_name;
end
$order$;

commit;
