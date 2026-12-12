begin;

/*
 * Flicks: the pictures and clips people took in a World, one at a time,
 * all the way down.
 *
 * Staw, after seeing the sticker feed and deciding the shape was right
 * and the contents were wrong: "i want to turn it into something else
 * rather than deleting it, we could use it, same principle but for
 * media, so basically people could also choose to publish their
 * screenshots & clips (taken on kobblon, through library) to kobblon to
 * that sort of feed thing and u scroll like on tiktok, also for
 * screenshots (u can put multiple ones) u can choose an audio from the
 * creator marketplace".
 *
 * **A flick is one clip, or up to ten pictures.** Not both, and the
 * reason is sound: a clip carries its own, pictures carry none, and a
 * post that mixed them would either talk over the clip or go silent
 * halfway through. The audio is therefore only ever on a picture flick,
 * and `publish_flick` refuses the other combination rather than quietly
 * ignoring it.
 *
 * **Putting something in a flick is what publishes it.** A screenshot is
 * private until its owner says otherwise and a clip has its own privacy,
 * and neither is touched here: the flick row is the door, exactly the way
 * `screenshots.is_public` is the door for a World's page. Drop the flick
 * and the picture goes back to being nobody's business, which is what a
 * person deleting a post expects and is not what copying the file
 * somewhere else would have given them.
 *
 * **The audio is somebody's asset and stays somebody's asset.** It is a
 * reference, not a copy: the marketplace row keeps its number, its
 * creator keeps the credit, and a track taken down stops playing
 * everywhere at once. `uploads_read` already lets anybody read an
 * approved public asset's file, so a viewer who does not own the track
 * can still hear it without a new policy and without a copy in a second
 * bucket.
 */

set search_path = public, extensions;

create table if not exists public.flicks (
  id uuid primary key default gen_random_uuid(),

  /** The number in its link, off the same sequence as everything else. */
  content_id bigint not null default nextval('public.content_id_seq'),

  owner_id uuid not null references public.profiles on delete cascade,

  caption text check (char_length(caption) between 1 and 200),

  /*
   * A track off the creator marketplace, for a flick of pictures.
   *
   * `on delete set null` rather than cascade: a track going away should
   * silence the flick, not delete somebody's pictures. The reader checks
   * the asset is still approved and public every time, so a takedown
   * stops it playing without anything having to go back and rewrite rows.
   */
  audio_id uuid references public.assets on delete set null,

  is_removed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists flicks_newest on public.flicks (created_at desc)
  where not is_removed;
create index if not exists flicks_by_owner on public.flicks (owner_id, created_at desc);

/*
 * What is in one, in order.
 *
 * Two nullable columns and a check rather than one polymorphic id,
 * because a real foreign key is what makes a deleted clip take its own
 * row with it. A loose uuid pointing at nothing is a flick that renders
 * as a grey box for ever.
 */
create table if not exists public.flick_items (
  flick_id uuid not null references public.flicks on delete cascade,
  ordinal int not null check (ordinal between 0 and 9),

  kind text not null check (kind in ('clip', 'shot')),
  clip_id uuid references public.clips on delete cascade,
  shot_id uuid references public.screenshots on delete cascade,

  primary key (flick_id, ordinal),

  constraint flick_items_one_thing check (
    (kind = 'clip' and clip_id is not null and shot_id is null)
    or (kind = 'shot' and shot_id is not null and clip_id is null)
  )
);

create index if not exists flick_items_by_flick on public.flick_items (flick_id, ordinal);

/*
 * Grants beside the tables. The fourth trap in CLAUDE.md, which has cost
 * this project a fortnight twice: a policy says which rows a role may see
 * and a grant says whether the role may touch the table at all.
 *
 * Reading is open to a signed-out visitor, because a flick's link is a
 * link somebody sends a friend.
 */
grant select on public.flicks to anon, authenticated;
grant select on public.flick_items to anon, authenticated;

alter table public.flicks enable row level security;
alter table public.flick_items enable row level security;

drop policy if exists flicks_read on public.flicks;
create policy flicks_read on public.flicks for select
  using (not is_removed or owner_id = auth.uid());

drop policy if exists flick_items_read on public.flick_items;
create policy flick_items_read on public.flick_items for select using (true);

/* Nothing writes either from a client. Both go through the functions. */

comment on table public.flicks is
  'A post in the Flicks feed: one clip, or up to ten pictures with a track.';

/* -------------------------------------------------------------- making one */

create or replace function public.publish_flick(
  caption text default null,
  audio uuid default null,
  clip uuid default null,
  shots uuid[] default null)
returns uuid
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        made uuid;
        how_many int := coalesce(array_length(shots, 1), 0);
        at int := 0;
        one uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if (clip is null) = (how_many = 0) then
    raise exception 'A flick is one clip, or some pictures. Not both, not neither.';
  end if;

  if how_many > 10 then
    raise exception 'Ten pictures at most in one flick.';
  end if;

  if clip is not null and audio is not null then
    raise exception 'A clip already has its own sound.';
  end if;

  /*
   * Yours, and only yours. Checked here rather than left to the foreign
   * key, which happily accepts somebody else's clip: publishing a
   * stranger's private screenshot to the front page is the one thing
   * this function must not let happen.
   */
  if clip is not null and not exists (
    select 1 from public.clips c
     where c.id = clip and c.owner_id = me and not c.is_removed
  ) then
    raise exception 'That clip is not yours.';
  end if;

  if how_many > 0 then
    if exists (
      select 1 from unnest(shots) as want(id)
       where not exists (
         select 1 from public.screenshots s
          where s.id = want.id and s.owner_id = me and not s.is_removed
       )
    ) then
      raise exception 'One of those pictures is not yours.';
    end if;
  end if;

  /*
   * The track has to be a real one that everybody can hear. A private
   * upload would play for its owner and be silence for everybody else,
   * which is worse than no music: the person posting would never see it
   * fail.
   */
  if audio is not null and not exists (
    select 1 from public.assets a
     where a.id = audio and a.kind = 'audio'
       and a.is_public and a.status = 'approved'
  ) then
    raise exception 'Pick a track from the marketplace.';
  end if;

  insert into public.flicks (owner_id, caption, audio_id)
  values (me, nullif(btrim(caption), ''), audio)
  returning id into made;

  if clip is not null then
    insert into public.flick_items (flick_id, ordinal, kind, clip_id)
    values (made, 0, 'clip', clip);
  else
    foreach one in array shots loop
      insert into public.flick_items (flick_id, ordinal, kind, shot_id)
      values (made, at, 'shot', one);
      at := at + 1;
    end loop;
  end if;

  return made;
end
$$;

grant execute on function public.publish_flick(text, uuid, uuid, uuid[]) to authenticated;

/*
 * Taking one down. The owner, for good.
 *
 * The pictures are untouched and go back to being private, because the
 * flick was the door and nothing was copied. That is the whole argument
 * for referencing rather than copying, and it is why this is a delete
 * and not a flag.
 */
create or replace function public.drop_flick(which uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        gone uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  delete from public.flicks
   where id = which and owner_id = me
   returning id into gone;

  if gone is null then raise exception 'That is not yours to take down.'; end if;
end
$$;

grant execute on function public.drop_flick(uuid) to authenticated;

/* ----------------------------------------------------------------- reading */

/*
 * One row shape for the feed, the owner's list and a single flick, so a
 * card drawn in one place is reading the same columns in the others.
 *
 * The items come back as JSON rather than as a second query the client
 * stitches: a flick is its pictures, and handing back a flick without
 * them is handing back half a row that every caller then has to finish.
 *
 * The bucket is named in each item. A clip and a picture live in two
 * different public buckets and nothing should be guessing from an
 * extension which one it is - the same decision `Media` already made.
 */
/*
 * Dropped first, not replaced. `create or replace` cannot change a
 * function's OUT parameters - "cannot change return type of existing
 * function" - and this one's row shape is the thing most likely to gain
 * a column later. Replacing in place would fail on the day it matters.
 */
drop function if exists public.flick_rows(uuid[], uuid, uuid[], int);

create or replace function public.flick_rows(
  ids uuid[] default null,
  owner uuid default null,
  seen uuid[] default '{}',
  how_many int default 8)
returns table (
  id uuid, content_id bigint, caption text, created_at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  audio_id uuid, audio_name text, audio_path text, audio_content_id bigint,
  audio_maker text, items jsonb, faces jsonb, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select f.id, f.content_id, f.caption, f.created_at,
         f.owner_id, p.username, p.display_name, p.avatar_url,
         /*
          * The track, but only while it is still approved and public. A
          * takedown silences every flick carrying it the moment it lands,
          * with nothing to go back and rewrite.
          */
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
                      'world_id', coalesce(cw.id, sw.id)
                    ) order by i.ordinal)
             from public.flick_items i
             left join public.clips c on c.id = i.clip_id and not c.is_removed
             left join public.screenshots s on s.id = i.shot_id and not s.is_removed
             left join public.worlds cw on cw.id = c.world_id
             left join public.worlds sw on sw.id = s.world_id
            where i.flick_id = f.id
              and coalesce(c.path, s.path) is not null
         ), '[]'::jsonb),
         /*
          * The reactions, counted here rather than asked for once per
          * flick by the feed. A column of eight flicks each asking about
          * its own faces is eight round trips to draw one screen, and
          * the wall already learned that lesson.
          */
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
         f.owner_id = auth.uid()
    from public.flicks f
    join public.profiles p on p.id = f.owner_id
    left join public.assets a
      on a.id = f.audio_id and a.is_public and a.status = 'approved'
    left join public.profiles ap on ap.id = a.creator_id
   where not f.is_removed
     and (ids is null or f.id = any (ids))
     and (owner is null or f.owner_id = owner)
     and (ids is not null or not (f.id = any (coalesce(seen, '{}'))))
     /*
      * A flick whose every picture has been deleted is not a flick any
      * more. It is filtered rather than cleaned up on a schedule,
      * because the feed is the only place it would have been seen.
      */
     and exists (
       select 1 from public.flick_items i
        left join public.clips c on c.id = i.clip_id and not c.is_removed
        left join public.screenshots s on s.id = i.shot_id and not s.is_removed
       where i.flick_id = f.id and coalesce(c.path, s.path) is not null
     )
   /*
    * Newest first when somebody asked for a particular one or for a
    * person's lot; shuffled for the feed.
    *
    * Shuffled rather than sorted by anything, and the same argument as
    * the sticker feed: a platform this age has no numbers to rank by
    * honestly, and "most watched first" means a flick posted today is
    * never watched. `docs/vision.md` - no fake numbers.
    */
   order by case when ids is null and owner is null then random() end,
            f.created_at desc
   limit greatest(1, least(coalesce(how_many, 8), 30))
$$;

grant execute on function public.flick_rows(uuid[], uuid, uuid[], int) to anon, authenticated;

/* ------------------------------------------------- a track to put under one */

/*
 * What a person may choose from: the approved, public audio on the
 * marketplace.
 *
 * A search box over somebody else's work, which is why it is a function
 * and not a view the client filters - the ceiling and the "public and
 * approved" test are the server's to keep.
 */
create or replace function public.flick_audio(search text default null, how_many int default 60)
returns table (
  id uuid, content_id bigint, name text, file_path text, seconds int,
  maker_username text, maker_display_name text, price int)
language sql stable security definer
set search_path = public, extensions as $$
  select a.id, a.content_id, a.name, a.file_path, 0,
         p.username, p.display_name, coalesce(a.price, 0)
    from public.assets a
    join public.profiles p on p.id = a.creator_id
   where a.kind = 'audio' and a.is_public and a.status = 'approved'
     and (search is null or btrim(search) = ''
          or a.name ilike '%' || btrim(search) || '%'
          or p.username ilike '%' || btrim(search) || '%')
   order by a.download_count desc nulls last, a.created_at desc
   limit greatest(1, least(coalesce(how_many, 60), 120))
$$;

grant execute on function public.flick_audio(text, int) to authenticated;

/* ------------------------------------------------------------- reactions */

/*
 * A flick can be reacted to, the same way a wall post can.
 *
 * Rebased on 0386, which is the last version of this constraint. Copying
 * an older list is how `outfit` went missing from one of the two
 * moderation tables and nobody could act on a report for a fortnight.
 */
alter table public.reactions drop constraint if exists reactions_target_type_check;
alter table public.reactions add constraint reactions_target_type_check
  check (target_type in ('post', 'world', 'clip', 'wall_post', 'flick'));

commit;
