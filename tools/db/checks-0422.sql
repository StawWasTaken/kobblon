\set ON_ERROR_STOP off
\pset pager off
-- Four uploads: the World owner's private one, a stranger's private one,
-- a stranger's public one, and one of the owner's still in review.
insert into public.assets (id, creator_id, kind, name, file_path, status, is_public, content_id, byte_size) values
 ('dddddddd-0000-0000-0000-00000000000a','11111111-1111-1111-1111-111111111111','image','Mine',    'u/a1.png','approved',false,910001,10),
 ('dddddddd-0000-0000-0000-00000000000b','33333333-3333-3333-3333-333333333333','image','Theirs',  'u/a2.png','approved',false,910002,10),
 ('dddddddd-0000-0000-0000-00000000000c','33333333-3333-3333-3333-333333333333','image','Public',  'u/a3.png','approved',true, 910003,10),
 ('dddddddd-0000-0000-0000-00000000000d','11111111-1111-1111-1111-111111111111','image','InReview','u/a4.png','pending', false,910004,10)
on conflict do nothing;

insert into storage.objects (bucket_id, name, owner) values
 ('uploads','u/a1.png','11111111-1111-1111-1111-111111111111'),
 ('uploads','u/a2.png','33333333-3333-3333-3333-333333333333'),
 ('uploads','u/a3.png','33333333-3333-3333-3333-333333333333'),
 ('uploads','u/a4.png','11111111-1111-1111-1111-111111111111')
on conflict do nothing;

\echo ''
\echo '### 1  a stranger cannot say what somebody else World uses'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '33333333-3333-3333-3333-333333333333';
  select * from public.use_assets_in_world('aaaaaaaa-0000-0000-0000-000000000001',
    array[910001]::bigint[]);
rollback;

\echo ''
\echo '### 2  the owner says what it uses, and is told what was refused'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
  select content_id, accepted, why from public.use_assets_in_world(
    'aaaaaaaa-0000-0000-0000-000000000001',
    array[910001,910002,910003,910004,919999]::bigint[]) order by content_id;
commit;
select 'in the World -> ' || count(*) from public.world_assets
 where world_id='aaaaaaaa-0000-0000-0000-000000000001';

\echo ''
\echo '### 3  RLS really is on, or everything below passes for the wrong reason'
alter table storage.objects enable row level security;
select 'storage.objects rls -> ' || relrowsecurity from pg_class where oid='storage.objects'::regclass;

\echo ''
\echo '### 4  a player reads the World files. Expect a1 and a3 only.'
\echo '--   a1 is private and somebody else made it: this policy is its ONLY route.'
\echo '--   a2 is not in the World. a4 is still in review.'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select name from storage.objects where bucket_id='uploads' order by name;
rollback;

\echo ''
\echo '### 5  take the World down -> its private file goes with it'
update public.worlds set is_published = false where id='aaaaaaaa-0000-0000-0000-000000000001';
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select name from storage.objects where bucket_id='uploads' order by name;
rollback;
update public.worlds set is_published = true where id='aaaaaaaa-0000-0000-0000-000000000001';

\echo ''
\echo '### 6  stop using a1 -> it stops being readable through the World'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
  select content_id, accepted from public.use_assets_in_world(
    'aaaaaaaa-0000-0000-0000-000000000001', array[910003]::bigint[]);
commit;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select name from storage.objects where bucket_id='uploads' order by name;
rollback;

\echo ''
\echo '### 7  world_asset: serves a thing in the World, and nothing else'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- in it'
  select * from public.world_asset('aaaaaaaa-0000-0000-0000-000000000001', 910003);
  \echo '-- never added'
  select count(*) as rows_for_a2 from public.world_asset('aaaaaaaa-0000-0000-0000-000000000001', 910002);
rollback;
alter table storage.objects disable row level security;

/*
 * The "still in review stays hidden" case needs setting up by hand, and
 * the first run of these checks did NOT test it: an `assets_review`
 * trigger on this schema auto-approves an image, so the asset inserted
 * as 'pending' was 'approved' by the time anybody looked, and it showed
 * up readable. That read as a bug in the policy and was a bug in the
 * check. Force the status with the trigger off, then read again.
 */
alter table public.assets disable trigger assets_review;
alter table public.assets disable trigger guard_asset_update;
update public.assets set status='pending' where content_id=910004;
alter table public.assets enable trigger assets_review;
alter table public.assets enable trigger guard_asset_update;
select '910004 really is: '||status from public.assets where content_id=910004;

begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
  select content_id, accepted from public.use_assets_in_world(
    'aaaaaaaa-0000-0000-0000-000000000001',
    array[910001,910003,910004]::bigint[]) order by content_id;
commit;

alter table storage.objects enable row level security;
\echo '### expect a1 and a3, never a4'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select name from storage.objects where bucket_id='uploads' order by name;
  select count(*) as rows_for_in_review from public.world_asset('aaaaaaaa-0000-0000-0000-000000000001', 910004);
rollback;
alter table storage.objects disable row level security;
