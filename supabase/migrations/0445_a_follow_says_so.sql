-- A new follower writes a notification.
--
-- Round 128 from the applications: they found no row in `notifications`
-- for a new follower, so both apps poll `follows` every 15 seconds on
-- top of the notification stream. They asked for this so they can stop.
--
-- `kind` is a text check and not an enum, so the new value and the thing
-- that writes it can share one migration. An enum could not: Postgres
-- refuses a new enum value used in the transaction that added it, which
-- is the "unsafe use of new value" this project has already been bitten
-- by once.
--
-- A trigger rather than a write in `followUser`, because the client is
-- not the only thing that can insert a follow and a notification that
-- depends on which code path ran is a notification that goes missing.

begin;

alter table public.notifications drop constraint if exists notifications_kind_check;

alter table public.notifications add constraint notifications_kind_check
  check (kind in
    ('friend_request','friend_accepted','space_like','space_visit',
     'message','system','follow'));

create or replace function public.tell_about_follow()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  /*
   * Nobody is told they followed themselves. The table already refuses
   * it, so this is belt and braces rather than a real case.
   */
  if new.follower_id = new.following_id then
    return new;
  end if;

  insert into public.notifications (user_id, kind, actor_id)
  values (new.following_id, 'follow', new.follower_id);

  return new;
end;
$$;

drop trigger if exists follow_tells on public.follows;

create trigger follow_tells
  after insert on public.follows
  for each row execute function public.tell_about_follow();

commit;
