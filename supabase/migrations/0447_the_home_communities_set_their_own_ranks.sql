begin;

/*
 * The Kobblon and Workspace Crew communities hand out their own ranks.
 *
 * Staw: "theres the kobblon & workspace crew communities that id like
 * to automate by the website itself, so for example staff members
 * could automatically get their ranks in these communities, and same
 * for testers".
 *
 * 0443 and 0444 did this for the Staff community. These two are NOT
 * that community, and copying it unchanged would have been a disaster
 * worth spelling out, because all three hazards are live right now:
 *
 *  1. They are PUBLIC and they have ordinary members. The Kobblon
 *     community has fifteen people in it who are not staff. The Staff
 *     sync DELETES somebody who is not staff, which there is correct
 *     and here would empty the community.
 *
 *  2. Ranks sit ABOVE the staff ones. stawrer wears CEO in both, and
 *     is a superadmin, so a straight mapping demotes the CEO to Staff.
 *     The account called Kobblon wears Kobblon.
 *
 *  3. Ranks sit BESIDE them that mean something else. Swag People,
 *     Verified Devs, and the Testers who were ranked by hand. None of
 *     those is a staff rank and none is this function''s business.
 *
 * So the rule is: this only ever touches a rank it MANAGES. A person
 * wearing anything else is left exactly as they are, in or out.
 *
 * Staw on the mapping: "staff is the highest rank within the staff
 * idk how to explain that, just do like for the staff community".
 * So Workspace Crew gains Administrator and Moderator, which it did
 * not have, and all three communities now map the same way.
 */

-- -------------------------------------------- the ranks that must exist

/*
 * Workspace Crew had only Staff of the three. Without the other two,
 * "like the staff community" would have meant demoting the admins who
 * are wearing Staff today to nothing at all.
 *
 * Slotted above Verified Devs(3) by renumbering nothing: Staff moves
 * to 6, Administrator 5, Moderator 4. The ranks below keep their
 * numbers and so their order.
 */
do $$
declare ws uuid;
begin
  select id into ws from public.communities where content_id = 1005;
  if ws is null then
    raise notice 'no Workspace Crew here, skipping its ranks';
    return;
  end if;

  update public.community_ranks set rank = 6
   where community_id = ws and name = 'Staff';

  insert into public.community_ranks (community_id, name, rank)
       values (ws, 'Administrator', 5), (ws, 'Moderator', 4)
  on conflict do nothing;
end $$;

/*
 * The Staff community gets a Kobblon rank, because it is about to get
 * the Kobblon account as its owner.
 *
 * Staw: "the staff community should be owned by kobblon and staw gets
 * CEO rank while the owner, kobblon, gets Kobblon Role".
 *
 * CEO comes down from 254 to 253 to make room, which is exactly the
 * numbering the Kobblon and Workspace Crew communities already use:
 * Kobblon 254, CEO 253. 254 is the ceiling the check constraint
 * allows, so there is no room above CEO without moving it.
 */
do $$
declare st uuid;
begin
  select id into st from public.communities where content_id = 1618;
  if st is null then return; end if;

  /*
   * 254 is the ceiling the check constraint allows, so whatever is
   * sitting on it has to come down before Kobblon can go up. In
   * production that is CEO. Done by number rather than by name
   * because a community that was set up by hand may have anything
   * there, and an `on conflict do nothing` that silently swallows the
   * clash leaves the rank missing and the rest of this block quietly
   * doing nothing. That is exactly what happened on the first run
   * here, where the local Staff community had `Owner` at 254.
   */
  update public.community_ranks set rank = 253
   where community_id = st and rank = 254 and name <> 'Kobblon'
     and not exists (select 1 from public.community_ranks x
                      where x.community_id = st and x.rank = 253);

  insert into public.community_ranks (community_id, name, rank)
       values (st, 'Kobblon', 254)
  on conflict do nothing;
end $$;

-- ------------------------------------------------------- what it manages

/*
 * The only ranks this function will ever write or take away.
 *
 * Anything not on this list is somebody else''s decision. CEO,
 * Kobblon, Verified Devs and Swag People are not here, so a person
 * wearing one keeps it whatever their staff rank does.
 *
 * Member and Fans ARE here, and leaving them out was a real bug
 * caught by the fixture rather than by reading: they are the floor a
 * person falls back to, so a guard that refuses to overwrite them is
 * a guard that can never promote anybody OUT of the floor. An admin
 * sitting at Member stayed at Member, which is precisely the case
 * this migration exists to fix.
 */
create or replace function public.managed_rank(nm text)
returns boolean
language sql immutable as $$
  select nm in ('Staff', 'Administrator', 'Moderator', 'Tester',
                'Member', 'Fans')
$$;

-- ------------------------------------------------------------- the sync

create or replace function public.sync_home_communities(who uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  home    record;
  rank    text;
  tester  boolean;
  named   text;
  want    public.community_role;
  rid     uuid;
  nowrank text;
  backto  text;
begin
  if who is null then return; end if;

  rank := public.staff_rank(who);
  select coalesce(p.is_tester, false) into tester
    from public.profiles p where p.id = who;

  /*
   * Staff wins over tester. Somebody who is both is shown the thing
   * that carries the power, not the badge.
   */
  named := case
             when rank = 'superadmin' then 'Staff'
             when rank = 'admin'      then 'Administrator'
             when rank = 'moderator'  then 'Moderator'
             when tester              then 'Tester'
             else null
           end;

  want := case
            when rank = 'superadmin' then 'staff'::public.community_role
            when rank = 'admin'      then 'admin'::public.community_role
            when rank = 'moderator'  then 'moderator'::public.community_role
            else 'member'::public.community_role
          end;

  for home in
    select c.id, c.owner_id,
           /* What a person falls back to here when they are nobody. */
           case when c.content_id = 1005 then 'Fans' else 'Member' end as plain
      from public.communities c
     where c.content_id in (1003, 1005, 1618)
  loop
    /*
     * The owner is never touched. Demoting the owner of a community
     * because their Kobblon rank moved would be this function quietly
     * taking somebody''s community off them.
     */
    if home.owner_id = who then continue; end if;

    /* What they are wearing now, by name. */
    select r.name into nowrank
      from public.community_members m
      left join public.community_ranks r on r.id = m.rank_id
     where m.community_id = home.id and m.user_id = who;

    /*
     * Not a member, and nothing to give them: nothing happens. This
     * function does not recruit. It is also what keeps it off the
     * fifteen ordinary members of the Kobblon community.
     */
    if not found and named is null then continue; end if;

    /*
     * A member wearing something this function does not manage - CEO,
     * Kobblon, Swag People, Verified Devs - keeps it. That is the
     * guard that stops the CEO being demoted to Staff.
     */
    if found and nowrank is not null and not public.managed_rank(nowrank) then
      continue;
    end if;

    if named is null then
      /*
       * They have lost the rank. Staw: drop to Member / Fans, never
       * remove. They stay in the community.
       */
      backto := home.plain;
      select id into rid from public.community_ranks
       where community_id = home.id and name = backto;

      update public.community_members
         set role = 'member'::public.community_role, rank_id = rid
       where community_id = home.id and user_id = who;
      continue;
    end if;

    select id into rid from public.community_ranks
     where community_id = home.id and name = named;

    /*
     * A name this community does not have leaves the rank alone rather
     * than guessing at the nearest one.
     */
    if rid is null then continue; end if;

    insert into public.community_members (community_id, user_id, role, rank_id)
         values (home.id, who, want, rid)
    on conflict (community_id, user_id)
      do update set role = excluded.role, rank_id = excluded.rank_id;
  end loop;
end;
$$;

revoke all on function public.sync_home_communities(uuid) from public;

comment on function public.sync_home_communities is
  'Sets somebody''s rank in the Kobblon, Workspace Crew and Staff '
  'communities from their staff rank and tester flag. Only ever '
  'touches Staff, Administrator, Moderator and Tester: any other rank '
  'is left alone, and nobody is ever removed.';

-- ------------------------------------------------------------ the trigger

create or replace function public.on_home_rank_change()
returns trigger
language plpgsql security definer
set search_path = public, extensions as $$
begin
  perform public.sync_home_communities(new.id);
  return new;
end;
$$;

drop trigger if exists profiles_home_communities on public.profiles;

/*
 * Named columns, so an ordinary profile update - a username, a bio,
 * the Brix count that moves on every purchase - does not go and read
 * three communities on its way through.
 */
create trigger profiles_home_communities
  after insert or update of is_moderator, is_admin, is_superadmin, is_tester
  on public.profiles
  for each row execute function public.on_home_rank_change();

-- ------------------------------------------------- everybody already here

/*
 * Without this the communities only correct themselves as ranks change
 * from this moment, and the people who have been staff for months
 * would keep whatever they were given by hand. Two are wrong today:
 * a moderator wearing Administrator, and an admin wearing Member.
 */
do $$
declare n int := 0; one record;
begin
  for one in select id from public.profiles
              where is_moderator or is_admin or is_superadmin or is_tester
  loop
    perform public.sync_home_communities(one.id);
    n := n + 1;
  end loop;
  raise notice 'reconciled % accounts', n;
end $$;

-- --------------------------------------------------- the Staff community

/*
 * Staw: "the staff community should be owned by kobblon and staw gets
 * CEO rank while the owner, kobblon, gets Kobblon Role".
 *
 * LAST in this file, and that is not tidiness. It ran before the
 * reconcile on the first draft, and the reconcile undid it: the loop
 * reached stawrer, saw a superadmin, and wrote Staff over the CEO
 * this block had just given him. A named instruction about one person
 * has to be the final word, not something a loop gets to revisit.
 *
 * By username rather than by a pasted id, so this file says what it
 * means and does nothing at all where those accounts are absent.
 */
do $$
declare
  st   uuid;
  kob  uuid;
  staw uuid;
  rid  uuid;
  was  uuid;
begin
  select id into st from public.communities where content_id = 1618;
  if st is null then raise notice 'no Staff community here'; return; end if;

  select id into kob  from public.profiles where username = 'Kobblon';
  select id into staw from public.profiles where username = 'stawrer';
  if kob is null or staw is null then
    raise notice 'Kobblon or stawrer not here, leaving the Staff community alone';
    return;
  end if;

  select owner_id into was from public.communities where id = st;

  update public.communities set owner_id = kob where id = st;

  /* The Kobblon account wears Kobblon, as its owner. */
  select id into rid from public.community_ranks
   where community_id = st and name = 'Kobblon';
  insert into public.community_members (community_id, user_id, role, rank_id)
       values (st, kob, 'owner'::public.community_role, rid)
  on conflict (community_id, user_id)
    do update set role = 'owner'::public.community_role, rank_id = excluded.rank_id;

  /* Staw keeps CEO, now as a member rather than as the owner. */
  select id into rid from public.community_ranks
   where community_id = st and name = 'CEO';
  insert into public.community_members (community_id, user_id, role, rank_id)
       values (st, staw, 'admin'::public.community_role, rid)
  on conflict (community_id, user_id)
    do update set role = 'admin'::public.community_role, rank_id = excluded.rank_id;

  raise notice 'Staff community owner % -> %', was, kob;
end $$;


commit;
