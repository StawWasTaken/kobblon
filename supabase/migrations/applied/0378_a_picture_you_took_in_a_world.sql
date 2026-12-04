begin;

/*
 * Screenshots.
 *
 * Staw: "when u take screens in a world then publish the screen then it
 * appears into a media category of the world itselff, but you can see all
 * of your private/public screens into the library page".
 *
 * So a picture has two lives. It is yours the moment it is taken - kept,
 * listed in your Library, nobody else's business. Publishing it is a
 * separate press, and that press is what puts it on the World's page.
 *
 * Who may publish one onto a World: whoever took it there. That is the
 * Roblox arrangement and the only one that is honest about whose picture it
 * is - a World owner curating the whole pile would mean somebody else
 * deciding whether your own screenshot exists. What the World's owner gets
 * instead is a hook: they can take a picture off *their* World's page
 * without touching the author's copy, which stays published everywhere else
 * it is shown.
 *
 * The taking is the Launcher's half and none of it is here. This is where
 * one lands: a bucket, a row, who may see it, and the places it is asked
 * for. Nothing on the website pretends to take a screenshot of a World the
 * browser is not running.
 */

-- ------------------------------------------------------------- the files

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'screens', 'screens', true, 33554432,
  array['image/png', 'image/jpeg', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

/*
 * The bucket is public and the row is the door, exactly as clips do it: an
 * unpublished picture sits at an unguessable path and nothing lists it but
 * its owner. A signed address that dies in an hour is no good for a picture
 * somebody is about to send a friend.
 *
 * Writing is your own folder only, so a picture can never be put against
 * somebody else's name. `storage.objects.name` is spelled in full here on
 * purpose - the fifth trap in CLAUDE.md is an unqualified `name` resolving
 * to some other table's column inside a subquery.
 */
drop policy if exists screens_read on storage.objects;
create policy screens_read on storage.objects for select
  using (bucket_id = 'screens');

drop policy if exists screens_write on storage.objects;
create policy screens_write on storage.objects for insert to authenticated
  with check (
    bucket_id = 'screens'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

drop policy if exists screens_replace on storage.objects;
create policy screens_replace on storage.objects for update to authenticated
  using (
    bucket_id = 'screens'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

drop policy if exists screens_remove on storage.objects;
create policy screens_remove on storage.objects for delete to authenticated
  using (
    bucket_id = 'screens'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

-- ------------------------------------------------------------- the row

create table if not exists public.screenshots (
  id uuid primary key default gen_random_uuid(),
  /* The number in its link, off the same sequence as everything else that
     has a page. */
  content_id bigint not null default nextval('public.content_id_seq'),
  owner_id uuid not null references public.profiles on delete cascade,
  /* Where it was taken. Null means that World is gone, not that the
     picture is. */
  world_id uuid references public.worlds on delete set null,
  caption text check (char_length(caption) between 1 and 160),
  /* In the screens bucket, under the owner's own folder. */
  path text not null,
  /*
   * Private until published. The opposite default from a clip, and
   * deliberately: a clip is recorded because somebody wants it seen, a
   * screenshot is taken by the hundred and most of them are nobody's
   * business.
   */
  is_public boolean not null default false,
  published_at timestamptz,
  /*
   * The World owner's hook. Set when they take it off their World's page;
   * the picture stays published and keeps its place in its owner's Library
   * and on their profile.
   */
  off_world boolean not null default false,
  view_count bigint not null default 0,
  is_removed boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists screenshots_content_idx on public.screenshots (content_id);
create index if not exists screenshots_owner_idx on public.screenshots (owner_id, created_at desc);
create index if not exists screenshots_world_idx on public.screenshots (world_id, published_at desc)
  where is_public and not off_world and not is_removed;

/*
 * Grants in the same file as the table. A policy decides which rows a role
 * may see; a grant decides whether the role may touch the table at all,
 * and a new table has no grants.
 *
 * Select only. Every write goes through the functions below, so the path a
 * row carries is always one the caller was allowed to write to.
 */
alter table public.screenshots enable row level security;
grant select on public.screenshots to anon, authenticated;

drop policy if exists screenshots_readable on public.screenshots;
create policy screenshots_readable on public.screenshots for select
  using (
    not is_removed
    and (owner_id = auth.uid() or is_public)
  );

-- -------------------------------------------------- making and unmaking

/**
 * Record a screenshot that has already been uploaded.
 *
 * The Launcher puts the file in the screens bucket under its own folder -
 * the storage policy is what allows that and nothing else - and then says
 * so here. The path is checked against the caller's own folder again,
 * because a path is a string somebody sent us.
 *
 * `publish` is offered so the Launcher can do both in one call when
 * somebody presses Share rather than Keep. It defaults to false: a picture
 * is private unless the person said otherwise.
 */
create or replace function public.keep_screenshot(
  world uuid,
  file text,
  caption text default null,
  publish boolean default false
)
returns public.screenshots
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  made public.screenshots;
  shared boolean := coalesce(publish, false);
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if not public.may_play(me) then
    raise exception 'This account cannot post right now.';
  end if;
  if file is null or (storage.foldername(file))[1] is distinct from me::text then
    raise exception 'That file is not yours.';
  end if;

  insert into public.screenshots (owner_id, world_id, path, caption, is_public, published_at)
  values (me, world, file, nullif(btrim(coalesce(caption, '')), ''),
          shared, case when shared then now() end)
  returning * into made;

  return made;
end;
$$;

/**
 * Publish one onto its World's page, or take it back.
 *
 * Taking it back does not clear `off_world`: if the World's owner had
 * already said no to it, publishing it again does not undo that decision.
 */
create or replace function public.publish_screenshot(which uuid, shared boolean default true)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if shared and not public.may_play(me) then
    raise exception 'This account cannot post right now.';
  end if;

  update public.screenshots
     set is_public = shared,
         published_at = case when shared then coalesce(published_at, now()) else published_at end
   where id = which and owner_id = me and not is_removed;
  if not found then raise exception 'That is not yours.'; end if;
end;
$$;

/** Say something about it, or stop saying it. */
create or replace function public.caption_screenshot(which uuid, words text)
returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  update public.screenshots
     set caption = nullif(btrim(coalesce(words, '')), '')
   where id = which and owner_id = auth.uid() and not is_removed;
  if not found then raise exception 'That is not yours.'; end if;
end;
$$;

/** Take one down. The owner, or staff. */
create or replace function public.remove_screenshot(which uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  owner uuid;
begin
  select owner_id into owner from public.screenshots where id = which;
  if owner is null then raise exception 'No such screenshot.'; end if;
  if owner is distinct from me and not public.is_admin() then
    raise exception 'That is not yours.';
  end if;

  update public.screenshots set is_removed = true where id = which;
end;
$$;

/**
 * The World owner's hook: off my World's page, please.
 *
 * It does not unpublish and it does not delete. The picture is still the
 * author's, still in their Library, still on their profile - it simply
 * stops being shown on this World. Staff may do it too, for a picture
 * nobody should be looking at on a World page.
 */
create or replace function public.screenshot_off_world(which uuid, hidden boolean default true)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  keeper uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  select w.owner_id into keeper
    from public.screenshots s
    join public.worlds w on w.id = s.world_id
   where s.id = which;
  if keeper is null then raise exception 'No such screenshot.'; end if;
  if keeper is distinct from me and not public.is_admin() then
    raise exception 'That World is not yours.';
  end if;

  update public.screenshots set off_world = hidden where id = which;
end;
$$;

/** Somebody looked at it. */
create or replace function public.saw_screenshot(which uuid)
returns void
language sql security definer set search_path = public, extensions as $$
  update public.screenshots set view_count = view_count + 1
   where id = which and not is_removed and is_public;
$$;

-- ---------------------------------------------------------- asking for them

/*
 * One shape for every list of screenshots, so the website has one card to
 * draw.
 *
 * Each of these is `security definer` and does its own deciding, because a
 * definer function does not see the table's policy: who may see what is
 * spelled out in the `where` of every one of them.
 */

/**
 * Yours, the lot of them - published and not. This is the Library's list,
 * and the only one that shows a picture nobody else can see.
 */
create or replace function public.my_screenshots(limit_count int default 48)
returns table (
  id uuid, content_id bigint, caption text, path text,
  is_public boolean, off_world boolean, view_count bigint,
  published_at timestamptz, created_at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.content_id, s.caption, s.path,
         s.is_public, s.off_world, s.view_count,
         s.published_at, s.created_at,
         p.id, p.username, p.display_name, p.avatar_url,
         w.id, w.name, w.slug, w.content_id
    from public.screenshots s
    join public.profiles p on p.id = s.owner_id
    left join public.worlds w on w.id = s.world_id
   where s.owner_id = auth.uid()
     and auth.uid() is not null
     and not s.is_removed
   order by s.created_at desc
   limit least(greatest(limit_count, 1), 200);
$$;

/** Somebody else's, which means the published ones only. */
create or replace function public.screenshots_of(target uuid, limit_count int default 12)
returns table (
  id uuid, content_id bigint, caption text, path text,
  is_public boolean, off_world boolean, view_count bigint,
  published_at timestamptz, created_at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.content_id, s.caption, s.path,
         s.is_public, s.off_world, s.view_count,
         s.published_at, s.created_at,
         p.id, p.username, p.display_name, p.avatar_url,
         w.id, w.name, w.slug, w.content_id
    from public.screenshots s
    join public.profiles p on p.id = s.owner_id
    left join public.worlds w on w.id = s.world_id
   where s.owner_id = target
     and not s.is_removed
     and (s.is_public or s.owner_id = auth.uid())
   order by coalesce(s.published_at, s.created_at) desc
   limit least(greatest(limit_count, 1), 50);
$$;

/**
 * The pictures taken in one World - its media, made by the people in it.
 *
 * Published, not taken off by the World's owner, and not by somebody who
 * has been suspended since.
 */
create or replace function public.screenshots_in_world(wanted uuid, limit_count int default 12)
returns table (
  id uuid, content_id bigint, caption text, path text,
  is_public boolean, off_world boolean, view_count bigint,
  published_at timestamptz, created_at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.content_id, s.caption, s.path,
         s.is_public, s.off_world, s.view_count,
         s.published_at, s.created_at,
         p.id, p.username, p.display_name, p.avatar_url,
         w.id, w.name, w.slug, w.content_id
    from public.screenshots s
    join public.profiles p on p.id = s.owner_id
    join public.worlds w on w.id = s.world_id
   where s.world_id = wanted
     and s.is_public
     and not s.off_world
     and not s.is_removed
     and not p.is_suspended
   order by coalesce(s.published_at, s.created_at) desc
   limit least(greatest(limit_count, 1), 50);
$$;

/** One by the number in its link. */
create or replace function public.screenshot_by_number(wanted bigint)
returns table (
  id uuid, content_id bigint, caption text, path text,
  is_public boolean, off_world boolean, view_count bigint,
  published_at timestamptz, created_at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint
)
language sql stable security definer set search_path = public, extensions as $$
  select s.id, s.content_id, s.caption, s.path,
         s.is_public, s.off_world, s.view_count,
         s.published_at, s.created_at,
         p.id, p.username, p.display_name, p.avatar_url,
         w.id, w.name, w.slug, w.content_id
    from public.screenshots s
    join public.profiles p on p.id = s.owner_id
    left join public.worlds w on w.id = s.world_id
   where s.content_id = wanted
     and not s.is_removed
     and (s.is_public or s.owner_id = auth.uid());
$$;

/*
 * Postgres grants EXECUTE to PUBLIC on a new function by default, so a
 * grant to `authenticated` alone leaves `anon` able to call it. Every one
 * of these refuses a null `auth.uid()` on its own, but a definer function
 * that writes should not be reachable by a role that can never be allowed
 * to - so the default is taken away first and handed back by name.
 */
revoke execute on function public.keep_screenshot from public;
revoke execute on function public.publish_screenshot from public;
revoke execute on function public.caption_screenshot from public;
revoke execute on function public.remove_screenshot from public;
revoke execute on function public.screenshot_off_world from public;
revoke execute on function public.my_screenshots from public;

grant execute on function public.keep_screenshot to authenticated;
grant execute on function public.publish_screenshot to authenticated;
grant execute on function public.caption_screenshot to authenticated;
grant execute on function public.remove_screenshot to authenticated;
grant execute on function public.screenshot_off_world to authenticated;
grant execute on function public.saw_screenshot to anon, authenticated;
grant execute on function public.my_screenshots to authenticated;
grant execute on function public.screenshots_of to anon, authenticated;
grant execute on function public.screenshots_in_world to anon, authenticated;
grant execute on function public.screenshot_by_number to anon, authenticated;

commit;
