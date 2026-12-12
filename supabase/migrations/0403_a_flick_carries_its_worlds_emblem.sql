begin;

/*
 * A flick carries its World's emblem.
 *
 * Staw: "i want the name of the world to be next to the join button and
 * with the world emblem too". The item already had the World's name and
 * its number; the picture beside them is the one thing that makes the
 * row read as a World rather than as a line of text.
 *
 * Only the `items` JSON changes, so this is a plain replace: the OUT
 * columns are the ones 0399 declared.
 */

set search_path = public, extensions;

create or replace function public.flick_rows(
  ids uuid[] default null,
  owner uuid default null,
  seen uuid[] default '{}',
  how_many int default 8,
  number bigint default null)
returns table (
  id uuid, content_id bigint, caption text, created_at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  audio_id uuid, audio_name text, audio_path text, audio_content_id bigint,
  audio_maker text, items jsonb, faces jsonb, talk int, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select f.id, f.content_id, f.caption, f.created_at,
         f.owner_id, p.username, p.display_name, p.avatar_url,
         a.id, a.name, a.file_path, a.content_id, ap.username,
         coalesce((
           select jsonb_agg(
                    jsonb_build_object(
                      'kind', i.kind,
                      'bucket', case when i.kind = 'clip' then 'clips' else 'screens' end,
                      'path', coalesce(c.path, s.path),
                      'poster_path', c.poster_path,
                      'seconds', coalesce(c.seconds, 0),
                      'world_name', coalesce(cw.name, sw.name),
                      'world_id', coalesce(cw.id, sw.id),
                      'world_content_id', coalesce(cw.content_id, sw.content_id),
                      'crop', coalesce(c.crop, s.crop),
                      'world_emblem_url', coalesce(cw.emblem_url, sw.emblem_url)
                    ) order by i.ordinal)
             from public.flick_items i
             left join public.clips c on c.id = i.clip_id and not c.is_removed
             left join public.screenshots s on s.id = i.shot_id and not s.is_removed
             left join public.worlds cw on cw.id = c.world_id
             left join public.worlds sw on sw.id = s.world_id
            where i.flick_id = f.id
              and coalesce(c.path, s.path) is not null
         ), '[]'::jsonb),
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'face', t.face,
                    'how_many', t.how_many,
                    'mine', t.mine) order by t.how_many desc, t.face)
             from (
               select r.face, count(*)::int as how_many,
                      bool_or(r.user_id = auth.uid()) as mine
                 from public.reactions r
                where r.target_type = 'flick' and r.target_id = f.id::text
                group by r.face
             ) t
         ), '[]'::jsonb),
         (select count(*)::int from public.flick_comments k
           where k.flick_id = f.id and not k.is_removed),
         f.owner_id = auth.uid()
    from public.flicks f
    join public.profiles p on p.id = f.owner_id
    left join public.assets a
      on a.id = f.audio_id and a.is_public and a.status = 'approved'
    left join public.profiles ap on ap.id = a.creator_id
   where not f.is_removed
     and (ids is null or f.id = any (ids))
     and (number is null or f.content_id = number)
     and (owner is null or f.owner_id = owner)
     /*
      * `seen` and "not interested" are two different refusals and only
      * one of them applies to a flick somebody asked for by name: a link
      * to a flick you hid should still open, or a friend sending you one
      * gets a blank page and no way to know why.
      */
     and (ids is not null or number is not null or (
       not (f.id = any (coalesce(seen, '{}')))
       and not exists (
         select 1 from public.flick_hidden h
          where h.flick_id = f.id and h.user_id = auth.uid()
       )
     ))
     and exists (
       select 1 from public.flick_items i
        left join public.clips c on c.id = i.clip_id and not c.is_removed
        left join public.screenshots s on s.id = i.shot_id and not s.is_removed
       where i.flick_id = f.id and coalesce(c.path, s.path) is not null
     )
   order by case when ids is null and number is null and owner is null then random() end,
            f.created_at desc
   limit greatest(1, least(coalesce(how_many, 8), 30))
$$;

grant execute on function public.flick_rows(uuid[], uuid, uuid[], int, bigint) to anon, authenticated;

/* It answers, and the item carries the key. */
do $check$
declare got jsonb;
begin
  select items into got from public.flick_rows(how_many := 1);
  if got is null then
    raise notice 'no flicks here to check against, which is fine';
    return;
  end if;
  if not (got -> 0 ? 'world_emblem_url') then
    raise exception 'flick_rows left world_emblem_url out of its items';
  end if;
end $check$;

commit;
