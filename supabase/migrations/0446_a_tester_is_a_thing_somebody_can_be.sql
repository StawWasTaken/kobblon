begin;

/*
 * Testers.
 *
 * Staw: "same for testers (that we can set on the staff center)".
 *
 * A tester is not staff. They moderate nothing, they see no panel,
 * and `staff_rank` does not know about them. The only thing being
 * said here is "this person tests", so the only thing it buys is a
 * rank in a community, which 0447 hands out.
 *
 * Kept as its own column rather than folded into the staff ranks for
 * exactly that reason. `is_moderator`, `is_admin` and `is_superadmin`
 * are read by permission checks all over this schema, and a tester
 * slipping into one of those would hand out real power by accident.
 */

alter table public.profiles
  add column if not exists is_tester boolean not null default false;

comment on column public.profiles.is_tester is
  'Tests Kobblon before everybody else. Carries no power at all: it is '
  'read for community rank and nothing else.';

/*
 * Who may say so.
 *
 * A superadmin, and nobody else, which is where `set_staff_rank`
 * already draws the line. The whole row in the staff centre is a
 * superadmin''s since 0298.
 *
 * `security definer` for the write, and the check is on the CALLER,
 * because definer changes a function''s rights and not who it reports
 * as. That is the third trap in this project and it cost the worst
 * bug here so far.
 */
create or replace function public.set_tester(who uuid, yes boolean)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not coalesce((select p.is_superadmin from public.profiles p
                    where p.id = auth.uid()), false) then
    raise exception 'Only a superadmin may set who is a tester.';
  end if;

  if who is null then
    raise exception 'Nobody named.';
  end if;

  update public.profiles set is_tester = coalesce(yes, false)
   where id = who;
end;
$$;

revoke all on function public.set_tester(uuid, boolean) from public;
grant execute on function public.set_tester(uuid, boolean) to authenticated;

comment on function public.set_tester is
  'Marks somebody a tester, or stops. Superadmin only. The community '
  'rank follows by trigger.';

-- ------------------------------------------- the staff centre can see it

/*
 * `admin_find_people` has to hand the flag back, or the staff centre
 * cannot draw the control in the right state and every tester would
 * read as not one.
 *
 * Dropped and recreated rather than replaced: `create or replace`
 * cannot widen a `returns table`, which 0268 ran into and said so.
 * Everything else about it is unchanged, plus a `tester` filter
 * beside the others since the list is there to be filtered.
 */
drop function if exists public.admin_find_people(
  text, text, integer, integer, timestamptz, timestamptz, text, integer);

create function public.admin_find_people(
  search text default null,
  only_kind text default null,
  min_pixels integer default null,
  max_pixels integer default null,
  joined_since timestamptz default null,
  joined_before timestamptz default null,
  order_by text default 'rank',      -- rank | new | old | rich | poor | name
  how_many integer default 50
)
returns table(
  id uuid, username text, display_name text, avatar_url text,
  content_id bigint, pixels integer, is_verified boolean, is_moderator boolean,
  is_suspended boolean, is_admin boolean, has_staff_badge boolean,
  is_guest boolean, created_at timestamptz,
  is_banned boolean,
  suspended_until timestamptz,
  past_sanctions integer,
  /* New here: both answer a question the panel could not ask before. */
  is_superadmin boolean,
  has_email boolean,
  must_set_password boolean,
  /* On its way out, and the day the data actually goes. */
  closed_at timestamptz,
  erase_after timestamptz,
  /* New here: so the staff centre can show and set it. */
  is_tester boolean
)
language plpgsql stable security definer
set search_path = public, extensions as $$
declare
  term text := nullif(btrim(coalesce(search, '')), '');
  kind text := nullif(btrim(lower(coalesce(only_kind, ''))), '');
  take integer := least(greatest(coalesce(how_many, 50), 1), 200);
begin
  if not public.is_moderator() then
    raise exception 'This is staff only.' using errcode = '42501';
  end if;

  return query
    select p.id, p.username, p.display_name, p.avatar_url, p.content_id,
           p.pixels, p.is_verified, p.is_moderator, p.is_suspended,
           p.is_admin, p.has_staff_badge, p.is_guest, p.created_at,
           exists (select 1 from public.violations v
                    where v.user_id = p.id and v.action = 'termination'
                      and not v.is_void),
           p.suspended_until,
           (select count(*)::integer from public.violations v
             where v.user_id = p.id and not v.is_void),
           p.is_superadmin,
           p.has_email,
           p.must_set_password,
           p.closed_at,
           p.erase_after,
           coalesce(p.is_tester, false)
      from public.profiles p
     where (term is null
            or p.username ilike '%' || term || '%'
            or p.display_name ilike '%' || term || '%'
            or p.content_id::text = term)
       and (kind is null or case kind
             when 'staff'     then p.is_admin or p.is_superadmin or p.is_moderator
             when 'admin'     then p.is_admin or p.is_superadmin
             when 'moderator' then p.is_moderator
             when 'verified'  then p.is_verified
             when 'guest'     then p.is_guest
             when 'real'      then not p.is_guest
             when 'suspended' then p.is_suspended
             when 'banned'    then exists (select 1 from public.violations v
                                            where v.user_id = p.id
                                              and v.action = 'termination'
                                              and not v.is_void)
             when 'no_email'  then not p.has_email
             when 'closing'   then p.closed_at is not null
             /*
              * The Klub does not exist yet. It is named here because the
              * filter is written once and Staw said it is coming - and a
              * filter that quietly returns everybody would be worse than
              * one that returns nobody, which is at least true today.
              */
             when 'tester'    then coalesce(p.is_tester, false)
             when 'klub'      then false
             else true
           end)
       and (min_pixels is null or p.pixels >= min_pixels)
       and (max_pixels is null or p.pixels <= max_pixels)
       and (joined_since is null or p.created_at >= joined_since)
       and (joined_before is null or p.created_at < joined_before)
     order by
       case when order_by = 'rank' then 0 end,
       case when order_by = 'rank' then p.is_superadmin end desc nulls last,
       case when order_by = 'rank' then p.is_admin end desc nulls last,
       case when order_by = 'rank' then p.is_moderator end desc nulls last,
       case when order_by in ('rank', 'new') then p.created_at end desc nulls last,
       case when order_by = 'old' then p.created_at end asc nulls last,
       case when order_by = 'rich' then p.pixels end desc nulls last,
       case when order_by = 'poor' then p.pixels end asc nulls last,
       case when order_by = 'name' then lower(p.username) end asc nulls last
     limit take;
end;
$$;

revoke all on function public.admin_find_people(
  text, text, integer, integer, timestamptz, timestamptz, text, integer) from public;
grant execute on function public.admin_find_people(
  text, text, integer, integer, timestamptz, timestamptz, text, integer) to authenticated;

commit;
