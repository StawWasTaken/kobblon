begin;

/*
 * Throwing something you own away.
 *
 * Staw: "remove from my inventory if you have it (should work for creator
 * items, catalog items, badges, gamepasses, any item you can buy or get)".
 * Badges and gamepasses got theirs in 0383, as a `shown` flag, because
 * those are worn on a profile and still do their job while hidden.
 *
 * A Catalog item is different, and the difference matters: it is a thing
 * you *have*, so taking it out of your inventory is a real delete. It is
 * not a refund and it is not a return - the Brix are gone and the row goes
 * with it. The card says so before it asks.
 *
 * A marketplace asset already had this since 0030, as
 * `drop_from_inventory`, and keeps it. One function per job: a second one
 * doing the same thing is how this project ends up with "Model" here and
 * "Mesh" there.
 *
 * What this refuses:
 *
 *   * something you do not have, which is somebody poking at the RPC;
 *   * your own creation, because deleting your own row would be a
 *     confusing way to say "take it down", which has its own function and
 *     its own consequences for whoever bought it.
 */

create or replace function public.drop_owned_item(item uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  maker uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if not exists (select 1 from public.avatar_owned where item_id = item and user_id = me) then
    raise exception 'That is not in your inventory.';
  end if;

  select creator_id into maker from public.avatar_items where id = item;
  if maker = me then
    raise exception 'You made that one. Take it down from Create instead.';
  end if;

  /* Off the body first. A worn row pointing at something nobody owns any
     more is an avatar that draws a thing its owner cannot see in their
     inventory, which is the kind of disagreement this platform has had
     before and does not want again. */
  delete from public.avatar_worn where user_id = me and item_id = item;
  delete from public.avatar_favourites where user_id = me and item_id = item;
  delete from public.avatar_owned where user_id = me and item_id = item;
end;
$$;

grant execute on function public.drop_owned_item(uuid) to authenticated;

commit;
