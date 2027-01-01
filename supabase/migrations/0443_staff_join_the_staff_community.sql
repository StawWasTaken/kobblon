begin;

-- The Staff community fills and empties itself
-- -----------------------------------------------------------------------
--
-- Staw: become staff on Kobblon and you are in the Staff community with
-- the role that says which staff you are; stop being staff and you are
-- out. The community is content_id 1618.
--
--   moderator  -> 'moderator'
--   admin      -> 'admin'
--   superadmin -> 'staff'     (his choice, asked and answered)
--
-- 0442 added 'moderator' and 'staff' to `community_role`. They are used
-- here and not there on purpose: Postgres refuses a new enum value in the
-- transaction that created it.
--
-- Why a trigger on `profiles` and not a line inside `set_staff_rank`:
-- that function is not the only way a rank changes. `is_superadmin` is
-- granted in the database by hand, deliberately, because 0172 says a panel
-- that can promote only has to be stolen once. A hook in the panel's
-- function would miss every superadmin ever made. The booleans are the
-- truth, so the trigger watches the booleans.

-- ------------------------------------------------------- doing the work

/**
 * Put one person in the Staff community, or take them out.
 *
 * Reads the community by content_id at the moment it runs rather than
 * taking an id from anywhere: the caller has no business knowing which
 * row 1618 is, and a captured id is this project's oldest bug.
 *
 * Does nothing at all if the community is missing, which is the right
 * answer on a database where it has not been made yet. Losing a rank
 * must not fail because of that.
 */
create or replace function public.sync_staff_community(who uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  home  uuid;
  want  public.community_role;
  rank  text;
begin
  select id into home from public.communities where content_id = 1618;
  if home is null then return; end if;

  rank := public.staff_rank(who);

  want := case rank
            when 'superadmin' then 'staff'::public.community_role
            when 'admin'      then 'admin'::public.community_role
            when 'moderator'  then 'moderator'::public.community_role
            else null
          end;

  /*
   * The owner is left exactly as they are, in or out.
   *
   * `community_role` has one 'owner' and the community has an owner_id,
   * and demoting the owner of a community to 'moderator' because their
   * Kobblon rank changed would be this function quietly taking somebody's
   * community off them.
   */
  if exists (select 1 from public.communities
              where id = home and owner_id = who) then
    return;
  end if;

  if want is null then
    delete from public.community_members
     where community_id = home and user_id = who;
    return;
  end if;

  insert into public.community_members (community_id, user_id, role)
       values (home, who, want)
  on conflict (community_id, user_id) do update set role = excluded.role;
end;
$$;

revoke all on function public.sync_staff_community(uuid) from public;

comment on function public.sync_staff_community is
  'Reconciles one account''s place in the Staff community with their staff '
  'rank. Safe to call at any time: it sets the answer rather than moving '
  'towards it.';

-- ---------------------------------------------------------- the trigger

create or replace function public.on_staff_rank_change()
returns trigger
language plpgsql security definer
set search_path = public, extensions as $$
begin
  perform public.sync_staff_community(new.id);
  return new;
end;
$$;

drop trigger if exists profiles_staff_community on public.profiles;

/*
 * Named columns, so an ordinary profile update (a username, a bio, the
 * Brix count that moves on every purchase) does not go and read a
 * community on its way through.
 */
create trigger profiles_staff_community
  after insert or update of is_moderator, is_admin, is_superadmin
  on public.profiles
  for each row execute function public.on_staff_rank_change();

-- ------------------------------------------------------ the ones already in

/*
 * Everybody who is staff today, put in now. Without this the community
 * only fills as ranks change from this moment, and the people who have
 * been staff for months would never appear.
 */
do $$
declare n int := 0; one record;
begin
  if exists (select 1 from public.communities where content_id = 1618) then
    for one in select id from public.profiles
                where is_moderator or is_admin or is_superadmin loop
      perform public.sync_staff_community(one.id);
      n := n + 1;
    end loop;
    raise notice 'reconciled % staff accounts', n;
  else
    raise notice 'no community with content_id 1618 here, nothing to fill';
  end if;
end $$;

commit;
