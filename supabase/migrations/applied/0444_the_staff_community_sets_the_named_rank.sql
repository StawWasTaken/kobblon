begin;

/*
 * The staff get the community's own named rank, not only the enum.
 *
 * Staw: "people arent set into roles yet (automatically it should be)".
 * Right, and 0443 is why. It set `community_members.role`, which is the
 * enum, and left `rank_id` null. The enum is not what anybody sees.
 *
 * Kobblon has two things here and they are not the same thing:
 *
 *   - `community_members.role`, an enum of owner/admin/member and, since
 *     0442, moderator/staff. It is what permission checks read.
 *   - `community_ranks`, a community's own named ranks with their own
 *     powers, joined by `community_members.rank_id`. It is what the
 *     member list draws and what `set_member_rank` writes.
 *
 * The Staff community already had the three he named, made by hand:
 * Staff at 3, Administrator at 2, Moderator at 1, under CEO at 254.
 * So the ask was always about these, and 0443 wrote the other one.
 *
 * Both are set from here on. The enum so the permission checks are
 * right, the rank so the page shows it.
 *
 * Matched on name rather than on the rank number, because the numbers
 * are a community's own ordering and somebody renumbering them should
 * not silently make every admin a moderator. A name that is not there
 * leaves rank_id null rather than guessing at the nearest.
 */

create or replace function public.sync_staff_community(who uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  home   uuid;
  want   public.community_role;
  named  text;
  rank   text;
  rid    uuid;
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

  named := case rank
             when 'superadmin' then 'Staff'
             when 'admin'      then 'Administrator'
             when 'moderator'  then 'Moderator'
             else null
           end;

  /*
   * The owner is left exactly as they are, in or out. Demoting the
   * owner of a community because their Kobblon rank changed would be
   * this function quietly taking somebody's community off them.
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

  if named is not null then
    select id into rid from public.community_ranks
     where community_id = home and name = named;
  end if;

  insert into public.community_members (community_id, user_id, role, rank_id)
       values (home, who, want, rid)
  on conflict (community_id, user_id)
    do update set role = excluded.role, rank_id = excluded.rank_id;
end;
$$;

/* Everybody who is already in, given the rank 0443 never set. */
do $$
declare p record;
begin
  for p in select id from public.profiles
            where is_moderator or is_admin or is_superadmin
  loop
    perform public.sync_staff_community(p.id);
  end loop;
end $$;

commit;
