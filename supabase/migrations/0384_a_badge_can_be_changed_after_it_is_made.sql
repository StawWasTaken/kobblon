begin;

/*
 * Editing a badge or a gamepass.
 *
 * Staw: "we cant actually edit gamepasses & badges fix that". The
 * functions have been there since 0166 and nothing on the website called
 * them, and neither could change the emblem - which is the one thing 0383
 * started insisting on, so a badge made with the wrong picture was stuck
 * with it for ever.
 *
 * `null` still leaves a field alone, and the emblem is the same: null
 * keeps it, a path replaces it, and it cannot be cleared, because a badge
 * with no emblem is the thing 0383 refuses to make.
 */
/* The old signatures go first. Leaving them beside the new ones makes
   every call ambiguous - "function public.edit_world_pass(uuid, unknown)
   is not unique" - which a test caught here and a person would have
   caught in production. */
drop function if exists public.edit_world_badge(uuid, text, text, boolean);
drop function if exists public.edit_world_pass(uuid, text, text, integer, boolean);

create or replace function public.edit_world_badge(
  badge uuid, called text default null, about text default null,
  enabled boolean default null, picture text default null
)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  owns boolean;
begin
  select public.i_own_world(world_id) into owns from public.world_badges where id = badge;
  if owns is not true then
    raise exception 'That is not your badge.';
  end if;
  if picture is not null and btrim(picture) = '' then
    raise exception 'A badge needs an emblem.';
  end if;

  update public.world_badges
     set name = coalesce(called, name),
         description = coalesce(about, description),
         is_enabled = coalesce(enabled, is_enabled),
         icon_url = coalesce(picture, icon_url)
   where id = badge;
end;
$$;

create or replace function public.edit_world_pass(
  pass uuid, called text default null, about text default null,
  costs integer default null, selling boolean default null, picture text default null
)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  owns boolean;
begin
  select public.i_own_world(world_id) into owns from public.world_passes where id = pass;
  if owns is not true then
    raise exception 'That is not your pass.';
  end if;
  if picture is not null and btrim(picture) = '' then
    raise exception 'A gamepass needs an emblem.';
  end if;

  update public.world_passes
     set name = coalesce(called, name),
         description = coalesce(about, description),
         price = coalesce(greatest(0, costs), price),
         is_for_sale = coalesce(selling, is_for_sale),
         icon_url = coalesce(picture, icon_url)
   where id = pass;
end;
$$;

grant execute on function public.edit_world_badge(uuid, text, text, boolean, text) to authenticated;
grant execute on function public.edit_world_pass(uuid, text, text, integer, boolean, text) to authenticated;

/*
 * Throwing one away.
 *
 * Only the World's owner, and a pass that somebody has bought cannot go:
 * deleting it would take a thing out of somebody's inventory that they
 * paid for. It goes off sale instead, which is what `is_for_sale` is for.
 */
create or replace function public.drop_world_badge(badge uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  owns boolean;
  given integer;
begin
  select public.i_own_world(world_id) into owns from public.world_badges where id = badge;
  if owns is not true then
    raise exception 'That is not your badge.';
  end if;
  select count(*) into given from public.world_badge_awards where badge_id = badge;
  if given > 0 then
    raise exception 'People have earned that one. Switch it off instead.';
  end if;
  delete from public.world_badges where id = badge;
end;
$$;

create or replace function public.drop_world_pass(pass uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  owns boolean;
  sold integer;
begin
  select public.i_own_world(world_id) into owns from public.world_passes where id = pass;
  if owns is not true then
    raise exception 'That is not your pass.';
  end if;
  select count(*) into sold from public.pass_holders where pass_id = pass;
  if sold > 0 then
    raise exception 'People have bought that one. Take it off sale instead.';
  end if;
  delete from public.world_passes where id = pass;
end;
$$;

grant execute on function public.drop_world_badge(uuid) to authenticated;
grant execute on function public.drop_world_pass(uuid) to authenticated;

commit;
