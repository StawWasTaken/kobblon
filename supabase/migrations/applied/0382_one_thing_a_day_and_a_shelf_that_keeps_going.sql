begin;

/*
 * The item of the day, and a Catalog shelf that keeps loading.
 *
 * Staw: "we should reskin the layout of the catalog with new stuff: item
 * of the day / the catalog keeps loading as you scroll down, more
 * categories, and cleaner UI".
 *
 * Two things in the database, and the rest is the page.
 *
 * ------------------------------------------------------------------
 * One: the item of the day is a real deal, not a label
 *
 * A badge saying "deal" over a price nobody is charged less for is the
 * thing this platform refuses to build. So the cut is real: it is written
 * into `price_today`, and `buy_avatar_item` charges through that. What is
 * shown and what is taken are the same number, which is the whole job.
 *
 * Two rules decide which items can be picked, and both are about not
 * spending somebody else's money:
 *
 *   * **Kobblon's own items only.** A daily deal takes a third off what a
 *     maker earns from every copy sold that day, and nobody asked them.
 *     The house can discount the house's things. When makers can opt in,
 *     that is a flag on the item and a different migration.
 *   * **No limiteds.** 0156's rule, unchanged: somebody paid what a
 *     limited cost because it was closing, and a discount a week later is
 *     that promise broken.
 *
 * The pick is frozen in a row rather than worked out on the fly. A
 * deterministic hash of the date would re-decide itself the moment an item
 * is added or taken down, which is a deal changing under somebody halfway
 * through buying it.
 *
 * ------------------------------------------------------------------
 * Two: the shelf pages
 *
 * `avatar_shelf` gains `skip`, so the page can ask for the next sixty as
 * somebody scrolls. The order gains `i.id` as a tiebreak, which it needed
 * the moment anything paged it: two items made in the same second have no
 * defined order between them, so page two could repeat a row from page one
 * and silently drop another.
 */

-- ----------------------------------------------------- today's pick

create table if not exists public.daily_item (
  /* One row per day, and the date is the key: asking twice on the same day
     cannot pick twice. */
  on_day date primary key,
  item_id uuid not null references public.avatar_items(id) on delete cascade,
  /* What comes off it today. Written down rather than computed, so a change
     to the house rule never moves a price somebody was already shown. */
  cut_percent integer not null check (cut_percent between 1 and 75),
  chosen_at timestamptz not null default now()
);

alter table public.daily_item enable row level security;

drop policy if exists daily_item_read on public.daily_item;
create policy daily_item_read on public.daily_item for select using (true);

/* The grants, in the same file as the table. Select only: the one write is
   the definer function below, so a row can only ever be written by the
   rule rather than by somebody who fancies a discount. */
grant select on public.daily_item to anon, authenticated;

-- ------------------------------------------------- what it costs today

/**
 * What one item actually costs right now.
 *
 * `sale_price` is still the rule for the Catalog-wide sale and is not
 * changed. This wraps it: whichever of the two cuts is kinder wins, so a
 * 40% sale week does not quietly make the day's deal worse than yesterday.
 *
 * A limited and a free thing come straight back out of `sale_price`
 * untouched, which is where those two rules already live.
 */
create or replace function public.price_today(
  item uuid, full_price integer, sells_until timestamptz
)
returns integer
language sql stable
set search_path = public, extensions as $$
  select case
    when coalesce(full_price, 0) <= 0 then coalesce(full_price, 0)
    when sells_until is not null then full_price
    else least(
      public.sale_price(full_price, sells_until),
      coalesce(
        (select greatest(1, ceil(full_price * (100 - d.cut_percent) / 100.0)::integer)
           from public.daily_item d
          where d.on_day = (now() at time zone 'utc')::date
            and d.item_id = item),
        full_price
      )
    )
  end;
$$;

grant execute on function public.price_today to anon, authenticated;

-- --------------------------------------------------- picking the thing

/**
 * Today's item, picked once and then left alone.
 *
 * `security definer` because it writes the row on the first call of the
 * day, and the caller is whoever happened to open the Catalog first. The
 * insert is `on conflict do nothing`, so two people loading the page in the
 * same millisecond get the same item rather than an error.
 *
 * It returns the same columns a shelf card already reads, plus what it was
 * and what it is, so the page needs one call and no second lookup.
 */
create or replace function public.item_of_the_day()
returns table (
  id uuid, content_id bigint, kind text, slot text, name text, description text,
  price integer, image_path text, image_bucket text, preview_path text,
  mesh_preview_path text, sells_until timestamptz, mesh_path text, texture_path text,
  creator_id uuid, creator_username text, creator_display_name text,
  creator_is_verified boolean, creator_is_staff boolean,
  created_at timestamptz, owned boolean, taken integer, stars integer, starred boolean,
  community_id uuid, community_slug text, community_name text,
  shape text,
  cut_percent integer, now_price integer, ends_at timestamptz
)
language plpgsql security definer
set search_path = public, extensions as $$
declare
  today date := (now() at time zone 'utc')::date;
  picked uuid;
begin
  select d.item_id into picked from public.daily_item d where d.on_day = today;

  if picked is null then
    /* Kobblon's own, on sale, not a limited, and something somebody would
       want: a thing with no picture is not a deal, it is a mystery. */
    select i.id into picked
      from public.avatar_items i
      join public.profiles c on c.id = i.creator_id
     where i.status = 'approved' and i.is_public and not i.is_removed
       and not c.is_suspended
       and coalesce(c.is_admin, false)
       and i.price > 0
       and i.sells_until is null
       and i.image_path is not null
     order by md5(i.id::text || today::text)
     limit 1;

    if picked is null then return; end if;

    insert into public.daily_item (on_day, item_id, cut_percent)
    values (today, picked, 30)
    on conflict (on_day) do nothing;

    /* Somebody else may have won that race, and theirs is the one that
       counts. Read it back rather than trusting what we chose. */
    select d.item_id into picked from public.daily_item d where d.on_day = today;
  end if;

  return query
  select i.id, i.content_id, i.kind, i.slot, i.name, i.description, i.price,
         i.image_path, i.image_bucket, i.preview_path, m.preview_path, i.sells_until,
         m.file_path, t.file_path,
         c.id, c.username, c.display_name,
         coalesce(c.is_verified, false) or coalesce(c.is_admin, false),
         coalesce(c.is_admin, false) or coalesce(c.is_moderator, false),
         i.created_at,
         exists (select 1 from public.avatar_owned o
                  where o.item_id = i.id and o.user_id = auth.uid()),
         (select count(*)::int from public.avatar_owned o
           where o.item_id = i.id and o.user_id <> i.creator_id),
         (select count(*)::int from public.avatar_favourites f where f.item_id = i.id),
         exists (select 1 from public.avatar_favourites f
                  where f.item_id = i.id and f.user_id = auth.uid()),
         g.id, g.slug, g.name,
         i.shape,
         d.cut_percent,
         public.price_today(i.id, i.price, i.sells_until),
         ((today + 1)::timestamp at time zone 'utc')
    from public.daily_item d
    join public.avatar_items i on i.id = d.item_id
    join public.profiles c on c.id = i.creator_id
    left join public.communities g on g.id = i.community_id
    left join public.assets m on m.id = i.mesh_id
    left join public.assets t on t.id = i.texture_id
   where d.on_day = today
     and i.status = 'approved' and i.is_public and not i.is_removed;
end;
$$;

grant execute on function public.item_of_the_day to anon, authenticated;

-- -------------------------------------------- charging the day's price

/**
 * 0244's buy, with one line changed: it asks `price_today` rather than
 * `sale_price`, so the day's deal is actually taken off.
 *
 * Everything else is 0244's word for word. A buy function is not a place to
 * tidy things up on the way past.
 */
create or replace function public.buy_avatar_item(target uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  item record;
  balance integer;
  keeps integer;
  cut integer;
  costs integer;
  house uuid := public.kobbleston_account();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if public.is_guest() then
    raise exception 'Guests cannot take things. Make an account and you can.';
  end if;

  select i.*, p.is_suspended as maker_suspended into item
    from public.avatar_items i
    join public.profiles p on p.id = i.creator_id
   where i.id = target;

  if item.id is null then raise exception 'There is no such item.'; end if;
  if item.is_removed then raise exception 'That has been taken down.'; end if;

  if exists (select 1 from public.avatar_owned o
              where o.item_id = target and o.user_id = me) then
    return;
  end if;

  if item.creator_id = me then
    insert into public.avatar_owned (item_id, user_id, paid) values (target, me, 0)
    on conflict do nothing;
    return;
  end if;

  if not item.is_public or item.status <> 'approved' or item.maker_suspended then
    raise exception 'That is not for sale.';
  end if;

  if item.sells_until is not null and item.sells_until <= now() then
    raise exception 'That was limited, and the time to take it has passed.';
  end if;

  costs := public.price_today(item.id, item.price, item.sells_until);

  if costs > 0 then
    select pixels into balance from public.profiles where id = me;
    if balance < costs then
      raise exception 'That costs % Brix and you have %.', costs, balance;
    end if;

    cut := round(costs * public.platform_share() / 100.0)::integer;
    keeps := costs - cut;

    perform public.move_pixels(me, -costs, 'purchase', 'Bought ' || item.name);

    if item.community_id is not null then
      update public.communities set funds = funds + keeps where id = item.community_id;
      perform public.log_community(item.community_id, 'sale', item.name);
    else
      perform public.move_pixels(item.creator_id, keeps, 'sale', 'Sold ' || item.name);
    end if;

    if cut > 0 and house is not null and house <> item.creator_id then
      perform public.move_pixels(house, cut, 'platform_fee', 'Cut of ' || item.name);
    end if;
  end if;

  insert into public.avatar_owned (item_id, user_id, paid)
  values (target, me, costs)
  on conflict do nothing;
end;
$$;

revoke all on function public.buy_avatar_item(uuid) from public;
grant execute on function public.buy_avatar_item(uuid) to authenticated;

-- ------------------------------------------------- a shelf that pages

/*
 * The nine-argument shelf goes and a ten-argument one takes its place.
 *
 * `create or replace` cannot add a parameter - it would leave both
 * functions sitting there, and a call by name would be ambiguous between
 * them. So the old one is dropped by its exact signature first.
 *
 * Everything the applications pass today still works: `skip` defaults to 0
 * and every argument is named at the call site.
 */
drop function if exists public.avatar_shelf(
  text, text, integer, text, text, integer, integer, boolean, boolean);

create or replace function public.avatar_shelf(
  of_kind text default null, term text default null, how_many integer default 60,
  made_by text default null, sort_by text default 'newest',
  least_price integer default null, most_price integer default null,
  only_limited boolean default false, only_free boolean default false,
  skip integer default 0
)
returns table (
  id uuid, content_id bigint, kind text, slot text, name text, description text,
  price integer, image_path text, image_bucket text, preview_path text,
  mesh_preview_path text, sells_until timestamptz, mesh_path text, texture_path text,
  creator_id uuid, creator_username text, creator_display_name text,
  creator_is_verified boolean, creator_is_staff boolean,
  created_at timestamptz, owned boolean, taken integer, stars integer, starred boolean,
  community_id uuid, community_slug text, community_name text,
  shape text
)
language sql stable security definer
set search_path = public, extensions as $$
  select i.id, i.content_id, i.kind, i.slot, i.name, i.description, i.price,
         i.image_path, i.image_bucket, i.preview_path, m.preview_path, i.sells_until,
         m.file_path, t.file_path,
         c.id, c.username, c.display_name,
         coalesce(c.is_verified, false) or coalesce(c.is_admin, false),
         coalesce(c.is_admin, false) or coalesce(c.is_moderator, false),
         i.created_at,
         exists (select 1 from public.avatar_owned o
                  where o.item_id = i.id and o.user_id = auth.uid()),
         (select count(*)::int from public.avatar_owned o
           where o.item_id = i.id and o.user_id <> i.creator_id),
         (select count(*)::int from public.avatar_favourites f where f.item_id = i.id),
         exists (select 1 from public.avatar_favourites f
                  where f.item_id = i.id and f.user_id = auth.uid()),
         g.id, g.slug, g.name,
         i.shape
    from public.avatar_items i
    join public.profiles c on c.id = i.creator_id and not c.is_suspended
    left join public.communities g on g.id = i.community_id
    left join public.assets m on m.id = i.mesh_id
    left join public.assets t on t.id = i.texture_id
   where i.status = 'approved' and i.is_public and not i.is_removed
     and (of_kind is null or i.kind = of_kind)
     and (term is null or btrim(term) = '' or i.name ilike '%' || btrim(term) || '%')
     and (least_price is null or i.price >= least_price)
     and (most_price is null or i.price <= most_price)
     and (not coalesce(only_free, false) or i.price = 0)
     and (not coalesce(only_limited, false) or i.sells_until is not null)
     and (
       made_by is null or made_by = 'anybody'
       or (made_by = 'kobblon' and coalesce(c.is_admin, false))
       or lower(c.username) = lower(ltrim(made_by, '@'))
       or lower(coalesce(g.slug, '')) = lower(ltrim(made_by, '@'))
     )
   order by
     case when sort_by = 'cheapest' then i.price end asc nulls last,
     case when sort_by = 'dearest'  then i.price end desc nulls last,
     case when sort_by = 'oldest'   then i.created_at end asc nulls last,
     case when sort_by = 'taken' then
       (select count(*) from public.avatar_owned o
         where o.item_id = i.id and o.user_id <> i.creator_id) end desc nulls last,
     i.created_at desc,
     /* The tiebreak paging needed. Without it two items made in the same
        second have no order between them, and page two can repeat one of
        page one's rows while quietly losing another. */
     i.id
   limit least(greatest(coalesce(how_many, 60), 1), 120)
  offset greatest(coalesce(skip, 0), 0);
$$;

grant execute on function public.avatar_shelf(
  text, text, integer, text, text, integer, integer, boolean, boolean, integer)
  to anon, authenticated;

commit;
