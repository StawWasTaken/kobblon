\set ON_ERROR_STOP on

-- A stranger with money.
insert into auth.users (id, email, is_anonymous)
values ('00000000-0000-0000-0000-0000000000aa', 'bloke@kobblon.test', false)
on conflict do nothing;
insert into public.profiles (id, username, display_name, pixels)
values ('00000000-0000-0000-0000-0000000000aa', 'bloke', 'Bloke', 500)
on conflict (id) do update set pixels = 500;

-- Kobbert's torso costs something, so "charged once" can be seen at all.
update public.avatar_items set price = 50
 where bundle_key = 'kobbert' and slot = 'torso';

/* A new profile is given the starting kit by a trigger, so this one
   already owns Kobbert. Take it back, or the check proves nothing. */
delete from public.avatar_worn w
 using public.avatar_items i
 where w.item_id = i.id and i.bundle_key = 'kobbert'
   and w.user_id = '00000000-0000-0000-0000-0000000000aa';
delete from public.avatar_owned o
 using public.avatar_items i
 where o.item_id = i.id and i.bundle_key = 'kobbert'
   and o.user_id = '00000000-0000-0000-0000-0000000000aa';

begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
select auth.uid() as who_am_i_really;

select name, price, owned from public.avatar_shelf('bodypart')
 where bundle_key = 'kobbert';

select count(*) as limbs_of_kobbert_i_own
  from public.avatar_owned o
  join public.avatar_items i on i.id = o.item_id
 where o.user_id = auth.uid() and i.bundle_key = 'kobbert';

reset role;
select pixels as brix_before from public.profiles
 where id = '00000000-0000-0000-0000-0000000000aa';
set local role authenticated;

select public.buy_avatar_items(array(
  select id from public.avatar_shelf('bodypart') where bundle_key = 'kobbert'
)) as rows_bought;

select count(*) as limbs_of_kobbert_i_own_now
  from public.avatar_owned o
  join public.avatar_items i on i.id = o.item_id
 where o.user_id = auth.uid() and i.bundle_key = 'kobbert';

reset role;
select pixels as brix_after from public.profiles
 where id = '00000000-0000-0000-0000-0000000000aa';
set local role authenticated;

select name, owned as owned_now from public.avatar_shelf('bodypart')
 where bundle_key = 'kobbert';

select count(*) as limbs_on_my_avatar_page
  from public.my_avatar_items() m
 where m.slot in ('torso','head','left_arm','right_arm','left_leg','right_leg');

rollback;

-- An unreleased bundle stays off the shelf for a stranger.
insert into public.avatar_bundles (key, name, is_released)
values ('athlete', 'Athlete', false) on conflict (key) do nothing;
insert into public.avatar_items
  (creator_id, kind, slot, name, bundle_key, is_public, status)
values ('00000000-0000-0000-0000-00000000b055', 'bodypart', 'torso',
        'Athlete torso', 'athlete', true, 'approved')
on conflict do nothing;

begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000aa';
select auth.uid() as who_am_i_really;
select count(*) as unreleased_bundles_on_the_shelf
  from public.avatar_shelf('bodypart') where bundle_key = 'athlete';
rollback;
