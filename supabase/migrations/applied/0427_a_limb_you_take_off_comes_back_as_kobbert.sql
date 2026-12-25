begin;

/*
 * Limbs: a preview for each, and you cannot end up without one.
 *
 * Staw: "give previews to the limbs", and "i want that you cant take
 * off your limbs (except that it puts back the limbs that u take off as
 * the kobbert ones)".
 *
 * Both are small and both were missed for the same reason: the shelf
 * learned about bundles in 0426 and the wardrobe did not.
 */

-- ----------------------------------------------- a limb can be drawn now

/*
 * `my_avatar_items` gains `bundle_key`.
 *
 * Without it the avatar page cannot draw a limb at all. A limb from a
 * bundle has no picture, no model and no shape: the bundle is the only
 * thing that says what it looks like, which is why Staw's inventory is
 * twelve identical torn-paper marks. `avatar_shelf` got this in 0426
 * and this is the same column for the other door.
 */
drop function if exists public.my_avatar_items();

create function public.my_avatar_items()
returns table (
  id uuid, content_id bigint, kind text, slot text, name text, price integer,
  image_path text, image_bucket text, preview_path text, mesh_preview_path text,
  fit jsonb, sells_until timestamptz, mesh_path text, texture_path text,
  creator_username text, worn boolean, status public.moderation_status,
  is_public boolean, mine boolean, shape text, bundle_key text
)
language sql stable security definer
set search_path = public, extensions as $$
  select i.id, i.content_id, i.kind, i.slot, i.name, i.price,
         i.image_path, i.image_bucket, i.preview_path, m.preview_path,
         i.fit, i.sells_until,
         m.file_path, t.file_path, c.username,
         exists (select 1 from public.avatar_worn w
                  where w.user_id = auth.uid() and w.item_id = i.id),
         i.status, i.is_public, i.creator_id = auth.uid(),
         i.shape, i.bundle_key
    from public.avatar_owned o
    join public.avatar_items i on i.id = o.item_id and not i.is_removed
    join public.profiles c on c.id = i.creator_id
    left join public.assets m on m.id = i.mesh_id
    left join public.assets t on t.id = i.texture_id
   where o.user_id = auth.uid()
   order by o.got_at desc;
$$;
grant execute on function public.my_avatar_items() to authenticated;

-- ------------------------------------------- nobody walks about limbless

/*
 * Which Kobbert limb belongs in a slot.
 *
 * `kobbert` is the floor of every body slot the way the free face is the
 * floor of the face slot, and `take_off_item` has handled that case
 * since 0150. This is the same idea with the same shape, which is the
 * point: a second way of saying "there is something underneath this" is
 * a second thing to keep in step.
 */
create or replace function public.floor_limb(which text)
returns uuid
language sql stable security definer
set search_path = public, extensions as $$
  select i.id from public.avatar_items i
   where i.bundle_key = 'kobbert' and i.slot = which
     and i.status = 'approved' and not i.is_removed
   order by i.created_at
   limit 1;
$$;
revoke all on function public.floor_limb(text) from public;
grant execute on function public.floor_limb(text) to authenticated;

/*
 * Taking a limb off puts Kobbert's back, exactly as taking a face off
 * puts the free one back.
 *
 * The rest of this function is 0150's, unchanged. It is repeated whole
 * rather than patched because a `create or replace` cannot do less, and
 * because the face branch right above the new one is the thing the new
 * one is copying: the two want to be read together.
 */
create or replace function public.take_off_item(target uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  guest boolean;
  which text;
  floor_one uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  select w.slot into which
    from public.avatar_worn w where w.user_id = me and w.item_id = target;
  -- Not wearing it: nothing to do. Not an error, because two clicks on the
  -- same cross is not somebody doing something wrong.
  if which is null then return; end if;

  select is_guest into guest from public.profiles where id = me;

  if coalesce(guest, false) and exists (
    select 1 from public.starting_kit k
      join public.avatar_items i on i.content_id = k.content_id
     where i.id = target and k.locked_for_guests
  ) then
    raise exception 'Guests keep what they start with. Make an account and you can change it.';
  end if;

  if which = 'trousers'
     and public.one_colour_all_over((select body from public.profiles where id = me))
  then
    raise exception 'Your body is one colour all over, so the trousers stay on. Change a colour first.';
  end if;

  if which = 'face' then
    floor_one := public.floor_face();
    -- Already the free one: nothing underneath to go back to.
    if floor_one is not null and target = floor_one then return; end if;
    if floor_one is not null then
      insert into public.avatar_owned (item_id, user_id, paid)
      values (floor_one, me, 0) on conflict do nothing;

      delete from public.avatar_worn w where w.user_id = me and w.item_id = target;
      insert into public.avatar_worn (user_id, slot, item_id)
      values (me, 'face', floor_one)
      on conflict (user_id, item_id) do nothing;
      return;
    end if;
  end if;

  /*
   * A body slot never empties. There is no such thing as an avatar with
   * no left arm, so the cross on a limb means "back to Kobbert's" and
   * not "remove". Already wearing Kobbert's: nothing underneath, so the
   * cross does nothing rather than leaving a gap.
   */
  if which in ('head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg')
  then
    floor_one := public.floor_limb(which);
    if floor_one is not null and target = floor_one then return; end if;
    if floor_one is not null then
      insert into public.avatar_owned (item_id, user_id, paid)
      values (floor_one, me, 0) on conflict do nothing;

      delete from public.avatar_worn w where w.user_id = me and w.item_id = target;
      insert into public.avatar_worn (user_id, slot, item_id)
      values (me, which, floor_one)
      on conflict (user_id, item_id) do nothing;
      return;
    end if;
  end if;

  delete from public.avatar_worn w where w.user_id = me and w.item_id = target;
end;
$$;
grant execute on function public.take_off_item to authenticated;

commit;
