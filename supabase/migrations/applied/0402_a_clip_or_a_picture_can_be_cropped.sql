begin;

/*
 * A clip or a picture can be cropped, and the crop lives on the row.
 *
 * Staw: "make it so we can crop the clips & pictures and when u save
 * them it actually updates in the database so that we can also see the
 * modifications on the launcher".
 *
 * **The file is never touched.** A crop is four numbers - x, y, w, h,
 * each a fraction of the whole frame between 0 and 1 - and whatever
 * draws the media applies them. That is the only shape that works for
 * both kinds. A picture could be re-encoded in a browser; a clip could
 * not, without playing the whole thing through a canvas and recording
 * it. Two mechanisms behind one button is how a feature ends up half
 * working, so there is one. It also means a crop is instant, costs no
 * storage, can be undone, and never changes the file under something
 * already published.
 *
 * `null` is the whole frame, which is what every row has today.
 *
 * To draw one: the box gets the frame's ratio times w/h, and the
 * picture inside it is left -x/w, top -y/h, width 1/w, height 1/h, all
 * as percentages of the box. The website does this in `<Cropped>`.
 */

set search_path = public, extensions;

alter table public.clips       add column if not exists crop jsonb;
alter table public.screenshots add column if not exists crop jsonb;

/*
 * Four numbers, each in range, making a box that stays inside the
 * frame. A constraint rather than trust in the caller, because the
 * applications read this too and a bad box is a picture nobody can
 * see.
 */
create or replace function public.crop_is_sane(box jsonb) returns boolean
language sql immutable as $$
  select box is null or (
    jsonb_typeof(box) = 'object'
    and jsonb_typeof(box->'x') = 'number' and jsonb_typeof(box->'y') = 'number'
    and jsonb_typeof(box->'w') = 'number' and jsonb_typeof(box->'h') = 'number'
    and (box->>'w')::numeric > 0.02 and (box->>'h')::numeric > 0.02
    and (box->>'x')::numeric >= 0 and (box->>'y')::numeric >= 0
    and (box->>'x')::numeric + (box->>'w')::numeric <= 1.0001
    and (box->>'y')::numeric + (box->>'h')::numeric <= 1.0001
  )
$$;

alter table public.clips       drop constraint if exists clips_crop_sane;
alter table public.screenshots drop constraint if exists screenshots_crop_sane;
alter table public.clips       add constraint clips_crop_sane       check (public.crop_is_sane(crop));
alter table public.screenshots add constraint screenshots_crop_sane check (public.crop_is_sane(crop));

/*
 * Crop one, or hand the whole frame back by passing null.
 *
 * The owner test is inside the function rather than left to a policy.
 * It writes one column and nothing else, so there is nothing for an
 * update guard to disagree with - the third trap in CLAUDE.md is a
 * privileged write and an identity guard arguing over the same row.
 */
create or replace function public.crop_media(kind text, which uuid, box jsonb)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first.';
  end if;
  if not public.crop_is_sane(box) then
    raise exception 'That is not a crop.';
  end if;

  if kind = 'clip' then
    update public.clips set crop = box
     where id = which and owner_id = me and not is_removed;
  elsif kind = 'shot' then
    update public.screenshots set crop = box
     where id = which and owner_id = me and not is_removed;
  else
    raise exception 'That is not a kind of media.';
  end if;

  if not found then
    raise exception 'That one is not yours.';
  end if;
end $$;

grant execute on function public.crop_is_sane(jsonb) to anon, authenticated;
grant execute on function public.crop_media(text, uuid, jsonb) to authenticated;

-- The three lists hand the crop out with everything else.
--
-- Dropped first: `create or replace` cannot change a function's OUT
-- parameters, and all three grow a column here. 0399 learnt the same
-- thing about `flick_rows`.

drop function if exists public.media_in_world(uuid, int);
drop function if exists public.my_media(int);
drop function if exists public.media_of(uuid, int);

create or replace function public.media_in_world(wanted uuid, limit_count int default 24)
returns table (
  kind text, id uuid, content_id bigint, bucket text,
  title text, path text, poster_path text, seconds integer,
  mine_only boolean, off_world boolean, view_count bigint, at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint,
  crop jsonb
)
language sql stable security definer set search_path = public, extensions as $$
  with pile as (
    select 'clip'::text as kind, c.id, c.content_id, 'clips'::text as bucket,
           c.title, c.path, c.poster_path, c.seconds,
           false as mine_only, false as off_world, c.view_count,
           c.created_at as at,
           p.id as owner_id, p.username as owner_username,
           p.display_name as owner_display_name, p.avatar_url as owner_avatar_url,
           w.id as world_id, w.name as world_name, w.slug as world_slug,
           w.content_id as world_content_id, c.crop
      from public.clips c
      join public.profiles p on p.id = c.owner_id
      join public.worlds w on w.id = c.world_id
     where c.world_id = wanted
       and not c.is_removed
       and c.privacy = 'everyone'
       and not p.is_suspended
    union all
    select 'shot'::text, s.id, s.content_id, 'screens'::text,
           s.caption, s.path, null::text, 0,
           false, false, s.view_count,
           coalesce(s.published_at, s.created_at),
           p.id, p.username, p.display_name, p.avatar_url,
           w.id, w.name, w.slug, w.content_id, s.crop
      from public.screenshots s
      join public.profiles p on p.id = s.owner_id
      join public.worlds w on w.id = s.world_id
     where s.world_id = wanted
       and not s.is_removed
       and s.is_public
       and not s.off_world
       and not p.is_suspended
  )
  select b.kind, b.id, b.content_id, b.bucket,
         b.title, b.path, b.poster_path, b.seconds,
         b.mine_only, b.off_world, b.view_count, b.at,
         b.owner_id, b.owner_username, b.owner_display_name, b.owner_avatar_url,
         b.world_id, b.world_name, b.world_slug, b.world_content_id, b.crop
    from pile b
   order by b.at desc
   limit least(greatest(coalesce(limit_count, 24), 1), 60);
$$;

-- ---------------------------------------------------------------- yours

/**
 * All of yours, both kinds, published and not. This is the Library's list,
 * and the only one that can return a picture nobody else can see.
 */
create or replace function public.my_media(limit_count int default 96)
returns table (
  kind text, id uuid, content_id bigint, bucket text,
  title text, path text, poster_path text, seconds integer,
  mine_only boolean, off_world boolean, view_count bigint, at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint,
  privacy text, crop jsonb
)
language sql stable security definer set search_path = public, extensions as $$
  with me as (select auth.uid() as who), pile as (
    select 'clip'::text as kind, c.id, c.content_id, 'clips'::text as bucket,
           c.title, c.path, c.poster_path, c.seconds,
           false as mine_only, false as off_world, c.view_count,
           c.created_at as at,
           p.id as owner_id, p.username as owner_username,
           p.display_name as owner_display_name, p.avatar_url as owner_avatar_url,
           w.id as world_id, w.name as world_name, w.slug as world_slug,
           w.content_id as world_content_id,
           c.privacy, c.crop
      from public.clips c
      join me on me.who = c.owner_id
      join public.profiles p on p.id = c.owner_id
      left join public.worlds w on w.id = c.world_id
     where not c.is_removed
    union all
    select 'shot'::text, s.id, s.content_id, 'screens'::text,
           s.caption, s.path, null::text, 0,
           not s.is_public, s.off_world, s.view_count,
           coalesce(s.published_at, s.created_at),
           p.id, p.username, p.display_name, p.avatar_url,
           w.id, w.name, w.slug, w.content_id,
           case when s.is_public then 'everyone' else 'nobody' end, s.crop
      from public.screenshots s
      join me on me.who = s.owner_id
      join public.profiles p on p.id = s.owner_id
      left join public.worlds w on w.id = s.world_id
     where not s.is_removed
  )
  select b.kind, b.id, b.content_id, b.bucket,
         b.title, b.path, b.poster_path, b.seconds,
         b.mine_only, b.off_world, b.view_count, b.at,
         b.owner_id, b.owner_username, b.owner_display_name, b.owner_avatar_url,
         b.world_id, b.world_name, b.world_slug, b.world_content_id,
         b.privacy, b.crop
    from pile b
   order by b.at desc
   limit least(greatest(coalesce(limit_count, 96), 1), 200);
$$;

-- ------------------------------------------------------- somebody else's

/**
 * Somebody else's media, as much of it as you are allowed to know about:
 * their published pictures, and the clips their privacy lets you see.
 *
 * Asking about yourself through this returns your public half only. That is
 * deliberate - a profile is what other people see, and `my_media` is the
 * one list that shows the rest.
 */
create or replace function public.media_of(target uuid, limit_count int default 24)
returns table (
  kind text, id uuid, content_id bigint, bucket text,
  title text, path text, poster_path text, seconds integer,
  mine_only boolean, off_world boolean, view_count bigint, at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint,
  crop jsonb
)
language sql stable security definer set search_path = public, extensions as $$
  with pile as (
    select 'clip'::text as kind, c.id, c.content_id, 'clips'::text as bucket,
           c.title, c.path, c.poster_path, c.seconds,
           false as mine_only, false as off_world, c.view_count,
           c.created_at as at,
           p.id as owner_id, p.username as owner_username,
           p.display_name as owner_display_name, p.avatar_url as owner_avatar_url,
           w.id as world_id, w.name as world_name, w.slug as world_slug,
           w.content_id as world_content_id, c.crop
      from public.clips c
      join public.profiles p on p.id = c.owner_id
      left join public.worlds w on w.id = c.world_id
     where c.owner_id = target
       and not c.is_removed
       and (c.privacy = 'everyone' or public.are_friends(auth.uid(), c.owner_id))
    union all
    select 'shot'::text, s.id, s.content_id, 'screens'::text,
           s.caption, s.path, null::text, 0,
           false, s.off_world, s.view_count,
           coalesce(s.published_at, s.created_at),
           p.id, p.username, p.display_name, p.avatar_url,
           w.id, w.name, w.slug, w.content_id, s.crop
      from public.screenshots s
      join public.profiles p on p.id = s.owner_id
      left join public.worlds w on w.id = s.world_id
     where s.owner_id = target
       and not s.is_removed
       and s.is_public
  )
  select b.kind, b.id, b.content_id, b.bucket,
         b.title, b.path, b.poster_path, b.seconds,
         b.mine_only, b.off_world, b.view_count, b.at,
         b.owner_id, b.owner_username, b.owner_display_name, b.owner_avatar_url,
         b.world_id, b.world_name, b.world_slug, b.world_content_id, b.crop
    from pile b
   order by b.at desc
   limit least(greatest(coalesce(limit_count, 24), 1), 60);
$$;

/*
 * Postgres grants EXECUTE to PUBLIC on a new function, so naming a role
 * below does not narrow anything by itself. Nothing here writes, and all
 * three are readable by anybody who could read the same rows a page at a
 * time, so PUBLIC is the honest answer for these - but `my_media` is said
 * out loud, because it is the one that reads `auth.uid()` and an anonymous
 * caller getting nothing is the behaviour, not an accident.
 */
grant execute on function public.media_in_world(uuid, int) to anon, authenticated;
grant execute on function public.my_media(int) to anon, authenticated;
grant execute on function public.media_of(uuid, int) to anon, authenticated;

/*
 * A flick draws the same pictures, so it draws them framed.
 *
 * Only the `items` JSON changes, so this is a plain replace: the OUT
 * columns are the ones 0399 declared.
 */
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
                      'crop', coalesce(c.crop, s.crop)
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

commit;
