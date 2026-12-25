/*
 * Round 122 from the applications: a board of everybody who ever played,
 * and a World giving its own badges.
 *
 * Both numbers come from the player's own computer, because Worlds do not
 * run their scripts on a server yet. The applications said so plainly and
 * it decides the shape of everything here: **this is a board for fun, and
 * nothing worth Brix may ever hang on it.** Every check below is about
 * making a lie cost something, not about making one impossible - which it
 * cannot be until there is a server.
 *
 * So the rules that can be enforced are enforced at the database, because
 * a rule the client keeps is a rule anybody with a console does not.
 */

begin;

/*
 * Somebody is in a World now.
 *
 * Its own function rather than the same join written into three places.
 * "Now" is `stale_after()`, the one already deciding who shows in a player
 * count, so a board and a head count never disagree about who is there.
 */
create or replace function public.in_world_now(world uuid, who uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1
      from public.world_players p
      join public.world_servers s on s.id = p.server_id
     where s.world_id = world
       and s.closed_at is null
       and p.user_id = who
       and p.last_seen > now() - public.stale_after()
  );
$$;

revoke all on function public.in_world_now(uuid, uuid) from public;
revoke all on function public.in_world_now(uuid, uuid) from authenticated;

/* -- 1. What a World remembers of everybody ------------------------- */

create table if not exists public.world_stats (
  world_id uuid not null references public.worlds on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  /** Their `leaderstats`, by name: {"Survived": 6, "Bolts": 181}. */
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (world_id, user_id)
);

create index if not exists world_stats_world_idx on public.world_stats (world_id);

/*
 * The grants, in the same file as the table, because this project has
 * shipped a carefully-protected unreachable table twice.
 *
 * And here the answer is genuinely nothing: every read goes through
 * `world_best`, which leaves out suspended accounts and caps the length,
 * and every write goes through `keep_world_stats`, which checks the caller
 * is actually in the World. A direct `select` would walk round the first
 * and a direct `insert` round the second. Said out loud so that the next
 * person to read this knows it is a decision and not the omission that
 * trap warns about.
 */
alter table public.world_stats enable row level security;
revoke all on table public.world_stats from anon, authenticated;

/**
 * Keep what a World remembers of me.
 *
 * Mine and nobody else's: `auth.uid()`, never an argument. The
 * applications send one every twenty seconds and one on leaving; that
 * pace is not enforced here, because refusing an early one would throw
 * away the parting write, which is the one that matters most.
 */
create or replace function public.keep_world_stats(world uuid, stats jsonb)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  name text;
  value jsonb;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if jsonb_typeof(stats) is distinct from 'object' then
    raise exception 'Stats must be an object of numbers.';
  end if;

  if (select count(*) from jsonb_object_keys(stats)) > 8 then
    raise exception 'A World may remember at most 8 stats.';
  end if;

  for name, value in select * from jsonb_each(stats) loop
    if char_length(name) > 40 then
      raise exception 'Stat names must be 40 characters or fewer.';
    end if;
    if jsonb_typeof(value) is distinct from 'number' then
      raise exception 'Stat "%" is not a number.', name;
    end if;
    /*
     * Belt and braces, and it never fires today: Postgres turns a NaN or
     * an infinity into a jsonb **string**, so `jsonb_typeof` is 'string'
     * and the line above has already refused it. Checked rather than
     * assumed - `to_jsonb('NaN'::numeric)` is the text "NaN". Left in
     * because a board sorted on an infinity has one permanent winner and
     * the day some other path builds the jsonb, this is the line that
     * catches it.
     */
    if (value #>> '{}') in ('NaN', 'Infinity', '-Infinity') then
      raise exception 'Stat "%" is not a finite number.', name;
    end if;
  end loop;

  /*
   * In the World now. Without this, anybody signed in could write a score
   * into any World on the platform without ever opening it.
   */
  if not public.in_world_now(world, me) then
    raise exception 'You are not in that World.';
  end if;

  insert into public.world_stats (world_id, user_id, stats, updated_at)
  values (world, me, stats, now())
  on conflict (world_id, user_id)
    do update set stats = excluded.stats, updated_at = now();

  return true;
end $$;

/**
 * The board: highest first, at most fifty.
 *
 * Suspended accounts are left out. Deleted ones take their rows with them,
 * because `user_id` cascades, so there is nothing to filter for those.
 *
 * Sorted on the stat as a number and not as text, which is the difference
 * between 9 beating 100 and 100 beating 9. Rows that do not carry the stat
 * at all are left out rather than sorted as zero: somebody who has never
 * had a `Survived` is not last on the Survived board, they are not on it.
 */
create or replace function public.world_best(world uuid, by_stat text, many int default 10)
returns table (user_id uuid, display_name text, stats jsonb)
language sql stable security definer set search_path = public, extensions as $$
  select s.user_id, p.display_name, s.stats
    from public.world_stats s
    join public.profiles p on p.id = s.user_id
   where s.world_id = world
     and not p.is_suspended
     and jsonb_typeof(s.stats -> by_stat) = 'number'
   order by (s.stats ->> by_stat)::numeric desc, s.updated_at asc
   limit least(greatest(coalesce(many, 10), 1), 50);
$$;

/** Take myself off a World's board. Anybody, for their own row only. */
create or replace function public.forget_my_world_stats(world uuid)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := auth.uid(); gone boolean;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  delete from public.world_stats where world_id = world and user_id = me;
  get diagnostics gone = row_count;
  return gone;
end $$;

/**
 * The owner takes a row off, or empties the board.
 *
 * `who` null means all of it. The owner and nobody else, because a board
 * standing in somebody's World is theirs to keep tidy.
 */
create or replace function public.clear_world_stats(world uuid, who uuid default null)
returns integer
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := auth.uid(); owner uuid; gone integer;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select w.owner_id into owner from public.worlds w where w.id = world;
  if owner is null then raise exception 'No such World.'; end if;
  if owner is distinct from me then
    raise exception 'Only the owner of this World can clear its board.';
  end if;

  delete from public.world_stats
   where world_id = world and (who is null or user_id = who);
  get diagnostics gone = row_count;
  return gone;
end $$;

grant execute on function public.keep_world_stats(uuid, jsonb) to authenticated;
grant execute on function public.world_best(uuid, text, int) to anon, authenticated;
grant execute on function public.forget_my_world_stats(uuid) to authenticated;
grant execute on function public.clear_world_stats(uuid, uuid) to authenticated;

/* -- 2. A World giving its own badges ------------------------------- */

/*
 * Who gave it.
 *
 * `award_world_badge` is the owner handing one over and is as trustworthy
 * as the owner. `earn_world_badge` is a player's own computer saying it
 * earned one, and until a server runs the scripts that claim cannot be
 * checked. Badges feed `player_score`, which is a public number on
 * somebody's profile, and this project does not put fake numbers on
 * screen.
 *
 * So the two are told apart from the start, and the self-earned ones are
 * worth nothing in the score. The badge is still real, still shows on the
 * profile, still counts for the World. Only the score leaves it out, and
 * only until there is a server to say it happened. Staw can turn it on by
 * dropping the `and not self_earned` below.
 */
alter table public.world_badge_awards
  add column if not exists self_earned boolean not null default false;

/**
 * Earn one, for myself, from inside the World.
 *
 * Found by its number, which is the badge's `content_id`: the applications
 * know badges by number and by name, not by our internal id.
 */
create or replace function public.earn_world_badge(world uuid, badge_number bigint)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  badge uuid;
  owner uuid;
  fresh boolean;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  select b.id, w.owner_id into badge, owner
    from public.world_badges b
    join public.worlds w on w.id = b.world_id
   where b.world_id = world and b.content_id = badge_number and b.is_enabled;

  if badge is null then raise exception 'No such badge in that World.'; end if;

  if not public.in_world_now(world, me) then
    raise exception 'You are not in that World.';
  end if;

  insert into public.world_badge_awards (badge_id, user_id, self_earned)
  values (badge, me, true)
  on conflict do nothing;

  get diagnostics fresh = row_count;
  if fresh then
    update public.world_badges set awarded_count = awarded_count + 1 where id = badge;
    insert into public.notifications (user_id, kind, actor_id, body)
    select me, 'system', owner, 'You earned a badge: ' || b.name
      from public.world_badges b where b.id = badge;
  end if;

  return fresh;
end $$;

grant execute on function public.earn_world_badge(uuid, bigint) to authenticated;

/*
 * The score leaves out what a player's own computer claimed. Everything
 * else is exactly as it was, Space badges included.
 */
create or replace function public.player_score(target uuid)
returns integer
language sql stable security definer set search_path = public, extensions as $$
  select (public.badge_points() * (
    (select count(*) from public.badge_awards where user_id = target)
    + (select count(*) from public.world_badge_awards
        where user_id = target and not self_earned)
  ))::integer;
$$;

commit;
