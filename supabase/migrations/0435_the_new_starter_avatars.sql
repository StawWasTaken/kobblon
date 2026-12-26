begin;

/*
 * The Guest and Newbie starter avatars.
 *
 * Staw: "everybody already owns the newbie stuff (except guests) and
 * theyre free, and for guests its the same thing all guests own the
 * guest avatar stuff for free and wearing it but cant edit their
 * avatar." The not-editing half is 0433; this is the clothes.
 *
 * What each gets. The torso is already decided by gender and is left
 * exactly as it is.
 *
 *   Guest, any gender   Kob' Cap 1212, Guest Hoodie 1663,
 *                       Guest Joggers 1664. No hair.
 *   Newbie, male        Pocket Tee 1660, Classic Sweep 1638, Jeans 1665
 *   Newbie, female      Raglan Tee 1661, High-Score Ponytail 1635, Jeans
 *   Newbie, otherwise   Stripe Tee 1662, Broccoli-Top Cut 1632, Jeans
 *
 * No hair for guests at all. The spec had an Under-Cap Cut and an
 * Under-Cap Ponytail; Staw did not keep them, so all three guest
 * versions are bare-headed under the cap rather than two of them
 * pointing at items that do not exist.
 *
 * Broccoli-Top Cut stands in for Cobble Curls, which was never
 * uploaded either. Without it "other, or did not say" would have been
 * the only version with no hair.
 *
 * A member owns all seven newbie pieces, not just their own version,
 * which is what Staw asked for. They are all handed over with paid 0.
 * Three of them are priced 30 in the Catalog and that is left alone:
 * price is what a stranger pays, and a grant is free whatever the
 * label says.
 *
 * This file depends on 0431. `who = 'members'` was dead between 0424
 * and 0431 - the branch reading it had been dropped - so every newbie
 * row below would have been silently skipped. Nothing would have
 * thrown; new accounts would simply have arrived naked.
 */

-- --------------------------------------------------------- out of the kit

/*
 * The old guest clothes and the default t-decal leave the kit. Nobody
 * loses one: this deletes the instruction to hand them out, never a
 * row in avatar_owned. Whoever has the old guest shirt keeps it.
 *
 * The t-decal goes because every new shirt has the logo on it already
 * and the decal would sit on top of its own print.
 */
delete from public.starting_kit where content_id in (1220, 1221, 1196);

-- ----------------------------------------------------------- into the kit

insert into public.starting_kit (content_id, who, locked_for_guests, wear_for_gender, note) values
  -- A guest: worn, and not removable by them.
  (1212, 'guest',   true,  null,     'Guest: the cap.'),
  (1663, 'guest',   true,  null,     'Guest: the hoodie.'),
  (1664, 'guest',   true,  null,     'Guest: the joggers.'),

  -- A member: owns all seven, wears the three for their answer.
  (1638, 'members', false, 'male',   'Newbie hair, male.'),
  (1635, 'members', false, 'female', 'Newbie hair, female.'),
  (1632, 'members', false, null,     'Newbie hair, anybody else. Also owned by everybody.'),
  (1660, 'members', false, 'male',   'Newbie shirt, male.'),
  (1661, 'members', false, 'female', 'Newbie shirt, female.'),
  (1662, 'members', false, null,     'Newbie shirt, anybody else. Also owned by everybody.'),
  (1665, 'members', false, null,     'Newbie jeans. Everybody.')
on conflict (content_id) do update
   set who = excluded.who,
       locked_for_guests = excluded.locked_for_guests,
       wear_for_gender = excluded.wear_for_gender,
       note = excluded.note;

-- ------------------------------------------------- the guests already here

/*
 * Staw asked for this one by name: "what about the accounts that are
 * actual guests & still with a starter avatar from before".
 *
 * It is a deliberate exception to his own rule that nobody who already
 * has an account changes. That rule protects somebody who dressed
 * themself. After 0433 a guest cannot have dressed themself, so there
 * is nothing of theirs to protect, and a guest left in the old shirt
 * is wearing clothes the kit no longer hands out.
 *
 * Only what was granted comes off. `paid > 0` is a purchase and is
 * left alone, the same test dress_for_gender uses for the torso.
 *
 * The flag is 0433's: without it this file's own writes would be
 * refused by the lock it just installed.
 */
do $guests$
declare
  moved integer := 0;
  one record;
begin
  for one in select p.id from public.profiles p where p.is_guest loop
    /*
     * Raised every time round, not once before the loop.
     *
     * give_starting_kit lowers the flag when it finishes, which is
     * right - it should not leave the door open for the rest of the
     * transaction - but it means the next guest's delete runs
     * unguarded and 0433 refuses it.
     *
     * The first version set it once above the loop and was tested
     * against a database with one guest in it, so the loop never went
     * round twice and the bug could not show. Live had more than one
     * and it failed on the second.
     */
    perform set_config('kobbleston.dressing', 'on', true);

    delete from public.avatar_worn w
     where w.user_id = one.id
       and exists (
         select 1 from public.avatar_owned o
          where o.user_id = one.id and o.item_id = w.item_id
            and coalesce(o.paid, 0) = 0)
       /* Hair too, though the old guest kit had none and no guest
          should have any. A guest the new kit cannot give hair to is
          a guest who must not keep any, whatever put it there. */
       and w.slot in ('shirt', 'trousers', 'hat', 'hair');

    perform public.give_starting_kit(one.id);
    moved := moved + 1;
  end loop;

  perform set_config('kobbleston.dressing', 'off', true);
  raise notice 'Re-dressed % guests.', moved;
end
$guests$;

-- ------------------------------- the members who never dressed themselves

/*
 * Staw: "i really want to replace every actual guests and people who
 * still have a default avatar (like they didnt touch the avatar page)
 * avatars by the new ones".
 *
 * How "did not touch it" is decided, and why not by `paid = 0`.
 *
 * paid = 0 looks like the test for "we gave this", and it is the one
 * dress_for_gender uses for the torso. It does not work here: a free
 * item somebody chose and took is also written paid = 0, so it cannot
 * tell a kit grant from a thing a person picked for nothing.
 *
 * The old member kit had no clothes in it at all - a face, the
 * t-decal and a body, and nothing else - so somebody who never opened
 * the avatar page has an empty shirt, an empty trousers and an empty
 * hair. All three empty is a look nobody has ever chosen.
 *
 * All three, and not any one of them. Somebody who took their shirt
 * off and left it off chose that, and this leaves them alone.
 *
 * give_starting_kit only ever fills an empty slot, so it cannot
 * overwrite anything even if the test above lets somebody through.
 */
do $members$
declare
  dressed integer := 0;
  one record;
begin
  for one in
    select p.id from public.profiles p
     where not p.is_guest
       and not exists (select 1 from public.avatar_worn w
                        where w.user_id = p.id
                          and w.slot in ('shirt', 'trousers', 'hair'))
  loop
    perform public.give_starting_kit(one.id);
    dressed := dressed + 1;
  end loop;

  raise notice 'Dressed % members who had never dressed themselves.', dressed;
end
$members$;

-- ------------------------------------------------- the members already here

/*
 * Ownership only, and nothing worn.
 *
 * "Everybody owns the newbie stuff" should be true of the people who
 * are already here, not only of whoever signs up next. Handing over an
 * item nobody is wearing changes no avatar, so Staw's rule that
 * existing accounts do not change still holds: their look is untouched
 * and seven things appear in their inventory.
 *
 * Not give_starting_kit, because that fills empty slots, and somebody
 * who took their shirt off on purpose would be dressed again by it.
 */
insert into public.avatar_owned (item_id, user_id, paid)
select i.id, p.id, 0
  from public.profiles p
  cross join public.avatar_items i
 where not p.is_guest
   and i.content_id in (1632, 1635, 1638, 1660, 1661, 1662, 1665)
   and not i.is_removed
on conflict do nothing;

-- ------------------------------------------------------------ the checks

do $check$
declare
  kit_guest integer;
  kit_member integer;
  undressed integer;
  short_members integer;
  haired integer;
begin
  select count(*) into kit_guest  from public.starting_kit where who = 'guest';
  select count(*) into kit_member from public.starting_kit where who = 'members';

  if kit_guest <> 3 then
    raise exception 'The guest kit should name three things, it names %', kit_guest;
  end if;
  if kit_member <> 7 then
    raise exception 'The newbie kit should name seven things, it names %', kit_member;
  end if;

  /* Every guest in a hoodie, joggers and cap. A guest with an empty
     slot is one the re-dressing missed. */
  select count(*) into undressed
    from public.profiles p
   where p.is_guest
     and (select count(distinct w.slot) from public.avatar_worn w
           where w.user_id = p.id and w.slot in ('shirt','trousers','hat')) < 3;

  if undressed > 0 then
    raise exception '% guests are not fully dressed', undressed;
  end if;

  /* Every member owning all seven. */
  select count(*) into short_members
    from public.profiles p
   where not p.is_guest
     and (select count(*) from public.avatar_owned o
            join public.avatar_items i on i.id = o.item_id
           where o.user_id = p.id
             and i.content_id in (1632,1635,1638,1660,1661,1662,1665)) < 7;

  if short_members > 0 then
    raise exception '% members do not own all seven newbie pieces', short_members;
  end if;

  /* No guest in hair. The guest kit names none, so any is left over
     from something else and does not belong on the look. */
  select count(*) into haired
    from public.profiles p
   where p.is_guest
     and exists (select 1 from public.avatar_worn w
                  where w.user_id = p.id and w.slot = 'hair');

  if haired > 0 then
    raise exception '% guests still have hair', haired;
  end if;

  raise notice 'Kit: 3 guest, 7 newbie. Every guest dressed and bare-headed, every member owns all seven.';
end
$check$;

commit;
