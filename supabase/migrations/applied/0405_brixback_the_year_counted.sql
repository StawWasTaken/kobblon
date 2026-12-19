begin;

/*
 * Brixback: your year on Kobblon, counted once.
 *
 * Staw's own word, from Brix and playback, and his own idea: "i wanna
 * make a sort of kobblon wrap/checkpoint or whatever, like roblox
 * replay, discord checkpoint, spotifty wrap".
 *
 * **Every number here is one the platform already keeps.** Nothing is
 * estimated, nothing is rounded up to look better, and nothing is
 * invented: `docs/vision.md` says no fake numbers, and a year in review
 * is exactly where a platform is tempted to break that. Where Kobblon
 * does not record something, it is not in this function, and the slide
 * for it does not exist.
 *
 * One call rather than fifteen. A screen of counts that each cost a
 * round trip is a screen that arrives in pieces.
 *
 * **Yours only.** There is no target parameter on purpose. Somebody
 * else's year is not a thing to ask for: a Brixback is shared by the
 * person it is about, by sending the card, and a function that could
 * hand over anybody's would make that choice for them.
 */

set search_path = public, extensions;

create or replace function public.brixback(for_year int default null)
returns table (
  year int,
  joined_at timestamptz,
  /* Turning up */
  days_on int,
  worlds_played int,
  top_world_id uuid,
  top_world_name text,
  top_world_content_id bigint,
  top_world_emblem text,
  top_world_days int,
  /* Making */
  worlds_published int,
  flicks_posted int,
  media_kept int,
  stickers_drawn int,
  /* Collecting */
  items_got int,
  badges_won int,
  /* People */
  friends_made int,
  wall_posts int,
  forum_posts int,
  reactions_given int,
  /* Brix */
  dailies_claimed int,
  brix_from_dailies bigint
)
language plpgsql stable security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  y int := coalesce(for_year, extract(year from now())::int);
  from_day date := make_date(y, 1, 1);
  /* The first day of the next year. Every window below is
     `>= from_day and < till_day`, which is the one shape that does not
     lose the last day of December to a timestamp at 23:59. */
  till_day date := make_date(y + 1, 1, 1);
begin
  if me is null then
    raise exception 'Sign in to see your Brixback.';
  end if;

  return query
  with visits as (
    select v.world_id, count(*)::int as days
      from public.world_visits v
     where v.user_id = me
       and v.on_day >= from_day and v.on_day < till_day
     group by v.world_id
  ),
  top_one as (
    select v.world_id, v.days
      from visits v
     order by v.days desc, v.world_id
     limit 1
  )
  select
    y,
    p.created_at,
    (select count(distinct v.on_day)::int from public.world_visits v
      where v.user_id = me and v.on_day >= from_day and v.on_day < till_day),
    (select count(*)::int from visits),
    t.world_id,
    w.name,
    w.content_id,
    w.emblem_url,
    t.days,
    (select count(*)::int from public.worlds o
      where o.owner_id = me and o.is_published and not o.is_removed
        and o.published_at >= from_day and o.published_at < till_day),
    (select count(*)::int from public.flicks f
      where f.owner_id = me and not f.is_removed
        and f.created_at >= from_day and f.created_at < till_day),
    (select
       (select count(*) from public.clips c
         where c.owner_id = me and not c.is_removed
           and c.created_at >= from_day and c.created_at < till_day)
       +
       (select count(*) from public.screenshots s
         where s.owner_id = me and not s.is_removed
           and s.created_at >= from_day and s.created_at < till_day)
     )::int,
    (select count(*)::int from public.stickers k
      where k.maker_id = me
        and k.made_at >= from_day and k.made_at < till_day),
    (select count(*)::int from public.avatar_owned a
      where a.user_id = me
        and a.got_at >= from_day and a.got_at < till_day),
    (select count(*)::int from public.world_badge_awards b
      where b.user_id = me
        and b.awarded_at >= from_day and b.awarded_at < till_day),
    /* Both directions: a friendship you accepted is as much a friend
       made as one you asked for. */
    (select count(*)::int from public.friendships f
      where f.status = 'accepted'
        and (f.requester_id = me or f.addressee_id = me)
        and f.responded_at >= from_day and f.responded_at < till_day),
    (select count(*)::int from public.wall_posts wp
      where wp.author_id = me
        and wp.created_at >= from_day and wp.created_at < till_day),
    (select count(*)::int from public.forum_posts fp
      where fp.author_id = me and not fp.is_removed
        and fp.created_at >= from_day and fp.created_at < till_day),
    (select count(*)::int from public.reactions r
      where r.user_id = me
        and r.created_at >= from_day and r.created_at < till_day),
    (select count(*)::int from public.daily_claims d
      where d.user_id = me
        and d.on_day >= from_day and d.on_day < till_day),
    (select coalesce(sum(d.amount), 0)::bigint from public.daily_claims d
      where d.user_id = me
        and d.on_day >= from_day and d.on_day < till_day)
  from public.profiles p
  left join top_one t on true
  left join public.worlds w on w.id = t.world_id
  where p.id = me;
end;
$$;

grant execute on function public.brixback(int) to authenticated;

commit;
