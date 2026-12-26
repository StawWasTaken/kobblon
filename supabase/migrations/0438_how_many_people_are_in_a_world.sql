/*
 * How many people are inside a World right now, across all of them.
 *
 * Staw asked for a player count next to Discover and chose the
 * playing mark for it. The badge was reading people_online, which is
 * "signed in and seen in the last five minutes" - somebody reading
 * the Catalog counts. With a play triangle on it that number
 * promises more than it delivers, so this is the one the icon
 * actually means.
 *
 * It is playing_now's own query with the world filter taken off, so
 * the two can never disagree about what counts as being in a World:
 * an open server, and seen inside stale_after().
 *
 * count(distinct user_id), not count(*). world_players is keyed on
 * (server_id, user_id), so one person on two servers is two rows and
 * would be two people in a headline figure.
 *
 * stable, not immutable: it reads now().
 *
 * No new table, so no grants to forget. The function is granted
 * below exactly as playing_now is, to anon as well, because the
 * topbar is drawn for visitors too and a signed-out person seeing
 * nothing there would look like the count was broken.
 */
begin;

create or replace function public.players_now()
returns integer
language sql
stable
security definer
set search_path = public, extensions as $$
  select count(distinct p.user_id)::integer
    from public.world_players p
    join public.world_servers s on s.id = p.server_id
   where s.closed_at is null
     and p.last_seen > now() - public.stale_after();
$$;

grant execute on function public.players_now() to anon, authenticated;

do $check$
declare
  mine    integer;
  summed  integer;
begin
  /*
   * It has to agree with playing_now. Summing playing_now over every
   * open World is the same question asked the long way, so the two
   * must match, and this is the check that would have caught the
   * count(*) version on any person who was in two servers at once.
   */
  select public.players_now() into mine;

  select coalesce(sum(public.playing_now(w.id)), 0) into summed
    from public.worlds w;

  raise notice 'players_now says %, the sum over Worlds says %.', mine, summed;

  if mine > summed then
    raise exception 'players_now counts more people than the Worlds do.';
  end if;

  /*
   * And anon must be able to call it, or the badge is blank for every
   * visitor and nobody finds out until somebody signs out to look.
   */
  if not has_function_privilege('anon', 'public.players_now()', 'execute') then
    raise exception 'anon cannot call players_now.';
  end if;

  raise notice 'anon can call it.';
end
$check$;

commit;
