begin;

/*
 * The limbs themselves, and Kobella given away.
 *
 * 0423 made the six slots and the bundles possible. Nothing is in them:
 * no account owns a limb, so `body_of` falls back to Kobbert for
 * everybody, which is right by accident rather than on purpose.
 *
 * Staw, on Kobella: "since it is the successor of the girl torso, then
 * people who selected that their gender is female then make them
 * automatically wear it (they can take it off later ofc) and its also
 * free as a body bundle".
 *
 * Two different things in one sentence, and they are kept apart here:
 * **everybody is given Kobella**, because it is free, and **only an
 * account that said female is dressed in it**, because that is the bit
 * about the girl torso. A man who wants it already owns it and puts it
 * on from the avatar page.
 *
 * The whole bundle, not only the torso. Kobella is six limbs and a
 * Kobella torso on Kobbert's arms is a body nobody designed. If Staw
 * meant the torso alone, that is one row of this file.
 *
 * **Nothing here overrides a choice anybody has made.** Every wear is
 * `on conflict do nothing` against the one-per-slot rule, so a slot that
 * is already filled stays filled. Somebody who picked a torso last month
 * keeps it.
 */

-- ------------------------------------------------- the kit can be gendered

/**
 * Who this is PUT ON for, as opposed to who is given it.
 *
 * Null means everybody, which is every row that existed before this.
 * Set, and the item is still given to everybody and only worn by an
 * account whose `gender` matches - the difference between a gift and a
 * uniform.
 */
alter table public.starting_kit add column if not exists wear_for_gender text
  check (wear_for_gender is null or wear_for_gender in ('male', 'female', 'other'));

comment on column public.starting_kit.wear_for_gender is
  'Given to everybody, worn only by this gender. Null means worn by '
  'everybody, which is what every row before Kobella does.';

-- ------------------------------------------------------------- the limbs

/*
 * Twelve rows, made by Kobblon.
 *
 * `raise` rather than skip when there is no Kobblon account, following
 * 0302: a seed that quietly does nothing is a seed that looks applied
 * and is not. It does mean this file fails on a database that has no
 * Kobblon, which is every local harness, and that is the right way
 * round.
 *
 * Idempotent on (bundle, slot) rather than on a hand-written content
 * number, so there is no block of magic ids to collide with the
 * sequence later.
 */
do $$
declare
  kobblon uuid;
  made integer := 0;
  bundle record;
  limb record;
begin
  select p.id into kobblon from public.profiles p
   where lower(p.username) = 'kobblon' limit 1;
  if kobblon is null then
    raise exception 'There is no account called kobblon to make the limbs as.';
  end if;

  for bundle in
    select b.key, b.name from public.avatar_bundles b
     where b.key in ('kobbert', 'kobella')
     order by b.sort_order
  loop
    for limb in
      select * from (values
        ('head',      'head'),
        ('torso',     'torso'),
        ('left_arm',  'left arm'),
        ('right_arm', 'right arm'),
        ('left_leg',  'left leg'),
        ('right_leg', 'right leg')
      ) as t(slot, label)
    loop
      if not exists (
        select 1 from public.avatar_items i
         where i.bundle_key = bundle.key and i.slot = limb.slot
      ) then
        insert into public.avatar_items
          (creator_id, kind, slot, name, description, price,
           bundle_key, status, is_public, reviewed_at)
        values
          (kobblon, 'bodypart', limb.slot,
           bundle.name || ' ' || limb.label,
           bundle.name || '''s ' || limb.label || '. Part of the '
             || bundle.name || ' body!',
           0, bundle.key, 'approved', true, now());
        made := made + 1;
      end if;
    end loop;
  end loop;

  raise notice 'Made % limbs.', made;
end
$$;

-- -------------------------------------------------------------- the kit

/*
 * Kobbert for everybody and Kobella for anybody who said female, by
 * content number, read back from the rows above rather than written out.
 */
insert into public.starting_kit (content_id, who, locked_for_guests, wear_for_gender, note)
select i.content_id, 'everybody', false, null,
       'Part of Kobbert, the body everybody starts in.'
  from public.avatar_items i
 where i.bundle_key = 'kobbert'
on conflict (content_id) do nothing;

insert into public.starting_kit (content_id, who, locked_for_guests, wear_for_gender, note)
select i.content_id, 'everybody', false, 'female',
       'Part of Kobella. Everybody is given it; it goes on by itself for '
       'an account that said female.'
  from public.avatar_items i
 where i.bundle_key = 'kobella'
on conflict (content_id) do nothing;

-- ------------------------------------------------ giving it out, in order

/**
 * 0131's function, with the gender rule and one thing that matters more
 * than it looks.
 *
 * **The order of the loop is the whole of it.** One limb per slot, and
 * the first one in wins, because every wear below says `do nothing` on a
 * slot that is taken. Kobbert and Kobella both want the torso. If the
 * rows come out in any order the database likes, a woman gets Kobella's
 * torso or Kobbert's depending on which row the planner reached first,
 * and it would be right most of the time, which is the worst kind of
 * wrong to find later.
 *
 * So the gendered rows go first, explicitly. The general ones fill
 * whatever is still empty, which is exactly the fallback they are meant
 * to be.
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
       and (k.who = 'everybody' or (k.who = 'guest' and guest))
     /* Gendered first. See above: this is not tidiness. */
     order by (k.wear_for_gender is null), k.content_id
  loop
    insert into public.avatar_owned (item_id, user_id, paid)
    values (item.id, target, 0)
    on conflict do nothing;

    /*
     * Given to everybody, worn only by whoever it is for. A slot
     * somebody has already filled is left alone, so this stays safe to
     * run on an account that has been dressing itself.
     *
     * **This asks before inserting, and that is a bug fix, not a
     * style.** It said `on conflict (user_id, slot) do nothing`, and it
     * has since 0131. Then 0150 made `avatar_worn_one_per_slot` a
     * PARTIAL index and moved the primary key to (user_id, item_id),
     * and a partial index cannot be inferred by an ON CONFLICT that
     * does not repeat its WHERE clause. So that line has not been
     * doing nothing on a conflict: it has been raising "there is no
     * unique or exclusion constraint matching the ON CONFLICT
     * specification" every time the loop body ran, for fourteen years
     * of migrations, and the only reason it is not obvious is that the
     * loop is empty unless the kit's items exist.
     *
     * Asking first needs no copy of the index's slot list, which the
     * alternative would have made a third copy of, and it says the
     * intent in the words the comment above already uses: fill a slot
     * that is empty.
     */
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

-- ------------------------------------------------------------ the backfill

/*
 * Everybody who already has an account, once.
 *
 * `give_starting_kit` is what a new account gets; nobody who signed up
 * before today has a body, so `body_of` would hand them Kobbert and the
 * avatar page would show six slots they own nothing for.
 *
 * Running the same function rather than a second copy of its rules is
 * the point. It is idempotent, it leaves filled slots alone, and it
 * already knows about the ordering above. Guests included: a guest has a
 * body like anybody else.
 *
 * On a database with a lot of accounts this is the slow statement in the
 * file. It is one pass and it is the only time it runs.
 */
do $$
declare
  who record;
  touched integer := 0;
begin
  for who in select p.id from public.profiles p loop
    perform public.give_starting_kit(who.id);
    touched := touched + 1;
  end loop;
  raise notice 'Dressed % accounts.', touched;
end
$$;

commit;
