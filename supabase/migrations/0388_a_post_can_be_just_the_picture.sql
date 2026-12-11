begin;

/*
 * A picture on its own is a post.
 *
 * Staw: "make it so a gif/sticker/library gallery media is just an
 * attachment (that u still send without text) but it just doesnt
 * automatically send when selecting a gif".
 *
 * Two halves. This is the database one: a post with something attached
 * does not need words. The composer half is picking one and pressing
 * send, rather than the pick being the send.
 *
 * The body still cannot be blank on its own - an empty post with nothing
 * in it is a row nobody meant to write.
 */
alter table public.wall_posts drop constraint if exists wall_posts_body_check;
alter table public.wall_posts
  add constraint wall_posts_body_check check (char_length(body) <= 1000);

alter table public.wall_posts drop constraint if exists wall_posts_says_something;
alter table public.wall_posts
  add constraint wall_posts_says_something
  check (btrim(body) <> '' or media_id is not null);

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
  /* Words, or something attached. Not neither. */
  if words = '' and media is null then
    raise exception 'Say something first.';
  end if;
  if public.blocked_between(me, wall) then
    raise exception 'You cannot post there.';
  end if;
  if not exists (select 1 from public.profiles where id = wall) then
    raise exception 'No such person.';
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

commit;
