begin;

/*
 * Editing what you wrote on a wall.
 *
 * Staw: "you can pin, delete & edit ur wall posts". Pin and delete came
 * with 0386; this is the third.
 *
 * Only the author, never the wall's owner: a wall's owner may take a post
 * down, which is their wall, but rewriting somebody else's words under
 * their name is a different thing entirely and this platform will not do
 * it.
 *
 * The mention rule is checked again, because the words are new. Somebody
 * could otherwise post "hello" and edit it into a mention of a person who
 * said no.
 */
alter table public.wall_posts
  add column if not exists edited_at timestamptz;

create or replace function public.edit_wall_post(post bigint, says text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  row_author uuid;
  name_found text;
  who uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if btrim(says) = '' then raise exception 'Say something first.'; end if;

  select author_id into row_author from public.wall_posts
   where id = post and not is_removed;
  if row_author is null then raise exception 'That post has gone.'; end if;
  if row_author <> me then raise exception 'That is not yours to change.'; end if;

  for name_found in
    select lower(m[1]) from regexp_matches(says, '@([A-Za-z0-9_]{2,24})', 'g') m
  loop
    select id into who from public.profiles where lower(username) = name_found;
    if who is not null and not public.may_mention(me, who) then
      raise exception 'You cannot mention @%.', name_found;
    end if;
  end loop;

  update public.wall_posts
     set body = btrim(says), edited_at = now()
   where id = post;
end;
$$;

grant execute on function public.edit_wall_post(bigint, text) to authenticated;

/* The readers carry it, so a card can say a post was changed. */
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
     and not public.blocked_between(coalesce(auth.uid(), p.author_id), p.author_id)
   order by p.pinned desc, p.created_at desc
   limit least(greatest(limit_count, 1), 100);
$$;

drop function if exists public.wall_feed(int);
create or replace function public.wall_feed(limit_count int default 30)
returns table (
  id bigint, wall_id uuid, author_id uuid, body text, pinned boolean,
  created_at timestamptz, edited_at timestamptz, replies integer,
  author_username text, author_display_name text, author_avatar_url text,
  wall_username text, wall_display_name text,
  media_kind text, media_id uuid, media_path text, media_poster text,
  media_world text, media_world_slug text, media_world_tag bigint
)
language sql stable security definer set search_path = public, extensions as $$
  select p.id, p.wall_id, p.author_id, p.body, p.pinned, p.created_at, p.edited_at,
         (select count(*)::integer from public.wall_posts r
           where r.parent_id = p.id and not r.is_removed),
         a.username, a.display_name, a.avatar_url,
         h.username, h.display_name,
         p.media_kind, p.media_id,
         coalesce(c.path, s.path),
         c.poster_path,
         w.name, w.slug, w.content_id
    from public.wall_posts p
    join public.profiles a on a.id = p.author_id
    join public.profiles h on h.id = p.wall_id
    left join public.clips c on p.media_kind = 'clip' and c.id = p.media_id and not c.is_removed
    left join public.screenshots s on p.media_kind = 'shot' and s.id = p.media_id
    left join public.worlds w on w.id = coalesce(c.world_id, s.world_id)
   where not p.is_removed
     and p.parent_id is null
     and auth.uid() is not null
     and (
       p.author_id = auth.uid()
       or exists (select 1 from public.follows f
                   where f.follower_id = auth.uid() and f.following_id = p.author_id)
       or public.are_friends(auth.uid(), p.author_id)
     )
     and not public.blocked_between(auth.uid(), p.author_id)
   order by p.created_at desc
   limit least(greatest(limit_count, 1), 100);
$$;

grant execute on function public.wall_of(uuid, int) to anon, authenticated;
grant execute on function public.wall_feed(int) to authenticated;

commit;
