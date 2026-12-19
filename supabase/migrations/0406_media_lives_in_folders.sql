/*
 * Folders in the Library, and a folder your Brixback lands in.
 *
 * Staw: "make it so theres a possibility to save your brixback images
 * into your kobblon gallery media stuff but into a folder called
 * brixbacks and also make it so u can create & edit & delete folders
 * (except the ones automatically created like brixbacks)".
 *
 * So: a folder belongs to one account, a clip or a picture may sit in
 * one of them, and a folder the platform made for a reason - Brixbacks
 * today, whatever comes next later - is marked `auto` and cannot be
 * renamed or thrown away. Its contents still can be, because the
 * pictures in it are the person's own.
 *
 * Trap four, every time: the table gets its grants in this same file.
 * A policy with no grant is a table nobody can reach that looks
 * carefully protected.
 */
begin;

create table if not exists public.media_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  /* Made by the platform, for a reason. Cannot be renamed or removed. */
  auto boolean not null default false,
  created_at timestamptz not null default now()
);

/* Two folders with the same name in one Library is a person wondering
   which one they just saved into. Case does not make them different. */
create unique index if not exists media_folders_one_name
  on public.media_folders (owner_id, lower(name));
create index if not exists media_folders_mine
  on public.media_folders (owner_id, created_at desc);

alter table public.media_folders enable row level security;

drop policy if exists media_folders_read on public.media_folders;
create policy media_folders_read on public.media_folders for select
  using (owner_id = auth.uid());

grant select on public.media_folders to authenticated;

/* Writing goes through the functions below and nowhere else: they are
   where the rules about `auto` live, and a policy cannot hold a rule
   like "this one may not be renamed" without repeating it. */

alter table public.screenshots
  add column if not exists folder_id uuid references public.media_folders(id) on delete set null;
alter table public.clips
  add column if not exists folder_id uuid references public.media_folders(id) on delete set null;

create index if not exists screenshots_in_folder on public.screenshots (folder_id);
create index if not exists clips_in_folder on public.clips (folder_id);

-- ------------------------------------------------------------ reading

/** Your folders, each with how much is in it. */
create or replace function public.my_media_folders()
returns table (id uuid, name text, auto boolean, created_at timestamptz, items bigint)
language sql stable security definer set search_path = public, extensions as $$
  select f.id, f.name, f.auto, f.created_at,
         (select count(*) from public.screenshots s
           where s.folder_id = f.id and not s.is_removed)
       + (select count(*) from public.clips c
           where c.folder_id = f.id and not c.is_removed) as items
    from public.media_folders f
   where f.owner_id = auth.uid()
   order by f.auto desc, lower(f.name);
$$;

-- ------------------------------------------------------------ writing

/** A new one of your own. Never `auto`: only the platform makes those. */
create or replace function public.make_media_folder(folder_name text)
returns public.media_folders
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  clean text := btrim(coalesce(folder_name, ''));
  made public.media_folders;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if clean = '' then raise exception 'Give the folder a name.'; end if;
  if length(clean) > 40 then raise exception 'That name is too long.'; end if;
  if (select count(*) from public.media_folders where owner_id = me) >= 40 then
    raise exception 'That is as many folders as one Library can hold.';
  end if;
  if exists (select 1 from public.media_folders
              where owner_id = me and lower(name) = lower(clean)) then
    raise exception 'You already have a folder called that.';
  end if;

  insert into public.media_folders (owner_id, name, auto)
  values (me, clean, false)
  returning * into made;
  return made;
end;
$$;

/** Rename one of yours. Not one the platform made. */
create or replace function public.rename_media_folder(which uuid, folder_name text)
returns public.media_folders
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  clean text := btrim(coalesce(folder_name, ''));
  row public.media_folders;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if clean = '' then raise exception 'Give the folder a name.'; end if;
  if length(clean) > 40 then raise exception 'That name is too long.'; end if;

  select * into row from public.media_folders where id = which and owner_id = me;
  if row.id is null then raise exception 'That folder is not yours.'; end if;
  if row.auto then raise exception 'That folder is made for you. It keeps its name.'; end if;

  if exists (select 1 from public.media_folders
              where owner_id = me and lower(name) = lower(clean) and id <> which) then
    raise exception 'You already have a folder called that.';
  end if;

  update public.media_folders set name = clean where id = which returning * into row;
  return row;
end;
$$;

/**
 * Throw one away. Not one the platform made.
 *
 * What was in it is not touched: the rows go back to no folder, which
 * is what the `on delete set null` on both columns does. Deleting a
 * folder is not deleting pictures, and somebody tidying up should not
 * find that out afterwards.
 */
create or replace function public.remove_media_folder(which uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  row public.media_folders;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select * into row from public.media_folders where id = which and owner_id = me;
  if row.id is null then raise exception 'That folder is not yours.'; end if;
  if row.auto then raise exception 'That folder is made for you. It stays.'; end if;
  delete from public.media_folders where id = which;
end;
$$;

/** Put one piece of media in a folder, or take it out with `null`. */
create or replace function public.put_media_in_folder(kind text, which uuid, folder uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  touched int := 0;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if kind not in ('clip', 'shot') then raise exception 'There is no such kind.'; end if;

  if folder is not null and not exists (
    select 1 from public.media_folders where id = folder and owner_id = me
  ) then
    raise exception 'That folder is not yours.';
  end if;

  if kind = 'clip' then
    update public.clips set folder_id = folder
     where id = which and owner_id = me and not is_removed;
  else
    update public.screenshots set folder_id = folder
     where id = which and owner_id = me and not is_removed;
  end if;

  get diagnostics touched = row_count;
  if touched = 0 then raise exception 'That is not yours.'; end if;
end;
$$;

/**
 * The folder the platform keeps for a named thing, made the first time
 * it is asked for.
 *
 * One function rather than one per feature, because the next thing
 * that wants a folder of its own should not need a migration. The name
 * is checked against a list here: an account cannot ask for an `auto`
 * folder called anything it likes, which would be a way round the rule
 * that an `auto` folder cannot be renamed or removed.
 */
create or replace function public.kept_media_folder(folder_name text)
returns public.media_folders
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  clean text := btrim(coalesce(folder_name, ''));
  row public.media_folders;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if clean not in ('Brixbacks') then
    raise exception 'There is no folder like that.';
  end if;

  select * into row from public.media_folders
   where owner_id = me and lower(name) = lower(clean);

  if row.id is null then
    insert into public.media_folders (owner_id, name, auto)
    values (me, clean, true)
    returning * into row;
  elsif not row.auto then
    /* They got there first with a folder of the same name. It becomes
       the kept one rather than a second folder appearing beside it
       with the same name on it. */
    update public.media_folders set auto = true where id = row.id returning * into row;
  end if;

  return row;
end;
$$;

-- ------------------------- my_media again, carrying the folder it is in

drop function if exists public.my_media(int);
create or replace function public.my_media(limit_count int default 96)
returns table (
  kind text, id uuid, content_id bigint, bucket text,
  title text, path text, poster_path text, seconds integer,
  mine_only boolean, off_world boolean, view_count bigint, at timestamptz,
  owner_id uuid, owner_username text, owner_display_name text, owner_avatar_url text,
  world_id uuid, world_name text, world_slug text, world_content_id bigint,
  privacy text, crop jsonb, folder_id uuid, folder_name text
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
           c.privacy, c.crop, c.folder_id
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
           case when s.is_public then 'everyone' else 'nobody' end, s.crop, s.folder_id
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
         b.privacy, b.crop, b.folder_id, f.name as folder_name
    from pile b
    left join public.media_folders f on f.id = b.folder_id
   order by b.at desc
   limit least(greatest(coalesce(limit_count, 96), 1), 200);
$$;

revoke execute on function public.my_media_folders from public;
revoke execute on function public.make_media_folder from public;
revoke execute on function public.rename_media_folder from public;
revoke execute on function public.remove_media_folder from public;
revoke execute on function public.put_media_in_folder from public;
revoke execute on function public.kept_media_folder from public;
revoke execute on function public.my_media from public;

grant execute on function public.my_media_folders to authenticated;
grant execute on function public.make_media_folder to authenticated;
grant execute on function public.rename_media_folder to authenticated;
grant execute on function public.remove_media_folder to authenticated;
grant execute on function public.put_media_in_folder to authenticated;
grant execute on function public.kept_media_folder to authenticated;
grant execute on function public.my_media to authenticated;

commit;
