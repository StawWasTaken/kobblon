\set ON_ERROR_STOP on
begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
select auth.uid() as who_am_i_really;

select count(*) as my_limbs_with_a_bundle_key
  from public.my_avatar_items() m where m.bundle_key is not null;

-- Wear Kobella's left arm, then take it off and see what is there.
select public.wear_avatar_item(i.id) is null as wore_kobella_left_arm
  from public.avatar_items i
 where i.bundle_key = 'kobella' and i.slot = 'left_arm';

select i.bundle_key as left_arm_now
  from public.avatar_worn w join public.avatar_items i on i.id = w.item_id
 where w.user_id = auth.uid() and w.slot = 'left_arm';

select public.take_off_item(i.id) is null as took_it_off
  from public.avatar_items i
 where i.bundle_key = 'kobella' and i.slot = 'left_arm';

select coalesce(
  (select i.bundle_key from public.avatar_worn w
     join public.avatar_items i on i.id = w.item_id
    where w.user_id = auth.uid() and w.slot = 'left_arm'),
  'NOTHING, which would be a limbless avatar') as left_arm_after_taking_it_off;

-- And taking Kobbert's own off leaves it alone rather than emptying it.
select public.take_off_item(i.id) is null as took_kobbert_off_too
  from public.avatar_items i
 where i.bundle_key = 'kobbert' and i.slot = 'left_arm';

select coalesce(
  (select i.bundle_key from public.avatar_worn w
     join public.avatar_items i on i.id = w.item_id
    where w.user_id = auth.uid() and w.slot = 'left_arm'),
  'NOTHING') as left_arm_after_taking_kobbert_off;

select slot, bundle_key from public.body_of(auth.uid()) order by slot;
rollback;
