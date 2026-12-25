-- Can a superadmin still give somebody a rank?
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-0000000000b1', 'boss@kobblon.test', false),
  ('00000000-0000-0000-0000-0000000000b2', 'hope@kobblon.test', false)
on conflict do nothing;
insert into public.profiles (id, username, display_name) values
  ('00000000-0000-0000-0000-0000000000b1', 'bosslady', 'BossLady'),
  ('00000000-0000-0000-0000-0000000000b2', 'hopeful', 'Hopeful')
on conflict (id) do nothing;
update public.profiles set is_superadmin = true, is_admin = true, is_moderator = true
 where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set is_admin = false, is_moderator = false
 where id = '00000000-0000-0000-0000-0000000000b2';

begin;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select auth.uid() as who, public.is_superadmin() as superadmin, public.is_admin() as admin;

select public.set_staff_rank('00000000-0000-0000-0000-0000000000b2'::uuid, 'admin') as said;

/*
 * The part that matters, and the only question worth asking about a
 * `security definer` write over a guarded table: read the row back and
 * see whether it holds the new value. `profiles` is not readable as
 * `authenticated`, so the role is dropped for the read alone, inside
 * the same transaction.
 */
reset role;
select username, is_admin, is_moderator from public.profiles
 where id = '00000000-0000-0000-0000-0000000000b2';
rollback;
