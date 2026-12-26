/*
 * Take the Kobblon t-decal off anybody who never chose it.
 *
 * Staw: "make sure that the newbie avatars dont use the Tdecal of
 * kobblon anymore bc its already on their outfit".
 *
 * 0435 stopped handing the decal out, which covers every new
 * account. It did nothing about the people already wearing one,
 * and that is the half that shows: a member who had never opened
 * the avatar page wore the old kit, which was a face, a decal and
 * a body with no clothes at all. 0435 saw three empty slots, read
 * that as nobody's choice, and dressed them in a Newbie tee. The
 * decal stayed where it was. So they now wear the logo twice:
 * once printed on the tee, and once as a decal on top of it.
 *
 * Reproduced before writing this, with a member in exactly that
 * state. They came out of 0435 wearing Newbie Pocket Tee and
 * Kobblon Tdecal together.
 *
 * Only the ones who never chose it. paid > 0 means somebody went
 * to the Catalog and bought it, and that is their business.
 *
 * Nobody loses the item. This clears the worn slot and never
 * touches avatar_owned, so it is still theirs to put back on.
 *
 * The dressing flag: avatar_worn is behind guest_keeps_their_look
 * from 0433, and guests are included here, so the flag goes up
 * for this statement. It is one statement, not a loop, so unlike
 * 0435 there is no give_starting_kit in the middle to lower it.
 */
begin;

do $$
declare
  undressed integer := 0;
  still_on  integer := 0;
begin
  perform set_config('kobbleston.dressing', 'on', true);

  with gone as (
    delete from public.avatar_worn w
     using public.avatar_items i, public.avatar_owned o
     where i.id = w.item_id
       and i.content_id = 1196
       and o.item_id = w.item_id
       and o.user_id = w.user_id
       and coalesce(o.paid, 0) = 0
    returning 1)
  select count(*) into undressed from gone;

  perform set_config('kobbleston.dressing', 'off', true);

  raise notice 'Took the t-decal off % people.', undressed;

  /*
   * What is left has to be somebody who bought one.
   */
  select count(*) into still_on
    from public.avatar_worn w
    join public.avatar_items i on i.id = w.item_id
   where i.content_id = 1196;

  if exists (
    select 1 from public.avatar_worn w
    join public.avatar_items i on i.id = w.item_id
    left join public.avatar_owned o
      on o.item_id = w.item_id and o.user_id = w.user_id
   where i.content_id = 1196 and coalesce(o.paid, 0) = 0)
  then
    raise exception 'Somebody is still wearing a t-decal they did not buy.';
  end if;

  raise notice '% left wearing one, and every one of them bought it.', still_on;
end
$$;

commit;
