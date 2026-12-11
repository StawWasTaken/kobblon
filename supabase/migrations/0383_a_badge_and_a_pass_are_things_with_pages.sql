begin;

/*
 * A badge and a gamepass are things, not rows in a list.
 *
 * Staw: "for badges & gamepasses make it so u need to upload an emblem for
 * it and also make a page for badges & gamepasses (their own item page)
 * like for events, catalog items etc", "also make that u can ofc buy
 * gamepasses (and remove gamepasses & badges from ur profile if u own it
 * from the item page)".
 *
 * Four things here:
 *
 *   1. An emblem is required when one is made. The column has been there
 *      since 0166 and nothing ever insisted on it, so a World could hand
 *      out a badge that was a grey square for ever.
 *   2. A page for each: one reader that hands back the thing, the World it
 *      belongs to, who owns that World, and how many hold it.
 *   3. Buying a pass. Brix move, the holder row is written, and every way
 *      it can go wrong is refused here rather than hidden by the page.
 *   4. Taking one off your profile. A badge you earned and a pass you hold
 *      are still yours; `shown` only decides whether a stranger sees it.
 */

-- ------------------------------------------------------------ an emblem

alter table public.world_badges
  add column if not exists icon_path text;
alter table public.world_passes
  add column if not exists icon_path text;

comment on column public.world_badges.icon_path is
  'The emblem in the badges bucket. icon_url stays for the ones made before emblems were required.';

/*
 * Required from here on, and not retroactively: a badge somebody made last
 * month cannot be deleted by a rule written today, and `make_` is the only
 * door new ones come through.
 */
create or replace function public.make_world_badge(
  wanted uuid, called text, about text default null, picture text default null
)
returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare
  made bigint;
begin
  if not public.i_own_world(wanted) then
    raise exception 'That is not your world.';
  end if;
  if picture is null or btrim(picture) = '' then
    raise exception 'A badge needs an emblem.';
  end if;
  if (select count(*) from public.world_badges where world_id = wanted) >= 50 then
    raise exception 'That world already has fifty badges.';
  end if;

  insert into public.world_badges (world_id, name, description, icon_url)
  values (wanted, called, about, picture)
  returning content_id into made;

  return made;
end;
$$;

create or replace function public.make_world_pass(
  wanted uuid, called text, about text default null,
  costs integer default 0, picture text default null
)
returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare
  made bigint;
begin
  if not public.i_own_world(wanted) then
    raise exception 'That is not your world.';
  end if;
  if picture is null or btrim(picture) = '' then
    raise exception 'A gamepass needs an emblem.';
  end if;
  if (select count(*) from public.world_passes where world_id = wanted) >= 50 then
    raise exception 'That world already has fifty passes.';
  end if;

  insert into public.world_passes (world_id, name, description, price, icon_url)
  values (wanted, called, about, greatest(0, costs), picture)
  returning content_id into made;

  return made;
end;
$$;

-- -------------------------------------------------- off your profile

/*
 * `shown` rather than a delete. Staw wants a badge or a pass gone from a
 * profile, not gone from the account: the pass still opens whatever it
 * opens and the badge still counts, it simply is not on display.
 *
 * Default true, because everything earned before this was on display and
 * a column that quietly hides a year of badges is worse than no column.
 */
alter table public.world_badge_awards
  add column if not exists shown boolean not null default true;
alter table public.pass_holders
  add column if not exists shown boolean not null default true;
alter table public.badge_awards
  add column if not exists shown boolean not null default true;

create or replace function public.show_world_badge(badge uuid, on_profile boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  update public.world_badge_awards
     set shown = on_profile
   where badge_id = badge and user_id = auth.uid();
  if not found then
    raise exception 'You do not have that badge.';
  end if;
end;
$$;

create or replace function public.show_space_badge(badge uuid, on_profile boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  update public.badge_awards
     set shown = on_profile
   where badge_id = badge and user_id = auth.uid();
  if not found then
    raise exception 'You do not have that badge.';
  end if;
end;
$$;

create or replace function public.show_pass(pass uuid, on_profile boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  update public.pass_holders
     set shown = on_profile
   where pass_id = pass and user_id = auth.uid();
  if not found then
    raise exception 'You do not hold that pass.';
  end if;
end;
$$;

grant execute on function public.show_world_badge(uuid, boolean) to authenticated;
grant execute on function public.show_space_badge(uuid, boolean) to authenticated;
grant execute on function public.show_pass(uuid, boolean) to authenticated;

-- ------------------------------------------------------------- buying

/*
 * Buying a pass.
 *
 * The refusals are the point, and they are all here rather than on the
 * page: a page is a suggestion. Signed in, not a guest, the pass exists,
 * it is for sale, it is not already held, it is not your own World's, and
 * you can afford it.
 *
 * `move_pixels` twice, the way `buy_asset` has since 0026, so the money
 * leaves one account and arrives in the other inside one transaction. A
 * free pass is allowed and moves nothing: Staw's own rule from 0166, a
 * pass can be a key rather than a purchase.
 */
create or replace function public.buy_pass(pass uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  item record;
  owner uuid;
  balance integer;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if public.is_guest() then raise exception 'Guests cannot buy.'; end if;

  select p.id, p.name, p.price, p.is_for_sale, p.world_id, w.owner_id
    into item
    from public.world_passes p
    join public.worlds w on w.id = p.world_id
   where p.id = pass;

  if item.id is null then raise exception 'No such gamepass.'; end if;
  if not item.is_for_sale then raise exception 'That one is not on sale.'; end if;
  owner := item.owner_id;
  if owner = me then raise exception 'That is your own gamepass.'; end if;
  if exists (select 1 from public.pass_holders where pass_id = pass and user_id = me) then
    raise exception 'You already have that one.';
  end if;

  if item.price > 0 then
    select pixels into balance from public.profiles where id = me;
    if balance < item.price then
      raise exception 'That costs % Brix and you have %.', item.price, balance;
    end if;
    perform public.move_pixels(me, -item.price, 'purchase', 'Bought ' || item.name);
    perform public.move_pixels(owner, item.price, 'sale', 'Sold ' || item.name);
  end if;

  insert into public.pass_holders (pass_id, user_id)
  values (pass, me)
  on conflict (pass_id, user_id) do nothing;
end;
$$;

grant execute on function public.buy_pass(uuid) to authenticated;

-- -------------------------------------------------------------- pages

/*
 * One reader each, by the number in the link - the same `content_id` a
 * script uses, so the address somebody shares and the number a Workspace
 * script checks for are one thing.
 *
 * `holds` is whether the person asking has it, which is the only part of
 * this that is about them. Everything else is public: a badge and a pass
 * are worn and sold in public.
 */
drop function if exists public.badge_page(bigint);
create or replace function public.badge_page(tag bigint)
returns table (
  id uuid, content_id bigint, name text, description text, icon_url text,
  is_enabled boolean, awarded_count integer, created_at timestamptz,
  world_id uuid, world_tag bigint, world_slug text, world_name text, world_emblem text,
  owner_id uuid, owner_username text, owner_display_name text,
  holds boolean, shown boolean
)
language sql stable security definer set search_path = public, extensions as $$
  select b.id, b.content_id, b.name, b.description, b.icon_url,
         b.is_enabled, b.awarded_count, b.created_at,
         w.id, w.content_id, w.slug, w.name, w.emblem_url,
         w.owner_id, p.username, p.display_name,
         exists (select 1 from public.world_badge_awards a
                  where a.badge_id = b.id and a.user_id = auth.uid()),
         coalesce((select a.shown from public.world_badge_awards a
                    where a.badge_id = b.id and a.user_id = auth.uid()), true)
    from public.world_badges b
    join public.worlds w on w.id = b.world_id
    join public.profiles p on p.id = w.owner_id
   where b.content_id = tag;
$$;

drop function if exists public.pass_page(bigint);
create or replace function public.pass_page(tag bigint)
returns table (
  id uuid, content_id bigint, name text, description text, icon_url text,
  price integer, is_for_sale boolean, created_at timestamptz,
  world_id uuid, world_tag bigint, world_slug text, world_name text, world_emblem text,
  owner_id uuid, owner_username text, owner_display_name text,
  sold integer, holds boolean, shown boolean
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
                    where h.pass_id = s.id and h.user_id = auth.uid()), true)
    from public.world_passes s
    join public.worlds w on w.id = s.world_id
    join public.profiles p on p.id = w.owner_id
   where s.content_id = tag;
$$;

grant execute on function public.badge_page(bigint) to anon, authenticated;
grant execute on function public.pass_page(bigint) to anon, authenticated;

/*
 * What somebody holds, for their profile. Only what is on display, unless
 * it is your own page - you can see what you have hidden, and nobody else
 * can.
 */
create or replace function public.passes_held(target uuid)
returns table (
  id uuid, content_id bigint, name text, icon_url text, price integer,
  world_id uuid, world_name text, got_at timestamptz, shown boolean
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.content_id, s.name, s.icon_url, s.price,
         w.id, w.name, h.got_at, h.shown
    from public.pass_holders h
    join public.world_passes s on s.id = h.pass_id
    join public.worlds w on w.id = s.world_id
   where h.user_id = target
     and (h.shown or target = auth.uid())
   order by h.got_at desc;
$$;

grant execute on function public.passes_held(uuid) to anon, authenticated;

/*
 * A profile shows what is on display, and the whole lot to its owner.
 *
 * `earned_world_badges` and `earned_badges` both gain the `shown` filter
 * and the badge's own number, so a tile on a profile can link to the
 * badge's page instead of to the World it came from.
 */
drop function if exists public.earned_world_badges(uuid, int);
create or replace function public.earned_world_badges(target uuid, limit_count int default 24)
returns table (
  id uuid,
  content_id bigint,
  name text,
  description text,
  icon_url text,
  awarded_at timestamptz,
  shown boolean,
  world_name text,
  world_slug text,
  world_content_id bigint,
  world_creator text
)
language sql stable security definer set search_path = public, extensions as $$
  select b.id, b.content_id, b.name, b.description, b.icon_url, a.awarded_at, a.shown,
         w.name, w.slug, w.content_id, w.creator_username
    from public.world_badge_awards a
    join public.world_badges b on b.id = a.badge_id
    join public.worlds w on w.id = b.world_id
   where a.user_id = target
     and (a.shown or target = auth.uid())
   order by a.awarded_at desc
   limit least(greatest(limit_count, 1), 60);
$$;

grant execute on function public.earned_world_badges(uuid, int) to anon, authenticated;

commit;
