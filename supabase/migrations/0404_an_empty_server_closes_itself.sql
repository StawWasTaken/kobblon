begin;

/*
 * An empty server closes a minute after the last person leaves.
 *
 * Staw, looking at a World carrying four rooms with nobody in any of
 * them: "didnt we say that there shouldnt be empty servers?" We did,
 * and the rule is in `open_world_server` in so many words. It has never
 * once fired on a public room, for the reason written against the guard
 * below.
 *
 * Three faults, all here rather than in the Launcher:
 *
 * 1. The "no pile of empty rooms" guard counted
 *    `owner_id is not distinct from me`. A public room's `owner_id` is
 *    null, and `null is not distinct from <a uuid>` is **false**, so it
 *    only ever counted somebody's private rooms. The third trap in
 *    CLAUDE.md again: a guard that exists, is checked, and tests the
 *    wrong subject.
 * 2. Nothing could close a public room. `close_world_server` wanted
 *    `owner_id = auth.uid()`, which is never true of one, so only a
 *    moderator could shut it by hand.
 * 3. Nothing expired one. Players go stale after 90 seconds; the room
 *    they were in did not, so a room whose process crashed sat in the
 *    list for ever saying "Empty, and waiting for somebody".
 *
 * The fix is one clock and one sweep. `last_busy` is touched whenever
 * somebody is in the room and stamped again the moment the last one
 * leaves, and a room with nobody fresh in it whose `last_busy` is over a
 * minute old is over. The sweep runs whenever anybody plays, and the
 * list applies the same test itself so a World nobody is playing still
 * reads correctly.
 *
 * No part of this needs the Launcher to do anything new. It already
 * calls `join_world_server` to say it is still there and
 * `left_world_server` on the way out.
 */

set search_path = public, extensions;

alter table public.world_servers
  add column if not exists opened_by uuid references public.profiles on delete set null;

/** When somebody was last in it. The clock an empty room dies by. */
alter table public.world_servers
  add column if not exists last_busy timestamptz not null default now();

/*
 * A room nobody has been in for a minute, with nobody fresh in it now.
 *
 * Both halves are needed. A client that crashes never says it left, so
 * `last_busy` stops being touched while its player row is still fresh
 * for another ninety seconds - the freshness test is what stops a room
 * being swept out from under somebody whose heartbeat is merely late.
 */
create or replace function public.server_is_over(server uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1 from public.world_servers s
     where s.id = server
       and s.closed_at is null
       and s.last_busy < now() - interval '1 minute'
       and not exists (
         select 1 from public.world_players p
          where p.server_id = s.id
            and p.last_seen > now() - public.stale_after()
       )
  )
$$;

/*
 * Shut every room of a World that is over, or of every World when
 * asked for none.
 *
 * `security definer` and it writes one column on rows nobody owns, so
 * there is no guard over this table for it to argue with - the third
 * trap needs a privileged write and an identity guard on the same row,
 * and `world_servers` has no update guard.
 */
create or replace function public.sweep_empty_servers(wanted uuid default null)
returns integer
language sql security definer set search_path = public, extensions as $$
  with shut as (
    update public.world_servers s
       set closed_at = clock_timestamp()
     where s.closed_at is null
       and (wanted is null or s.world_id = wanted)
       and s.last_busy < now() - interval '1 minute'
       and not exists (
         select 1 from public.world_players p
          where p.server_id = s.id
            and p.last_seen > now() - public.stale_after()
       )
    returning 1
  )
  select count(*)::integer from shut
$$;

/*
 * Closing one by hand: whoever opened it, whoever owns it, or a
 * moderator.
 *
 * `opened_by` is the part that was missing. A public room has no owner,
 * so the old test could only ever be true for a moderator.
 */
create or replace function public.close_world_server(server uuid)
returns void
language sql security definer set search_path = public, extensions as $$
  update public.world_servers
     set closed_at = clock_timestamp()
   where id = server
     and closed_at is null
     and (owner_id = auth.uid() or opened_by = auth.uid() or public.is_moderator());
$$;

create or replace function public.open_world_server(
  wanted uuid, room_for integer default 50, private boolean default false
)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  fresh integer;
  made uuid;
begin
  if me is null then
    raise exception 'Sign in to play.';
  end if;

  if not exists (
    select 1 from public.worlds
     where id = wanted and is_published and not is_removed and archived_at is null
  ) then
    raise exception 'That world is not open.';
  end if;

  /* Clear the dead ones out of this World before counting or opening,
     so nobody opens a fifth room because four ghosts are in the way. */
  perform public.sweep_empty_servers(wanted);

  select count(*) into fresh
    from public.world_servers s
   where s.closed_at is null
     and s.opened_at > now() - interval '1 hour'
     and not exists (
       select 1 from public.world_players p
        where p.server_id = s.id
          and p.last_seen > now() - public.stale_after()
     )
     /*
      * By who opened it, not by who owns it.
      *
      * This read `owner_id is not distinct from me`, and a public room's
      * `owner_id` is **null** - `null is not distinct from <a uuid>` is
      * false, so the guard never counted a public room in its life. It
      * only ever saw somebody's private ones, which is why a World could
      * carry four empty public rooms with the rule sitting right here
      * saying it could not. Staw: "didnt we say that there shouldnt be
      * empty servers?" We did. It was watching the wrong column.
      */
     and s.opened_by = me;

  if fresh >= 3 then
    raise exception 'Too many empty servers are already open.';
  end if;

  insert into public.world_servers (world_id, capacity, owner_id, opened_by)
  values (wanted, greatest(1, least(room_for, 200)), case when private then me end, me)
  returning id into made;

  return made;
end;
$$;

create or replace function public.join_world_server(server uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  room record;
  how_many integer;
  already boolean;
begin
  if me is null then
    raise exception 'Sign in to play.';
  end if;

  if not public.may_play(me) then
    raise exception 'Lost connection.';
  end if;

  select * into room from public.world_servers where id = server and closed_at is null;
  if not found then
    raise exception 'That server is not running.';
  end if;

  select count(*) into how_many
    from public.world_players
   where server_id = server
     and user_id <> me
     and last_seen > now() - public.stale_after();

  if how_many >= room.capacity then
    raise exception 'That server is full.';
  end if;

  /*
   * Asked before the row is written, and of the World rather than of this
   * server: somebody hopping between two rooms of the same World has not
   * arrived twice, and a client that calls this again on a reconnect has
   * not arrived at all. Read first, because the insert under it is what
   * makes the answer false.
   */
  already := exists (
    select 1
      from public.world_players p
      join public.world_servers s on s.id = p.server_id
     where p.user_id = me
       and s.world_id = room.world_id
       and p.last_seen > now() - public.stale_after()
  );

  insert into public.world_players (server_id, user_id, last_seen)
  values (server, me, clock_timestamp())
  on conflict (server_id, user_id) do update set last_seen = clock_timestamp();

  /* Somebody is in it, so the minute has not started. This doubles as
     the heartbeat: the Launcher calls this again to say it is still
     there. */
  update public.world_servers
     set last_busy = clock_timestamp()
   where id = server;

  delete from public.world_players
   where user_id = me and server_id <> server;

  insert into public.world_visits (world_id, user_id)
  values (room.world_id, me)
  on conflict do nothing;

  if not already then
    update public.worlds
       set visit_count = visit_count + 1
     where id = room.world_id;
  end if;

  /* Somebody playing is the one moment we know the clock is ticking
     somewhere, so this is where the dead rooms get shut. */
  perform public.sweep_empty_servers(room.world_id);
end;
$$;

create or replace function public.left_world_server(server uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from public.world_players
   where server_id = server and user_id = auth.uid();

  /*
   * The minute starts the moment somebody walks out.
   *
   * Leaving deletes the row, so nothing afterwards can say when they
   * went - `last_busy` is the only record of it. Staw: "when theres
   * nobody in a server then it should close in the minute after the
   * last person left".
   */
  update public.world_servers
     set last_busy = clock_timestamp()
   where id = server and closed_at is null;
end;
$$;

create or replace function public.servers_of(wanted uuid, faces integer default 6)
returns table (
  id uuid,
  capacity integer,
  how_many integer,
  people jsonb
)
language sql stable security definer set search_path = public, extensions as $$
  with fresh as (
    select p.server_id, p.user_id, p.joined_at
      from public.world_players p
     where p.last_seen > now() - public.stale_after()
  )
  select s.id,
         s.capacity,
         (select count(*)::integer from fresh f where f.server_id = s.id),
         coalesce((
           select jsonb_agg(x order by x.joined_at)
             from (
               select pr.id, pr.username, pr.display_name,
                      pr.avatar_url, pr.avatar_changed_at, f.joined_at
                 from fresh f
                 join public.profiles pr on pr.id = f.user_id
                where f.server_id = s.id
                order by f.joined_at
                limit greatest(1, least(faces, 24))
             ) x
         ), '[]'::jsonb)
    from public.world_servers s
   where s.world_id = wanted
     and s.closed_at is null
     and s.owner_id is null
     /*
      * Not the ones that are already over.
      *
      * The sweep below stamps them, but the sweep runs when somebody
      * plays, and a World nobody is playing is exactly where the ghosts
      * pile up. So the list applies the same test itself and the page
      * is right the moment it loads, swept or not.
      */
     and not public.server_is_over(s.id)
   order by (select count(*) from fresh f where f.server_id = s.id) desc;
$$;

grant execute on function public.server_is_over(uuid) to anon, authenticated;
grant execute on function public.sweep_empty_servers(uuid) to authenticated;
grant execute on function public.close_world_server(uuid) to authenticated;
grant execute on function public.open_world_server(uuid, integer, boolean) to authenticated;
grant execute on function public.join_world_server(uuid) to authenticated;
grant execute on function public.left_world_server(uuid) to authenticated;
grant execute on function public.servers_of(uuid, integer) to anon, authenticated;

commit;
