begin;

/*
 * A guest cannot change their avatar.
 *
 * Staw: "all guests own the guest avatar stuff for free and wearing it
 * but cant edit their avatar."
 *
 * What was already there: taking off a `locked_for_guests` item raises,
 * and has since 0150. That is one path of several.
 *
 * What was not, and was checked rather than read. Under a real signed-in
 * guest - `auth.uid()` read back as the guest first, because a check run
 * anonymously proves nothing about a guard whose subject is identity -
 * `set_body_colours('{"Head":"#ff00ff"}')` returned successfully. A guest
 * could not take the hoodie off and could paint themselves purple.
 *
 * wear_avatar_item, wear_face, wear_outfit and set_body_colours are all
 * `security definer` and none of them mentions is_guest.
 *
 * Why this is a trigger and not a guard added to those four.
 *
 * Adding it to each means re-creating each, and re-creating a function
 * from a copy is how `give_starting_kit` lost its members branch: 0424
 * rewrote it and a line went missing, silently, for every account since.
 * Four functions is four chances at that, and it only guards the four
 * paths known today.
 *
 * A trigger on the table guards every path, including the ones not found
 * here, and copies no function body.
 *
 * The flag is the pattern this schema already uses for exactly this - a
 * privileged function and a row guard over one table, where the guard's
 * subject is identity. `kobbleston.appearance` does it for profiles. The
 * function raises it, writes, lowers it; the guard honours that and
 * nothing else.
 */

-- ------------------------------------------------- the dressing flag

create or replace function public.guest_keeps_their_look()
returns trigger
language plpgsql security definer
set search_path = public, extensions as $$
declare
  whose uuid := coalesce(new.user_id, old.user_id);
begin
  /* Kobblon dressing somebody, not somebody dressing themself. Set only
     inside the functions that hand out a kit, and transaction-local, so
     it cannot be left on. */
  if current_setting('kobbleston.dressing', true) = 'on' then
    return coalesce(new, old);
  end if;

  if coalesce((select p.is_guest from public.profiles p where p.id = whose), false) then
    raise exception 'Guests wear what they are given. Make an account and you can change it!';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists avatar_worn_guest_lock on public.avatar_worn;
create trigger avatar_worn_guest_lock
  before insert or update or delete on public.avatar_worn
  for each row execute function public.guest_keeps_their_look();

/*
 * Body colours live on the profile, not in avatar_worn, so they need
 * their own. Only a change to `body` is refused: a guest's profile is
 * written for plenty of other reasons (last seen, their name) and this
 * must not stop those.
 */
create or replace function public.guest_keeps_their_colours()
returns trigger
language plpgsql security definer
set search_path = public, extensions as $$
begin
  if new.body is not distinct from old.body then
    return new;
  end if;

  if current_setting('kobbleston.dressing', true) = 'on' then
    return new;
  end if;

  if coalesce(old.is_guest, false) then
    raise exception 'Guests wear what they are given. Make an account and you can change it!';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guest_colour_lock on public.profiles;
create trigger profiles_guest_colour_lock
  before update of body on public.profiles
  for each row execute function public.guest_keeps_their_colours();

-- -------------------------------- the two that dress somebody legitimately

/*
 * give_starting_kit, 0431's text with the flag around its writes and
 * nothing else changed. The members branch 0431 restored is still here;
 * read the WHERE clause before trusting this file.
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
  perform set_config('kobbleston.dressing', 'on', true);

  for item in
    select i.id, i.slot, k.wear_for_gender
      from public.starting_kit k
      join public.avatar_items i on i.content_id = k.content_id
     where not i.is_removed
       and (k.who = 'everybody'
            or (k.who = 'guest' and guest)
            or (k.who = 'members' and not guest))
     order by (k.wear_for_gender is null), k.content_id
  loop
    insert into public.avatar_owned (item_id, user_id, paid)
    values (item.id, target, 0)
    on conflict do nothing;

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

  perform set_config('kobbleston.dressing', 'off', true);
  return given;
end;
$$;

revoke execute on function public.give_starting_kit from anon, authenticated;

commit;
