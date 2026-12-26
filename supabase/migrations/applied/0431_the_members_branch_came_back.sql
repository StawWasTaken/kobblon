begin;

/*
 * `give_starting_kit` stopped giving members their t-decal.
 *
 * 0149 gave `starting_kit.who` a third value, 'members', and moved the
 * Kobblon t-decal onto it: everybody who signs up gets it, a guest does
 * not. 0155's copy of the function read all three values.
 *
 * 0424 rewrote the query to add gender and wrote the WHERE clause as
 *
 *   (k.who = 'everybody' or (k.who = 'guest' and guest))
 *
 * which is 0155's clause with its third branch missing. Nothing throws.
 * The row is simply filtered out, so since 0424 was applied every new
 * account has been given eleven items instead of twelve and nobody has
 * been given the t-decal. It is the only 'members' row, so the whole
 * value has been dead.
 *
 * Proven before it was fixed, against a profile the signup trigger made
 * itself (is_guest false, gender null): give_starting_kit returned 12
 * and content_id 1196 was not among the items owned.
 *
 * This restores the branch and changes nothing else. The gendered
 * ordering, the empty-slot test and the ownership insert are 0424's.
 *
 * Deliberately no backfill. Staw's rule for the starter kits: nobody
 * who already has an account changes. The kit fills empty slots, so
 * running it again would dress people who chose to be bare. The members
 * who missed the t-decal are listed at the end of this file rather than
 * fixed by it.
 */

create or replace function public.give_starting_kit(target uuid)
returns integer
language plpgsql security definer
set search_path = public, extensions as $$
declare
  guest boolean := coalesce((select p.is_guest from public.profiles p where p.id = target), false);
  mine text := (select p.gender from public.profiles p where p.id = target);
  item record;
  given integer := 0;
begin
  for item in
    select i.id, i.slot, k.wear_for_gender
      from public.starting_kit k
      join public.avatar_items i on i.content_id = k.content_id
     where not i.is_removed
       and (k.who = 'everybody'
            or (k.who = 'guest' and guest)
            or (k.who = 'members' and not guest))
     /* Gendered first, so a gendered piece claims its slot before the
        one for everybody else is offered it. 0424's ordering, kept. */
     order by (k.wear_for_gender is null), k.content_id
  loop
    insert into public.avatar_owned (item_id, user_id, paid)
    values (item.id, target, 0)
    on conflict do nothing;

    /* Asks before inserting rather than relying on ON CONFLICT: the
       one-per-slot index is partial and cannot be inferred. 0424's
       fix, and its comment explains it at length. */
    if (item.wear_for_gender is null or item.wear_for_gender = mine)
       and not exists (select 1 from public.avatar_worn w
                        where w.user_id = target and w.slot = item.slot)
    then
      insert into public.avatar_worn (user_id, slot, item_id)
      values (target, item.slot, item.id)
      on conflict (user_id, item_id) do nothing;
    end if;

    given := given + 1;
  end loop;

  return given;
end;
$$;

revoke execute on function public.give_starting_kit from anon, authenticated;

/*
 * The check, run inside this migration so the file proves its own claim.
 *
 * A member and a guest, both made here and both rolled back out by the
 * savepoint. The member must now be offered the t-decal and the guest
 * must still not be, because 'members' means not a guest and a branch
 * that let everybody through would pass the first test and fail this.
 */
do $check$
declare
  member_count integer;
  guest_count integer;
begin
  insert into auth.users (id, email) values
    ('00000000-0000-0000-0000-0000000c0a01', 'kitprobe-member@invalid.test'),
    ('00000000-0000-0000-0000-0000000c0a02', 'kitprobe-guest@invalid.test');

  update public.profiles set is_guest = false
   where id = '00000000-0000-0000-0000-0000000c0a01';
  update public.profiles set is_guest = true
   where id = '00000000-0000-0000-0000-0000000c0a02';

  /*
   * Cleared first, and this is the whole reason the check is written
   * this way.
   *
   * Making the auth user fires the signup trigger, which calls this
   * very function straight away - while the new profile still has the
   * default is_guest false. So the guest probe had already been given
   * a member's kit, t-decal and all, before the line below set its
   * flag, and the check failed blaming the function for something the
   * trigger did. Emptied, both probes start from nothing and the call
   * below is the only one that counts.
   */
  delete from public.avatar_worn where user_id in (
    '00000000-0000-0000-0000-0000000c0a01', '00000000-0000-0000-0000-0000000c0a02');
  delete from public.avatar_owned where user_id in (
    '00000000-0000-0000-0000-0000000c0a01', '00000000-0000-0000-0000-0000000c0a02');

  perform public.give_starting_kit('00000000-0000-0000-0000-0000000c0a01');
  perform public.give_starting_kit('00000000-0000-0000-0000-0000000c0a02');

  select count(*) into member_count
    from public.avatar_owned o join public.avatar_items i on i.id = o.item_id
   where o.user_id = '00000000-0000-0000-0000-0000000c0a01' and i.content_id = 1196;

  select count(*) into guest_count
    from public.avatar_owned o join public.avatar_items i on i.id = o.item_id
   where o.user_id = '00000000-0000-0000-0000-0000000c0a02' and i.content_id = 1196;

  if member_count <> 1 then
    raise exception 'A new member was not given the t-decal (found %)', member_count;
  end if;
  if guest_count <> 0 then
    raise exception 'A guest was given the members t-decal (found %)', guest_count;
  end if;

  delete from auth.users where id in (
    '00000000-0000-0000-0000-0000000c0a01',
    '00000000-0000-0000-0000-0000000c0a02');

  raise notice 'give_starting_kit: member gets the t-decal, guest does not.';
end
$check$;

/*
 * Who missed it, for Staw to decide about. Not changed by this file.
 *
 * A member who owns nothing in the tdecal slot and has no t-decal is an
 * account that signed up between 0424 and today.
 */
do $gap$
declare
  missed integer;
begin
  select count(*) into missed
    from public.profiles p
   where not p.is_guest
     and not exists (
       select 1 from public.avatar_owned o
         join public.avatar_items i on i.id = o.item_id
        where o.user_id = p.id and i.content_id = 1196);
  raise notice 'Members who never got the t-decal: %. Not changed by this file.', missed;
end
$gap$;

commit;
