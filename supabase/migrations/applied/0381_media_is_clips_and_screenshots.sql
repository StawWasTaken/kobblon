begin;

/*
 * Media: one word for the clips and the screenshots.
 *
 * Staw: "for pictures make it so actually its called media and its clips &
 * screenshots from the launcher ... and also even if u change devices or
 * its not the same account then your clips ALWAYS stay with ur account".
 *
 * Both halves already exist - `public.clips` (0361) and
 * `public.screenshots` (0378) - and neither is changed here. Two tables is
 * right: a clip has a length, a poster frame and a privacy of its own; a
 * picture has a caption and a published flag. Folding them into one table
 * would mean a row where half the columns are always null, and a check
 * constraint explaining which half.
 *
 * What was missing is a single *list*. A page that wants "the media of this
 * World" had to ask twice, interleave two orderings by hand, and draw two
 * components; and the Library had a Pictures shelf that quietly did not
 * contain the clips the same Launcher made. So this migration adds three
 * read functions, each returning one shape with a `kind` column, and
 * nothing else.
 *
 * On the account question: there is nothing to fix. Both tables key on
 * `owner_id` - an account - and both buckets are written under
 * `auth.uid()`'s own folder, so a clip has never belonged to a device and
 * cannot be made to. Changing machines, reinstalling the Launcher, signing
 * out and back in: the rows are where they were. The one thing that would
 * break it is the Launcher keeping media locally and only uploading some of
 * it, which is the applications' half and is said plainly in this round's
 * handoff.
 *
 * The shape, and why it is this shape:
 *
 *   kind         'clip' or 'shot'. The caller draws a play badge or not.
 *   bucket       which bucket `path` is in, so one address function works
 *                for both. Returned rather than inferred from `kind`,
 *                because inferring it is the sort of rule that is correct
 *                until a third kind arrives.
 *   title        a clip's title or a picture's caption. Both are the one
 *                line of words a person typed about it; neither is
 *                required.
 *   poster_path  the still for a clip. Null for a picture, whose own path
 *                is its still.
 *   seconds      0 for a picture.
 *   mine_only    true for a picture of yours you have not published. The
 *                Library needs to say so; no other list can return one.
 *   off_world    a published picture the World's owner took off their page.
 *                Always false for a clip - a World owner has no such
 *                control over clips, and pretending otherwise in this
 *                column would be a control implying something the runtime
 *                does not do.
 *   at           when it goes in the list: a picture's publication if it
 *                has one, otherwise when it was taken.
 *
 * Every one of these is `security definer`, so none of them sees either
 * table's policy, and the privacy of each half is spelled out in its own
 * `where` - the same words as the per-kind functions in 0361 and 0378.
 */

-- ------------------------------------------------ the media of one World

/**
 * What people have kept out of one World: its trailer, made by the people
 * who were in it.
 *
 * Published pictures that the World's owner has not taken off, and clips
 * everyone may see. A friends-only clip is not in here even for the friend
 * who could see it elsewhere: this is a public page about a World, and a
 * list whose contents depend on who is reading cannot be counted in a tab.
 */
create or replace function public.media_in_world(wanted uuid, limit_count int default 24)
returns table (
  kind text, id uuid, content_id bigint, bucket text,
  title text, path text, poster_path text, seconds integer,
  mine_only boolean, off_world boolean, view_count bigint, at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint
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
           w.content_id as world_content_id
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
           w.id, w.name, w.slug, w.content_id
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
         b.world_id, b.world_name, b.world_slug, b.world_content_id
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
  privacy text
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
           c.privacy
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
           case when s.is_public then 'everyone' else 'nobody' end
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
         b.privacy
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
  world_id uuid, world_name text, world_slug text, world_content_id bigint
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
           w.content_id as world_content_id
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
           w.id, w.name, w.slug, w.content_id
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
         b.world_id, b.world_name, b.world_slug, b.world_content_id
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

commit;
