/*
 * Put six people back how they were before 0435 dressed them.
 *
 * Staw: "revert the avatar change of these people(username):
 * Plunk, okayCooki3, JohnDoe, Foolish, kai, hii".
 *
 * This is only possible because of how the two halves of 0435
 * differ, so it is worth saying plainly:
 *
 *   The member pass ADDED ONLY. It called give_starting_kit and
 *   nothing else, and it only fired on somebody whose shirt,
 *   trousers and hair were ALL empty. So their old look is not
 *   lost and does not need a snapshot. It was those three slots
 *   empty, by construction. Emptying them again is an exact
 *   revert.
 *
 *   The guest pass DELETED FIRST, with no snapshot, so a guest's
 *   old look is genuinely gone. This file refuses to pretend
 *   otherwise: if one of the six is a guest it says so by name
 *   and leaves them alone rather than inventing a look for them.
 *
 * Ownership is kept. give_starting_kit granted the pieces free,
 * and Staw wants everybody owning the newbie stuff anyway
 * ("everybody already owns the newbie stuff"). Taking a grant
 * back would be a second change, not a revert. They simply stop
 * wearing them.
 *
 * The t-decal goes back on, if they own one and 0436 took it
 * off. It was part of the look they had.
 *
 * Nobody is matched who was not actually changed: a person
 * already wearing something they chose is left exactly alone and
 * reported as untouched.
 */
begin;

do $$
declare
  wanted   text[] := array['Plunk', 'okayCooki3', 'JohnDoe', 'Foolish', 'kai', 'hii'];
  who      text;
  one      record;
  decal    uuid;
  put_back integer;
  taken    integer;
begin
  select id into decal from public.avatar_items where content_id = 1196;

  perform set_config('kobbleston.dressing', 'on', true);

  foreach who in array wanted loop
    select p.id, p.username, p.is_guest into one
      from public.profiles p
     where lower(p.username) = lower(who);

    if one.id is null then
      raise notice '% : no such username, skipped.', who;
      continue;
    end if;

    if one.is_guest then
      /*
       * 0435 deleted a guest's worn rows before dressing them and
       * kept no copy. Guessing would be worse than stopping.
       */
      raise notice '% : is a guest, and 0435 deleted the old look without keeping it. NOT reverted.', one.username;
      continue;
    end if;

    /*
     * Only the pieces the kit puts on, and only ones they were
     * given rather than bought. Anything they paid for stays.
     */
    delete from public.avatar_worn w
     using public.avatar_owned o
     where w.user_id = one.id
       and o.item_id = w.item_id
       and o.user_id = one.id
       and coalesce(o.paid, 0) = 0
       and w.slot in ('shirt', 'trousers', 'hair');

    /*
     * The real number, not the word "cleared".
     *
     * The first version announced "shirt, trousers and hair
     * cleared" for everybody it looked at, including somebody
     * who had bought their shirt and correctly kept it. The
     * delete was right and the sentence was wrong, which is the
     * worse way round: this notice is all Staw sees when it runs
     * on live, and it would have reported a change that did not
     * happen.
     */
    get diagnostics taken = row_count;

    /*
     * The slot has to be free, not just this item unworn.
     *
     * avatar_worn has a unique index on (user_id, slot), so one
     * t-decal at a time. The first version asked whether THIS
     * decal was worn and guarded the insert with
     * "on conflict (user_id, item_id)", which is the wrong key:
     * somebody wearing a DIFFERENT decal passes both tests and
     * then collides on the slot. That is what failed on live.
     *
     * It passed here because the fixture had an empty tdecal
     * slot, so the case could not arise. Same hole as 0435's
     * single guest.
     *
     * And if they are already wearing another decal, that is
     * something they chose. Leave it.
     */
    put_back := 0;
    if decal is not null
       and exists (select 1 from public.avatar_owned o
                    where o.user_id = one.id and o.item_id = decal)
       and not exists (select 1 from public.avatar_worn w
                        where w.user_id = one.id and w.slot = 'tdecal')
    then
      insert into public.avatar_worn (user_id, slot, item_id)
      values (one.id, 'tdecal', decal);
      put_back := 1;
    end if;

    if taken = 0 and put_back = 0 then
      raise notice '% : nothing to revert, left exactly as they were.', one.username;
    else
      raise notice '% : % free starter piece(s) taken off. T-decal put back: %.',
        one.username, taken, case when put_back = 1 then 'yes' else 'no' end;
    end if;
  end loop;

  perform set_config('kobbleston.dressing', 'off', true);
end
$$;

/*
 * Nobody named is left wearing a free starter piece.
 */
do $check$
declare
  wanted text[] := array['Plunk', 'okayCooki3', 'JohnDoe', 'Foolish', 'kai', 'hii'];
  bad    integer;
begin
  select count(*) into bad
    from public.avatar_worn w
    join public.profiles p on p.id = w.user_id
    join public.avatar_owned o on o.item_id = w.item_id and o.user_id = w.user_id
   where lower(p.username) = any (select lower(unnest(wanted)))
     and not p.is_guest
     and coalesce(o.paid, 0) = 0
     and w.slot in ('shirt', 'trousers', 'hair');

  if bad > 0 then
    raise exception 'Still % free starter pieces worn by the named members.', bad;
  end if;

  raise notice 'None of the named members is wearing a free starter piece.';
end
$check$;

commit;
