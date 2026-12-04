begin;

/*
 * The shape of a limited's market, over time.
 *
 * Staw: "for the resell items i want a graphic of the original price as
 * the starter and then the cheapest and most expensive it gets everytime
 * someone puts a resell".
 *
 * So: one point per listing, in the order they were made, each carrying
 * what the cheapest and the dearest standing prices were once that
 * listing existed. The line starts at the price Kobblon set, which the
 * page already knows and draws itself - it is the item's own `price` and
 * does not belong in a table of resales.
 *
 * **Every listing, sold or not.** `resale_prices` deliberately averages
 * only sales, because an average of listings is an average of hopes. A
 * shape over time is a different question: a listing that nobody took is
 * still something that happened to this market, and dropping it would
 * leave gaps in the line where the market was busiest.
 *
 * The running minimum and maximum are over the window, not over the whole
 * table, so each point says what was true then rather than what is true
 * now. A chart where every point knows the future is a flat line.
 */
create or replace function public.resale_history(target uuid, how_many integer default 60)
returns table (
  at timestamptz,
  price integer,
  cheapest integer,
  dearest integer
)
language sql stable
set search_path = public, extensions as $$
  with listed as (
    select r.listed_at, r.price, r.id
      from public.avatar_resales r
     where r.item_id = target
  ), walked as (
    select l.listed_at,
           l.price,
           min(l.price) over (order by l.listed_at, l.id)::integer as cheapest,
           max(l.price) over (order by l.listed_at, l.id)::integer as dearest,
           row_number() over (order by l.listed_at desc, l.id desc) as back
      from listed l
  )
  select w.listed_at, w.price, w.cheapest, w.dearest
    from walked w
   /* The most recent N, back in order. An item with three hundred
      listings is a chart nobody can read, and the end is the part
      anybody is looking at. */
   where w.back <= least(greatest(coalesce(how_many, 60), 2), 200)
   order by w.listed_at, w.price;
$$;

grant execute on function public.resale_history to anon, authenticated;

commit;
