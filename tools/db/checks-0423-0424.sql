\set QUIET on
\pset pager off
\echo '=== who got what'
select p.username, p.gender,
       (select count(*) from public.avatar_owned o
         join public.avatar_items i on i.id = o.item_id
        where o.user_id = p.id and i.bundle_key = 'kobbert') as owns_kobbert,
       (select count(*) from public.avatar_owned o
         join public.avatar_items i on i.id = o.item_id
        where o.user_id = p.id and i.bundle_key = 'kobella') as owns_kobella
  from public.profiles p order by p.username;

\echo ''
\echo '=== the body each one draws as (expect lass in kobella, rest kobbert)'
select p.username, b.slot, b.bundle_key
  from public.profiles p, lateral public.body_of(p.id) b
 where p.username in ('bloke', 'lass')
 order by p.username, b.slot;

\echo ''
\echo '=== a bundle that is not out: fixture'
-- Owner-level, as a fixture only. The grants deliberately refuse this to
-- anon and authenticated, which the identity checks below prove.
insert into public.avatar_bundles (key, name, is_released, is_free, sort_order)
values ('athlete', 'Athlete', false, false, 30)
on conflict (key) do nothing;
insert into public.avatar_items
  (creator_id, kind, slot, name, price, bundle_key, status, is_public, reviewed_at)
select p.id, 'bodypart', 'torso', 'Athlete torso', 0, 'athlete', 'approved', true, now()
  from public.profiles p where p.username = 'kobblon'
  and not exists (select 1 from public.avatar_items i where i.bundle_key = 'athlete');

\echo 'is_public after insert (the trigger should have forced it false):'
select i.name, i.is_public, i.status from public.avatar_items i where i.bundle_key = 'athlete';

\echo ''
\echo '=== as a signed-in stranger'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  -- CLAUDE.md: print it before trusting a single refusal below. A check
  -- that runs anonymously proves nothing about a guard whose subject is
  -- identity, and SET LOCAL outside a transaction is silently ignored.
  select auth.uid() as i_am_really_signed_in_as;
  select count(*) as athlete_bundles_i_can_see from public.avatar_bundles b
   where b.key = 'athlete';
  select count(*) as athlete_limbs_i_can_see from public.avatar_items i
   where i.bundle_key = 'athlete';
  select count(*) as kobella_limbs_i_can_see from public.avatar_items i
   where i.bundle_key = 'kobella';
rollback;

\echo ''
\echo '=== as a moderator'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '44444444-4444-4444-4444-444444444444';
  select auth.uid() as i_am_really_signed_in_as, public.is_moderator() as moderator;
  select count(*) as athlete_bundles_i_can_see from public.avatar_bundles b
   where b.key = 'athlete';
  select count(*) as athlete_limbs_i_can_see from public.avatar_items i
   where i.bundle_key = 'athlete';
rollback;

\echo ''
\echo '=== wearing one that is not out, as the stranger who owns it'
insert into public.avatar_owned (item_id, user_id, paid)
select i.id, '22222222-2222-2222-2222-222222222222', 0
  from public.avatar_items i where i.bundle_key = 'athlete'
on conflict do nothing;
/*
 * The id is read HERE, as the owner, and handed in.
 *
 * The first version looked it up inside the signed-in block. That
 * subquery runs under row-level security, which hides the unreleased
 * limb, so it passed null and `wear_avatar_item` answered "There is no
 * such item." - a refusal, logged as correct, that never reached the
 * release check at all. The guard could have been missing entirely and
 * this check would have been green. CLAUDE.md's words for it: a check
 * that passes for the wrong reason.
 */
create temp table if not exists fixture (what text primary key, id uuid);
delete from fixture;
insert into fixture select 'athlete_limb', i.id from public.avatar_items i
 where i.bundle_key = 'athlete';
/* Its own grant, or every block below refuses for the wrong reason.
   A table with no grant is unreachable however it is protected. */
grant select on fixture to authenticated;

begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select auth.uid() as i_am_really_signed_in_as;
  do $$
  begin
    perform public.wear_avatar_item(
      (select f.id from fixture f where f.what = 'athlete_limb'));
    raise notice 'WRONG: it let the unreleased limb be worn';
  exception when others then
    raise notice 'refused, correctly: %', sqlerrm;
  end
  $$;
  select count(*) as worn_rows_for_the_athlete_limb
    from public.avatar_worn w
   where w.user_id = '22222222-2222-2222-2222-222222222222'
     and w.item_id = (select f.id from fixture f where f.what = 'athlete_limb');
rollback;

\echo ''
\echo '=== and a moderator CAN wear it, which is how a bundle gets built'
insert into public.avatar_owned (item_id, user_id, paid)
select f.id, '44444444-4444-4444-4444-444444444444', 0 from fixture f
 where f.what = 'athlete_limb'
on conflict do nothing;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '44444444-4444-4444-4444-444444444444';
  select auth.uid() as i_am_really_signed_in_as;
  do $$
  begin
    perform public.wear_avatar_item(
      (select f.id from fixture f where f.what = 'athlete_limb'));
    raise notice 'worn, correctly';
  exception when others then
    raise notice 'WRONG, a moderator was refused: %', sqlerrm;
  end
  $$;
  -- And it still must not reach the body anybody draws.
  select b.bundle_key as what_the_moderator_actually_draws_as
    from public.body_of('44444444-4444-4444-4444-444444444444') b
   where b.slot = 'torso';
rollback;

\echo ''
\echo '=== and releasing it needs an admin'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select auth.uid() as i_am_really_signed_in_as;
  do $$
  begin
    perform public.release_bundle('athlete');
    raise notice 'WRONG: a stranger released a bundle';
  exception when others then
    raise notice 'refused, correctly: %', sqlerrm;
  end
  $$;
rollback;

\echo ''
\echo '=== the ordering rule: a brand new woman, nothing worn'
insert into auth.users (id, email)
values ('55555555-5555-5555-5555-555555555555', 'newlass@example.com')
on conflict do nothing;
update public.profiles set username = 'newlass', gender = 'female'
 where id = '55555555-5555-5555-5555-555555555555';
delete from public.avatar_worn where user_id = '55555555-5555-5555-5555-555555555555';
select public.give_starting_kit('55555555-5555-5555-5555-555555555555') as given;
\echo 'expect kobella in every slot, because the gendered rows run first:'
select b.slot, b.bundle_key from public.body_of('55555555-5555-5555-5555-555555555555') b
 order by b.slot;

\echo ''
\echo '=== and nothing overrides a torso somebody already chose'
insert into auth.users (id, email)
values ('66666666-6666-6666-6666-666666666666', 'chose@example.com')
on conflict do nothing;
update public.profiles set username = 'chose', gender = 'female'
 where id = '66666666-6666-6666-6666-666666666666';
delete from public.avatar_worn where user_id = '66666666-6666-6666-6666-666666666666';
-- She picked Kobbert's torso herself, before the kit ever runs.
insert into public.avatar_owned (item_id, user_id, paid)
select i.id, '66666666-6666-6666-6666-666666666666', 0
  from public.avatar_items i where i.bundle_key = 'kobbert' and i.slot = 'torso'
on conflict do nothing;
insert into public.avatar_worn (user_id, slot, item_id)
select '66666666-6666-6666-6666-666666666666', 'torso', i.id
  from public.avatar_items i where i.bundle_key = 'kobbert' and i.slot = 'torso';
select public.give_starting_kit('66666666-6666-6666-6666-666666666666') as given;
\echo 'expect torso kobbert (hers, kept) and the rest kobella:'
select b.slot, b.bundle_key from public.body_of('66666666-6666-6666-6666-666666666666') b
 order by b.slot;

\echo ''
\echo '=== an admin releases the athlete'
update public.profiles set is_admin = true
 where id = '44444444-4444-4444-4444-444444444444';
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '44444444-4444-4444-4444-444444444444';
  select auth.uid() as i_am_really_signed_in_as, public.is_admin() as admin;
  select public.release_bundle('athlete') as limbs_made_public;
  select i.name, i.is_public from public.avatar_items i where i.bundle_key = 'athlete';
  -- And now a stranger can see it. Same session, after the release.
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select auth.uid() as now_i_am, count(*) as athlete_limbs_a_stranger_sees
    from public.avatar_items i where i.bundle_key = 'athlete';
rollback;
