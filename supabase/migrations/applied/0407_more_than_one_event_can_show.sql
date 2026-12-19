/*
 * More than one event on the homepage.
 *
 * Staw: "for the homepage of kobblon, the event banner header, make
 * that we can set multiple and that when theres multiple then the
 * header event banner slides left to let appear the other one that
 * slides left too".
 *
 * The band was always built for one: `platform_event_showing()` ends
 * in `limit 1`, so a second switched-on event was written, saved, and
 * silently never seen. Nothing else changes - the same columns, the
 * same rules about `showing` and the end date, the same order. The
 * homepage decides what to do with more than one.
 *
 * Six, not all of them: a band that cycles through twenty is a band
 * nobody sees the end of, and a cap here is cheaper than a cap in
 * every caller.
 */
begin;

/* Dropped first: the shape is unchanged, but this is the function the
   website reads and `create or replace` on a `returns table` is only
   safe while every column matches. It does, so this is belt and
   braces, and it costs nothing. */
drop function if exists public.platform_event_showing();
create function public.platform_event_showing()
returns table (
  id uuid, tag text, name text, blurb text, link text,
  action text, theme text, prizes jsonb, until date,
  art_url text, back_url text, back_colour text, note text
)
language sql stable security definer
set search_path = public, extensions as $$
  select e.id, e.tag, e.name, e.blurb, e.link, e.action, e.theme, e.prizes, e.until,
         e.art_url, e.back_url, e.back_colour, e.note
    from public.platform_events e
   where e.showing
     and (e.until is null or e.until > (now() at time zone 'utc')::date)
   order by e.created_at desc
   limit 6;
$$;

grant execute on function public.platform_event_showing to anon, authenticated;

commit;
