begin;

/*
 * The shop sells a body as one thing, and the avatar page still wears
 * it a limb at a time.
 *
 * Staw: "you put every body parts separatedly on the marketplace while
 * they must be put as bundles, BUT on the avatar page and whats
 * someones wearing theyll wear each limb separatedly".
 *
 * 0423 and 0424 made twelve limbs, six for Kobbert and six for
 * Kobella, each one a public item of its own. That is right for the
 * wardrobe, where a person swaps one arm, and wrong for the shelf,
 * where it reads as twelve near-identical products.
 *
 * So the shelf keeps ONE row per bundle and nothing else changes.
 * `my_avatar_items`, `wornBy`, `body_of` and the avatar page are all
 * untouched and still speak in limbs.
 *
 * The torso is the row that represents a bundle. Not an arbitrary
 * pick: the torso is the limb Kobbert and Kobella actually differ in,
 * and the one a person recognises a body by.
 */


-- ------------------------------------------------- the rest of the bundle

/*
 * Hand over every other limb of a bundle somebody has just bought.
 *
 * Its own function rather than a loop back into `buy_avatar_item`,
 * because every limb of a bundle carries the same `bundle_key`: that
 * loop has no bottom. It also charges nothing, which is the point -
 * the bundle's price was taken once, on the torso.
 *
 * Only released, public, approved limbs, so buying Kobbert today does
 * not quietly hand over a seventh limb somebody adds to it tomorrow
 * before it is out.
 */
create or replace function public.give_bundle_rest(which text, who uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
begin
  if which is null or who is null then return; end if;
  if not public.bundle_is_out(which) then return; end if;

  insert into public.avatar_owned (item_id, user_id, paid)
  select s.id, who, 0
    from public.avatar_items s
   where s.bundle_key = which
     and s.is_public and s.status = 'approved' and not s.is_removed
  on conflict do nothing;
end;
$$;
revoke all on function public.give_bundle_rest(text, uuid) from public;

-- ---------------------------------------------------- what a bundle costs


/*
 * The bundle costs what its torso costs and the other five come with
 * it. The alternative was summing the limbs, which reads honestly on a
 * shelf and then has to be charged six times at the till, with six
 * receipt lines and six ways for one of them to fail halfway. One
 * price, one charge, six things handed over.
 */
create or replace function public.buy_avatar_item(target uuid, expect integer default null)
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
    /* Already theirs, but a bundle bought before a limb was added to
       it is still short of that limb, so hand over what is missing. */
    perform public.give_bundle_rest(item.bundle_key, me);
    return;
  end if;

  if item.creator_id = me then
    insert into public.avatar_owned (item_id, user_id, paid) values (target, me, 0)
    on conflict do nothing;
    perform public.give_bundle_rest(item.bundle_key, me);
    return;
  end if;

  if not item.is_public or item.status <> 'approved' or item.maker_suspended then
    raise exception 'That is not for sale.';
  end if;

  if item.sells_until is not null and item.sells_until <= now() then
    raise exception 'That was limited, and the time to take it has passed.';
  end if;

  costs := public.price_today(item.id, item.price, item.sells_until);

  if expect is not null and expect <> costs then
    raise exception 'That price just changed. It costs % Brix now.', costs;
  end if;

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

  perform public.give_bundle_rest(item.bundle_key, me);
end;
$$;
revoke all on function public.buy_avatar_item(uuid, integer) from public;
grant execute on function public.buy_avatar_item(uuid, integer) to authenticated;

-- ------------------------------------------------------------- the shelf

/*
 * One row per bundle, named after the bundle rather than after its
 * torso, and `owned` only once every limb of it is theirs.
 *
 * `bundle_key` comes back too, because a card for a limb has no mesh
 * and no shape to draw: the only thing that says what it looks like is
 * which bundle it belongs to.
 */
drop function if exists public.avatar_shelf(
  text, text, integer, text, text, integer, integer, boolean, boolean, integer);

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
  shape text, bundle_key text
)
language sql stable security definer
set search_path = public, extensions as $$
  select i.id, i.content_id, i.kind, i.slot,
         coalesce(b.name, i.name), i.description, i.price,
         i.image_path, i.image_bucket, i.preview_path, m.preview_path, i.sells_until,
         m.file_path, t.file_path,
         c.id, c.username, c.display_name,
         coalesce(c.is_verified, false) or coalesce(c.is_admin, false),
         coalesce(c.is_admin, false) or coalesce(c.is_moderator, false),
         i.created_at,
         case when i.bundle_key is null then
           exists (select 1 from public.avatar_owned o
                    where o.item_id = i.id and o.user_id = auth.uid())
         else
           /* Every limb of it, or it is not theirs yet. */
           not exists (
             select 1 from public.avatar_items s
              where s.bundle_key = i.bundle_key
                and s.is_public and s.status = 'approved' and not s.is_removed
                and not exists (select 1 from public.avatar_owned o
                                 where o.item_id = s.id and o.user_id = auth.uid()))
         end,
         (select count(*)::int from public.avatar_owned o
           where o.item_id = i.id and o.user_id <> i.creator_id),
         (select count(*)::int from public.avatar_favourites f where f.item_id = i.id),
         exists (select 1 from public.avatar_favourites f
                  where f.item_id = i.id and f.user_id = auth.uid()),
         g.id, g.slug, g.name,
         i.shape, i.bundle_key
    from public.avatar_items i
    join public.profiles c on c.id = i.creator_id and not c.is_suspended
    left join public.communities g on g.id = i.community_id
    left join public.assets m on m.id = i.mesh_id
    left join public.assets t on t.id = i.texture_id
    left join public.avatar_bundles b on b.key = i.bundle_key
   where i.status = 'approved' and i.is_public and not i.is_removed
     /* A bundle shows up once, as its torso. */
     and (i.bundle_key is null or i.slot = 'torso')
     and (of_kind is null or i.kind = of_kind)
     and (term is null or btrim(term) = ''
          or coalesce(b.name, i.name) ilike '%' || btrim(term) || '%')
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

-- ------------------------------------------------------------- the shelf

/*
 * One row per bundle, named after the bundle rather than after its
 * torso, and `owned` only once every limb of it is theirs.
 *
 * `bundle_key` comes back too, because a card for a limb has no mesh
 * and no shape to draw: the only thing that says what it looks like is
 * which bundle it belongs to.
 */
drop function if exists public.avatar_shelf(
  text, text, integer, text, text, integer, integer, boolean, boolean, integer);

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
  shape text, bundle_key text
)
language sql stable security definer
set search_path = public, extensions as $$
  select i.id, i.content_id, i.kind, i.slot,
         coalesce(b.name, i.name), i.description, i.price,
         i.image_path, i.image_bucket, i.preview_path, m.preview_path, i.sells_until,
         m.file_path, t.file_path,
         c.id, c.username, c.display_name,
         coalesce(c.is_verified, false) or coalesce(c.is_admin, false),
         coalesce(c.is_admin, false) or coalesce(c.is_moderator, false),
         i.created_at,
         case when i.bundle_key is null then
           exists (select 1 from public.avatar_owned o
                    where o.item_id = i.id and o.user_id = auth.uid())
         else
           /* Every limb of it, or it is not theirs yet. */
           not exists (
             select 1 from public.avatar_items s
              where s.bundle_key = i.bundle_key
                and s.is_public and s.status = 'approved' and not s.is_removed
                and not exists (select 1 from public.avatar_owned o
                                 where o.item_id = s.id and o.user_id = auth.uid()))
         end,
         (select count(*)::int from public.avatar_owned o
           where o.item_id = i.id and o.user_id <> i.creator_id),
         (select count(*)::int from public.avatar_favourites f where f.item_id = i.id),
         exists (select 1 from public.avatar_favourites f
                  where f.item_id = i.id and f.user_id = auth.uid()),
         g.id, g.slug, g.name,
         i.shape, i.bundle_key
    from public.avatar_items i
    join public.profiles c on c.id = i.creator_id and not c.is_suspended
    left join public.communities g on g.id = i.community_id
    left join public.assets m on m.id = i.mesh_id
    left join public.assets t on t.id = i.texture_id
    left join public.avatar_bundles b on b.key = i.bundle_key
   where i.status = 'approved' and i.is_public and not i.is_removed
     /* A bundle shows up once, as its torso. */
     and (i.bundle_key is null or i.slot = 'torso')
     and (of_kind is null or i.kind = of_kind)
     and (term is null or btrim(term) = ''
          or coalesce(b.name, i.name) ilike '%' || btrim(term) || '%')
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
