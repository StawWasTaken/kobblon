begin;

/*
 * Klub Kobblon takes 15% off every Gamepass, and a price can be held to.
 *
 * Three things the applications asked for on 23 December, and one of them
 * is a real bug rather than a feature.
 *
 * Staw decided who carries the 15%: the World's owner. A Klub member pays
 * 85% and the owner is paid 85%. It costs Kobblon nothing and it is the
 * plainest to explain, and it is written in one place so the day that
 * changes is a one-line day.
 */

/**
 * What a Klub member pays for something listed at `price`.
 *
 * Rounded down to a whole Brix, and never below 1 for a thing that is not
 * free: 15% off a 1 Brix pass is 0, and a pass that costs nothing is a
 * different thing from a pass that is free to members. Free stays free.
 *
 * One function, because the price shown and the price charged have to be
 * worked out the same way. Two copies of this rule is a page that promises
 * 62 and a purchase that takes 63.
 */
create or replace function public.klub_price(price integer)
returns integer
language sql immutable set search_path = public, extensions as $$
  select case
    when coalesce(price, 0) <= 0 then 0
    else greatest(1, floor(price * 0.85)::integer)
  end
$$;

grant execute on function public.klub_price(integer) to anon, authenticated;

/**
 * What this person pays for something listed at `price`, right now.
 *
 * Signed out, or not in the Klub, that is the list price.
 */
create or replace function public.price_for_me(price integer)
returns integer
language sql stable security definer set search_path = public, extensions as $$
  select case
    when auth.uid() is not null and public.in_the_klub(auth.uid(), 'lite')
      then public.klub_price(price)
    else coalesce(price, 0)
  end
$$;

grant execute on function public.price_for_me(integer) to anon, authenticated;

/*
 * Buying a Gamepass, at the Klub price when there is one, and refusing a
 * price that moved.
 *
 * The applications: "Somebody can read 74, press Buy, and pay 9,999
 * because the owner changed it in between. The apps read the price again
 * just before buying, which leaves a gap of well under a second and does
 * not close it." Right, and a gap under a second is still a gap. Reading
 * it twice from outside cannot close it, because only the transaction
 * that charges can hold it still.
 *
 * So `expect` is what the person was shown. Left out, nothing changes and
 * what is already out keeps working. Given, the purchase refuses unless
 * that is what they would pay.
 *
 * The one-argument version is dropped rather than kept, because two
 * versions where the second argument has a default is an ambiguous call.
 * The three callers inside the database pass one argument and resolve to
 * this one with the default filled in.
 */
drop function if exists public.buy_pass(uuid);

create or replace function public.buy_pass(pass uuid, expect integer default null)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  item record;
  owner uuid;
  balance integer;
  costs integer;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if public.is_guest() then raise exception 'Guests cannot buy.'; end if;

  select p.id, p.name, p.price, p.is_for_sale, p.world_id, w.owner_id
    into item
    from public.world_passes p
    join public.worlds w on w.id = p.world_id
   where p.id = pass
     for update of p;

  if item.id is null then raise exception 'No such gamepass.'; end if;
  if not item.is_for_sale then raise exception 'That one is not on sale.'; end if;
  owner := item.owner_id;
  if owner = me then raise exception 'That is your own gamepass.'; end if;
  if exists (select 1 from public.pass_holders where pass_id = pass and user_id = me) then
    raise exception 'You already have that one.';
  end if;

  -- The Klub price if they are in the Klub, worked out the one way.
  costs := public.price_for_me(item.price);

  if expect is not null and expect <> costs then
    raise exception 'That price just changed. It costs % Brix now.', costs;
  end if;

  if costs > 0 then
    select pixels into balance from public.profiles where id = me;
    if balance < costs then
      raise exception 'That costs % Brix and you have %.', costs, balance;
    end if;
    -- The owner carries the Klub discount, so both sides move `costs`.
    perform public.move_pixels(me, -costs, 'purchase', 'Bought ' || item.name);
    perform public.move_pixels(owner, costs, 'sale', 'Sold ' || item.name);
  end if;

  insert into public.pass_holders (pass_id, user_id)
  values (pass, me)
  on conflict (pass_id, user_id) do nothing;
end;
$$;

grant execute on function public.buy_pass(uuid, integer) to authenticated;

/*
 * The same refusal for an avatar item.
 *
 * Its price already moves on its own through `price_today`, which makes
 * the gap wider here than for a pass, not narrower. No Klub discount on
 * these: Staw asked for 15% off Gamepasses and nothing else.
 */
drop function if exists public.buy_avatar_item(uuid);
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
end;
$$;

revoke all on function public.buy_avatar_item(uuid, integer) from public;
grant execute on function public.buy_avatar_item(uuid, integer) to authenticated;

/*
 * The price a Klub member pays, told to whoever is reading the page, so
 * nobody works it out a second time and gets it slightly wrong.
 *
 * Two numbers, because they answer two questions.
 *
 * `klub_price` is what a member pays, told to everybody whether or not
 * they are one. That is deliberate: the card shows a signed-out visitor
 * "Get it for 62 with Klub Kobblon", which is the whole point of it.
 *
 * `my_price` is what the person reading pays, right now. It is the one
 * the Buy button shows and the one it hands back as `expect`, so no page
 * ever works a price out for itself. A page that does its own arithmetic
 * is a page that promises 62 and takes 63 the day the rule changes.
 */
drop function if exists public.pass_page(bigint);

create or replace function public.pass_page(tag bigint)
returns table (
  id uuid, content_id bigint, name text, description text, icon_url text,
  price integer, is_for_sale boolean, created_at timestamptz,
  world_id uuid, world_tag bigint, world_slug text, world_name text, world_emblem text,
  owner_id uuid, owner_username text, owner_display_name text,
  sold integer, holds boolean, shown boolean, klub_price integer, my_price integer
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.content_id, s.name, s.description, s.icon_url,
         s.price, s.is_for_sale, s.created_at,
         w.id, w.content_id, w.slug, w.name, w.emblem_url,
         w.owner_id, p.username, p.display_name,
         (select count(*)::integer from public.pass_holders h where h.pass_id = s.id),
         exists (select 1 from public.pass_holders h
                  where h.pass_id = s.id and h.user_id = auth.uid()),
         coalesce((select h.shown from public.pass_holders h
                    where h.pass_id = s.id and h.user_id = auth.uid()), true),
         public.klub_price(s.price), public.price_for_me(s.price)
    from public.world_passes s
    join public.worlds w on w.id = s.world_id
    join public.profiles p on p.id = w.owner_id
   where s.content_id = tag;
$$;

grant execute on function public.pass_page(bigint) to anon, authenticated;

/*
 * And the same on a World's own list of passes. It returned
 * `setof world_passes`, so adding a column means spelling the columns
 * out: a `setof <table>` function cannot carry one the table does not
 * have. Every column it already returned is still there and in the same
 * order, so this is an addition and nothing else.
 */
drop function if exists public.passes_of(uuid);

create or replace function public.passes_of(wanted uuid)
returns table (
  id uuid, content_id bigint, world_id uuid, name text, description text,
  icon_url text, price integer, is_for_sale boolean, created_at timestamptz,
  icon_path text, klub_price integer, my_price integer
)
language sql stable set search_path = public, extensions as $$
  select p.id, p.content_id, p.world_id, p.name, p.description,
         p.icon_url, p.price, p.is_for_sale, p.created_at,
         p.icon_path, public.klub_price(p.price), public.price_for_me(p.price)
    from public.world_passes p
   where p.world_id = wanted
   order by p.created_at;
$$;

grant execute on function public.passes_of(uuid) to anon, authenticated;

commit;
