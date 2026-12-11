begin;

/*
 * Turning the names in a post back into people.
 *
 * Staw: "make it so u can mention people on posts". The server has known
 * about mentions since 0386 - it refuses a post naming somebody who said
 * no - but a page had no way to tell which `@words` in a body are real
 * accounts, so every one of them was drawn as plain text.
 *
 * One call for a whole page of posts rather than one per name: a wall of
 * thirty posts can hold a hundred names, and a hundred round trips to
 * draw one page is how a feed starts to crawl.
 *
 * Only what a mention needs to be drawn: the name, the number in the
 * address and the picture. No privacy question - a username is what a
 * profile page prints at the top.
 */
create or replace function public.people_named(names text[])
returns table (username text, id uuid, display_name text, avatar_url text, content_id bigint)
language sql stable security definer set search_path = public, extensions as $$
  select p.username, p.id, p.display_name, p.avatar_url, p.content_id
    from public.profiles p
   where lower(p.username) = any (
     select lower(one) from unnest(coalesce(names, '{}')) one limit 200
   );
$$;

grant execute on function public.people_named(text[]) to anon, authenticated;

commit;
