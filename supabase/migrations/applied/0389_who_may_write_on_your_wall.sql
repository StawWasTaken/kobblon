begin;

/*
 * Your wall, your rules.
 *
 * Staw: "make it in privacy so that u can disable ur own wall tab or make
 * it to everyone can write on it but its by default only friends (on ur
 * personal wall)".
 *
 * Three settings, and **friends by default**, which is the one decision
 * worth saying out loud: a wall open to the whole platform on the day it
 * ships is a wall somebody else fills first. Anybody who wants that can
 * say so; nobody is surprised into it.
 *
 * `nobody` is the off switch. The wall is not drawn at all then - not an
 * empty one with the box missing, which reads as broken - and you can
 * still write on your own.
 */
alter table public.profiles
  add column if not exists wall_policy text not null default 'friends'
  check (wall_policy in ('everyone', 'friends', 'nobody'));

create or replace function public.set_wall_policy(policy text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if policy not in ('everyone', 'friends', 'nobody') then
    raise exception 'That is not a setting.';
  end if;
  update public.profiles set wall_policy = policy where id = auth.uid();
end;
$$;

grant execute on function public.set_wall_policy(text) to authenticated;

/** Whether `speaker` may write on `owner`'s wall. Your own, always. */
create or replace function public.may_write_wall(speaker uuid, owner uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select case
    when speaker is null then false
    when speaker = owner then true
    when public.blocked_between(speaker, owner) then false
    else coalesce((
      select case p.wall_policy
        when 'everyone' then true
        when 'nobody' then false
        else public.are_friends(speaker, owner)
      end
      from public.profiles p where p.id = owner
    ), true)
  end;
$$;

grant execute on function public.may_write_wall(uuid, uuid) to anon, authenticated;

/*
 * The rule is the server's, as the mention rule is. The page hides the
 * box; this is what actually stops the post.
 */
create or replace function public.post_to_wall(
  wall uuid, says text, replying bigint default null,
  media_is text default null, media uuid default null
)
returns bigint
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  made bigint;
  name_found text;
  who uuid;
  words text := coalesce(btrim(says), '');
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if public.is_guest() then raise exception 'Guests cannot post.'; end if;
  if words = '' and media is null then
    raise exception 'Say something first.';
  end if;
  if not exists (select 1 from public.profiles where id = wall) then
    raise exception 'No such person.';
  end if;
  if not public.may_write_wall(me, wall) then
    raise exception 'They do not take posts from everybody.';
  end if;

  if replying is not null then
    if not exists (
      select 1 from public.wall_posts
       where id = replying and wall_id = wall and parent_id is null and not is_removed
    ) then
      raise exception 'That post has gone.';
    end if;
  end if;

  for name_found in
    select lower(m[1]) from regexp_matches(words, '@([A-Za-z0-9_]{2,24})', 'g') m
  loop
    select id into who from public.profiles where lower(username) = name_found;
    if who is not null and not public.may_mention(me, who) then
      raise exception 'You cannot mention @%.', name_found;
    end if;
  end loop;

  if media is not null then
    if media_is = 'clip' then
      if not exists (select 1 from public.clips where id = media and owner_id = me and not is_removed) then
        raise exception 'That clip is not yours.';
      end if;
    elsif media_is = 'shot' then
      if not exists (select 1 from public.screenshots where id = media and owner_id = me) then
        raise exception 'That picture is not yours.';
      end if;
    else
      raise exception 'That is not a thing you can attach.';
    end if;
  end if;

  insert into public.wall_posts (wall_id, author_id, parent_id, body, media_kind, media_id)
  values (wall, me, replying, words, media_is, media)
  returning id into made;

  return made;
end;
$$;

grant execute on function public.post_to_wall(uuid, text, bigint, text, uuid) to authenticated;

/*
 * A wall that is off shows nothing to anybody but its owner. The posts
 * are kept: turning it back on brings them back rather than losing a
 * year of them to a switch.
 */
drop function if exists public.wall_of(uuid, int);
create or replace function public.wall_of(target uuid, limit_count int default 30)
returns table (
  id bigint, wall_id uuid, author_id uuid, body text, pinned boolean,
  created_at timestamptz, edited_at timestamptz, replies integer,
  author_username text, author_display_name text, author_avatar_url text,
  media_kind text, media_id uuid, media_path text, media_poster text,
  media_world text, media_world_slug text, media_world_tag bigint
)
language sql stable security definer set search_path = public, extensions as $$
  select p.id, p.wall_id, p.author_id, p.body, p.pinned, p.created_at, p.edited_at,
         (select count(*)::integer from public.wall_posts r
           where r.parent_id = p.id and not r.is_removed),
         a.username, a.display_name, a.avatar_url,
         p.media_kind, p.media_id,
         coalesce(c.path, s.path),
         c.poster_path,
         w.name, w.slug, w.content_id
    from public.wall_posts p
    join public.profiles a on a.id = p.author_id
    left join public.clips c on p.media_kind = 'clip' and c.id = p.media_id and not c.is_removed
    left join public.screenshots s on p.media_kind = 'shot' and s.id = p.media_id
    left join public.worlds w on w.id = coalesce(c.world_id, s.world_id)
   where p.wall_id = target
     and p.parent_id is null
     and not p.is_removed
     and (
       target = auth.uid()
       or coalesce((select o.wall_policy from public.profiles o where o.id = target), 'friends') <> 'nobody'
     )
     and not public.blocked_between(coalesce(auth.uid(), p.author_id), p.author_id)
   order by p.pinned desc, p.created_at desc
   limit least(greatest(limit_count, 1), 100);
$$;

grant execute on function public.wall_of(uuid, int) to anon, authenticated;

commit;
