/*
 * The region list counted rooms nobody was in.
 *
 * The applications session, round 114: Staw photographed Discover's
 * location control saying "No servers yet" while he was himself playing
 * First Ground, and First Ground's own page showing a server with one
 * person in it. Both were true at once.
 *
 * Their half of it is done and was theirs: `pickServer` kept joining a
 * six-week-old empty room because zero players is under half of fifty,
 * so `open_world_server` never ran, so `where_from` never wrote a
 * region, so this function had nothing with a region to count. They now
 * want company as well as space on the first pass, and a fresh room
 * says where it is.
 *
 * This is the other half, and it is ours. 0404 gave this schema one
 * clock and one sweep: a room with nobody fresh in it and a `last_busy`
 * over a minute old is over, and `servers_of` applies that test itself
 * so a World nobody is playing still reads correctly.
 *
 * `live_world_regions` is older than 0404 and never got the test. It
 * asks only `closed_at is null`, and nothing sets `closed_at` on a
 * public room except the sweep, and the sweep runs when somebody plays.
 * So a region went on being counted by rooms whose process died, and a
 * region nobody has visited since the sweep last ran reads as busy.
 *
 * Same test, same clock, and the decision stays where it already is:
 * no client gains the power to close a room it does not own, which the
 * applications session asked for in as many words.
 */
begin;

set search_path = public, extensions;

create or replace function public.live_world_regions()
returns table (region text, servers integer, worlds integer)
language sql stable security definer set search_path = public, extensions as $$
  select s.region,
         count(*)::integer as servers,
         count(distinct s.world_id)::integer as worlds
    from public.world_servers s
    join public.worlds w on w.id = s.world_id
   where s.closed_at is null
     and s.region is not null
     and w.is_published
     and not w.is_removed
     /*
      * Open is not the same as live. A room counts while somebody fresh
      * is in it, or while it is young enough that the last person may
      * only just have gone - the same minute `server_is_over` allows,
      * so the list and the sweep never disagree.
      */
     and (
       s.last_busy > now() - interval '1 minute'
       or exists (
         select 1 from public.world_players p
          where p.server_id = s.id
            and p.last_seen > now() - public.stale_after()
       )
     )
   group by s.region
   order by count(*) desc;
$$;

grant execute on function public.live_world_regions() to anon, authenticated;

/*
 * And shut the ghosts that are already there, which is what they asked
 * for: "that 1 November row is still there and still joinable". The
 * sweep is the thing that does it, so it is called rather than copied.
 */
select public.sweep_empty_servers();

commit;
