\set ON_ERROR_STOP off
\pset pager off
insert into auth.users (id, email, raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111','owner@x',   '{"username":"ownerp"}'),
 ('22222222-2222-2222-2222-222222222222','player@x',  '{"username":"playerp"}'),
 ('33333333-3333-3333-3333-333333333333','stranger@x','{"username":"strangerp"}'),
 ('44444444-4444-4444-4444-444444444444','susp@x',    '{"username":"suspp"}');
update public.profiles set display_name = username where display_name is null;
update public.profiles set is_suspended = true where id='44444444-4444-4444-4444-444444444444';

insert into public.worlds (id, owner_id, name, manifest_url, is_published) values
 ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','Tower','https://kobblon.com/m.json',true),
 ('aaaaaaaa-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','Other','https://kobblon.com/m.json',true);
insert into public.world_servers (id, world_id) values
 ('bbbbbbbb-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001');
insert into public.world_players (server_id, user_id) values
 ('bbbbbbbb-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222'),
 ('bbbbbbbb-0000-0000-0000-000000000001','44444444-4444-4444-4444-444444444444');
insert into public.world_badges (id, world_id, name, content_id) values
 ('cccccccc-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','Big Wave', 900001),
 ('cccccccc-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000001','Off',      900002),
 ('cccccccc-0000-0000-0000-000000000003','aaaaaaaa-0000-0000-0000-000000000002','Elsewhere',900003);
update public.world_badges set is_enabled = false where content_id = 900002;

\echo ''
\echo '### 0  the harness is really signed in, not silently anonymous'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select 'auth.uid() = ' || coalesce(auth.uid()::text,'NULL') as who;
commit;

\echo ''
\echo '### 1  anonymous is refused'
begin;
  set local role anon;
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','{"Survived":5}'::jsonb);
rollback;

\echo ''
\echo '### 2  signed in but NOT in the World -> refused for that reason'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '33333333-3333-3333-3333-333333333333';
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','{"Survived":5}'::jsonb);
rollback;

\echo ''
\echo '### 3  the player who IS in it can write, and it reads back'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','{"Survived":6,"Bolts":181}'::jsonb) as wrote;
commit;
select 'stored -> ' || stats::text as readback from public.world_stats
 where user_id='22222222-2222-2222-2222-222222222222';

\echo ''
\echo '### 4  each refusal, as the player who is allowed in'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- not an object'
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','[1,2]'::jsonb);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- nine stats'
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001',
    '{"a":1,"b":2,"c":3,"d":4,"e":5,"f":6,"g":7,"h":8,"i":9}'::jsonb);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- a 41 character name'
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001',
    ('{"' || repeat('x',41) || '":1}')::jsonb);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- a value that is not a number'
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','{"Survived":"lots"}'::jsonb);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- an infinity'
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001',
    jsonb_build_object('Survived','Infinity'::numeric));
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- a World they are not in'
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000002','{"Survived":5}'::jsonb);
rollback;
\set ON_ERROR_STOP off
\pset pager off
-- More scores, including the suspended account and one with no Survived.
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '44444444-4444-4444-4444-444444444444';
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','{"Survived":999}'::jsonb) as suspended_wrote;
commit;
insert into public.world_players (server_id, user_id) values
 ('bbbbbbbb-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333');
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '33333333-3333-3333-3333-333333333333';
  select public.keep_world_stats('aaaaaaaa-0000-0000-0000-000000000001','{"Bolts":4}'::jsonb) as no_survived;
commit;
-- And one with a bigger number, to prove it sorts as a number not as text.
insert into public.world_stats (world_id, user_id, stats) values
 ('aaaaaaaa-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','{"Survived":100}'::jsonb);

\echo ''
\echo '### 5  the board: 100 beats 9, suspended left out, no-Survived left out'
begin;
  set local role anon;
  select display_name, (stats->>'Survived') as survived from public.world_best(
    'aaaaaaaa-0000-0000-0000-000000000001','Survived',10);
rollback;

\echo ''
\echo '### 6  a stranger cannot clear somebody else World board'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '33333333-3333-3333-3333-333333333333';
  select public.clear_world_stats('aaaaaaaa-0000-0000-0000-000000000001');
rollback;

\echo ''
\echo '### 7  I can take myself off, and only myself'
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  select public.forget_my_world_stats('aaaaaaaa-0000-0000-0000-000000000001') as removed_mine;
  select 'rows left: ' || count(*) from public.world_stats
    where world_id='aaaaaaaa-0000-0000-0000-000000000001';
rollback;

\echo ''
\echo '### 8  badges: stranger not in World refused, player earns once'
insert into public.world_stats (world_id,user_id,stats) values
 ('aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','{}'::jsonb)
 on conflict do nothing;
delete from public.world_players where user_id='33333333-3333-3333-3333-333333333333';
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '33333333-3333-3333-3333-333333333333';
  \echo '-- not in the World'
  select public.earn_world_badge('aaaaaaaa-0000-0000-0000-000000000001', 900001);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- a badge that is switched off'
  select public.earn_world_badge('aaaaaaaa-0000-0000-0000-000000000001', 900002);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- a badge belonging to a different World'
  select public.earn_world_badge('aaaaaaaa-0000-0000-0000-000000000001', 900003);
rollback;
begin;
  set local role authenticated;
  set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
  \echo '-- the real one, twice'
  select public.earn_world_badge('aaaaaaaa-0000-0000-0000-000000000001', 900001) as first;
  select public.earn_world_badge('aaaaaaaa-0000-0000-0000-000000000001', 900001) as again;
commit;
select 'awarded_count -> ' || awarded_count from public.world_badges where content_id=900001;
select 'notifications -> ' || count(*) from public.notifications
 where user_id='22222222-2222-2222-2222-222222222222';
select 'self_earned -> ' || self_earned from public.world_badge_awards
 where user_id='22222222-2222-2222-2222-222222222222';

\echo ''
\echo '### 9  a self-earned badge is worth nothing in the score'
select 'player_score -> ' || public.player_score('22222222-2222-2222-2222-222222222222');
update public.world_badge_awards set self_earned = false
 where user_id='22222222-2222-2222-2222-222222222222';
select 'if it had been given by the owner -> ' || public.player_score('22222222-2222-2222-2222-222222222222');
