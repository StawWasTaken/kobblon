begin;

/*
 * A sticker anybody can make, and anybody can keep.
 *
 * Staw: stickers that "anyone can make one (library image, upload, Creator
 * Hub thing, creator marketplace), anyone can save one they see,
 * favourites per account, Plunk's lot as a category".
 *
 * ------------------------------------------------------------------ the token
 *
 * 0316 settled the hard part and nothing here reopens it: **a sticker
 * travels as a name, never as an address**, because the Launcher resolves
 * its pictures through `app://kobblon/...` and the website resolves the
 * same picture from a path. A made sticker obeys the same rule, and its
 * name is its own id - `:3f2a…:` - which already matches the token the
 * two sides have been parsing since 0316, letters, digits and hyphens.
 * So no parser changes on either side. A uuid is a legal token.
 *
 * Why an id and not a word somebody chooses: a word has to be unique
 * across the platform, and the first person to make a sticker takes
 * `:cat:` for ever. A label is what people read, an id is what the message
 * carries, and neither has to do the other's job.
 *
 * ------------------------------------------------------------- the picture
 *
 * One file per sticker, in the public `stickers` bucket, under the maker's
 * own folder - **a copy, always, whatever it was made from.**
 *
 * That is the decision worth writing down. Three of the four sources Staw
 * named are not public: a Library picture may be unpublished, and an asset
 * lives in a private bucket behind a signed address that dies in an hour.
 * Pointing a sticker at the original would either leak a private row to
 * whoever the sticker was sent to, or show a broken frame an hour later.
 * So the client cuts a 512 square, uploads that, and the row points at the
 * copy. The source is kept as words for credit and for a moderator, not as
 * a dependency.
 *
 * It also means a sticker outlives the thing it was made from, which is
 * what a person sending one expects: deleting a screenshot should not
 * blank out a message somebody sent in March.
 */

set search_path = public, extensions;

/* --------------------------------------------------------------- the bucket */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'stickers', 'stickers', true, 2097152,
  array['image/webp', 'image/png']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

/*
 * Public to read, your own folder to write.
 *
 * `storage.objects.name` is spelled in full. The fifth trap in CLAUDE.md
 * is an unqualified `name` inside a subquery resolving to some other
 * table's column, which stopped every World picture upload for a year;
 * there is no subquery here and there is not going to be one.
 */
drop policy if exists stickers_read on storage.objects;
create policy stickers_read on storage.objects for select
  using (bucket_id = 'stickers');

drop policy if exists stickers_write on storage.objects;
create policy stickers_write on storage.objects for insert to authenticated
  with check (
    bucket_id = 'stickers'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

drop policy if exists stickers_remove on storage.objects;
create policy stickers_remove on storage.objects for delete to authenticated
  using (
    bucket_id = 'stickers'
    and (storage.foldername(storage.objects.name))[1] = auth.uid()::text
  );

/* ------------------------------------------------------------------ the row */

create table if not exists public.stickers (
  /* The id is the token. See the note at the top. */
  id uuid primary key default gen_random_uuid(),

  maker_id uuid not null references public.profiles on delete cascade,

  /** What it is called in a picker, and the word a search matches. */
  label text not null check (length(btrim(label)) between 1 and 40),

  /** In the `stickers` bucket, under the maker's folder. A 512 square. */
  path text not null check (path ~ '^[0-9a-f-]+/[A-Za-z0-9._-]+$'),

  /*
   * What it was made from, for credit and for a moderator reading a
   * report. Words, not a foreign key: the sticker is a copy and must not
   * die with its source.
   */
  source text not null default 'upload'
    check (source in ('upload', 'library', 'thing', 'market')),
  /** The number or name of that source, as a person would read it. */
  source_ref text check (length(source_ref) between 1 and 80),

  /** How many people have kept it. Maintained by the two functions below. */
  saves int not null default 0 check (saves >= 0),

  /** A moderator took it down. The row stays so the token still resolves
      to nothing rather than to a picture. */
  taken_down boolean not null default false,

  made_at timestamptz not null default now()
);

create index if not exists stickers_maker on public.stickers (maker_id, made_at desc);
create index if not exists stickers_kept on public.stickers (saves desc, made_at desc)
  where not taken_down;

/* ----------------------------------------------------------- keeping one */

create table if not exists public.sticker_saves (
  sticker_id uuid not null references public.stickers on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now(),
  primary key (sticker_id, user_id)
);

create index if not exists sticker_saves_by_person on public.sticker_saves (user_id, at desc);

/*
 * Grants beside the tables, both of them. Fourth trap again: `starting_kit`
 * said "anybody may read this" for a fortnight while nobody could.
 *
 * Reading is open, including to a signed-out visitor, because a sticker in
 * a wall post has to draw for somebody who is not signed in. Writing goes
 * through the functions below and nothing else: a client that could
 * `insert` could set `saves` to nine thousand.
 */
grant select on public.stickers to anon, authenticated;
grant select on public.sticker_saves to authenticated;

alter table public.stickers enable row level security;
alter table public.sticker_saves enable row level security;

drop policy if exists stickers_read_rows on public.stickers;
create policy stickers_read_rows on public.stickers for select using (true);

drop policy if exists sticker_saves_read_mine on public.sticker_saves;
create policy sticker_saves_read_mine on public.sticker_saves for select
  to authenticated using (user_id = auth.uid());

comment on table public.stickers is
  'A sticker somebody made. Its id is the token a message carries.';

/* -------------------------------------------------------------- making one */

/*
 * The file is already up when this is called - the policy above let the
 * caller write their own folder and nothing else - and this is the row.
 *
 * The path is checked against the caller's folder all the same. The
 * storage policy stops somebody *writing* into another person's folder; it
 * does nothing to stop them claiming a path they never wrote, which would
 * put their name on somebody else's picture.
 */
create or replace function public.make_sticker(
  label text, path text, source text default 'upload', source_ref text default null)
returns uuid
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        made uuid;
        mine int;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if not public.in_beta('stickers') then
    raise exception 'Stickers are not open on this account yet.';
  end if;

  if path is null or path not like me::text || '/%' then
    raise exception 'That picture is not yours.';
  end if;

  if label is null or length(btrim(label)) = 0 then
    raise exception 'Give it a name.';
  end if;

  /* A ceiling, because the bucket is a bill. Generous enough that nobody
     making stickers ever meets it. */
  select count(*) into mine from public.stickers where maker_id = me;
  if mine >= 200 then
    raise exception 'You have 200 stickers already. Drop one first.';
  end if;

  insert into public.stickers (maker_id, label, path, source, source_ref)
  values (me, btrim(label), path, coalesce(source, 'upload'), nullif(btrim(source_ref), ''))
  returning id into made;

  return made;
end
$$;

grant execute on function public.make_sticker(text, text, text, text) to authenticated;

/*
 * Dropping one. The maker, or a moderator through `take_down`.
 *
 * A real delete, like `drop_owned_item` in 0385: a sticker nobody can see
 * and nobody can send is not a thing to keep a row for. The saves go with
 * it on the cascade, and messages that carried the token fall back to the
 * characters somebody typed, which is the same thing a retired Plunk does.
 */
create or replace function public.drop_sticker(which uuid)
returns text
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        gone text;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  delete from public.stickers
   where id = which and maker_id = me
   returning path into gone;

  if gone is null then raise exception 'That is not yours to drop.'; end if;
  return gone;
end
$$;

grant execute on function public.drop_sticker(uuid) to authenticated;

/* --------------------------------------------------------------- keeping one */

create or replace function public.save_sticker(which uuid)
returns int
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        now_at int;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if not exists (select 1 from public.stickers s where s.id = which and not s.taken_down) then
    raise exception 'That sticker is gone.';
  end if;

  insert into public.sticker_saves (sticker_id, user_id) values (which, me)
  on conflict (sticker_id, user_id) do nothing;

  /* Counted off the rows rather than nudged by one, so a double press
     cannot drift the number away from the truth. */
  update public.stickers s
     set saves = (select count(*) from public.sticker_saves k where k.sticker_id = which)
   where s.id = which
   returning s.saves into now_at;

  return now_at;
end
$$;

create or replace function public.unsave_sticker(which uuid)
returns int
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        now_at int;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  delete from public.sticker_saves where sticker_id = which and user_id = me;

  update public.stickers s
     set saves = (select count(*) from public.sticker_saves k where k.sticker_id = which)
   where s.id = which
   returning s.saves into now_at;

  return coalesce(now_at, 0);
end
$$;

grant execute on function public.save_sticker(uuid) to authenticated;
grant execute on function public.unsave_sticker(uuid) to authenticated;

/* ----------------------------------------------------------------- reading */

/*
 * One row shape for all four readers, so a card drawn in the feed and the
 * same card in a picker are reading the same columns.
 */
create or replace function public.sticker_rows(ids uuid[])
returns table (
  id uuid, label text, path text, saves int, made_at timestamptz,
  maker_id uuid, maker_username text, maker_display_name text,
  source text, source_ref text, kept boolean, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select s.id, s.label, s.path, s.saves, s.made_at,
         s.maker_id, p.username, p.display_name,
         s.source, s.source_ref,
         exists (select 1 from public.sticker_saves k
                  where k.sticker_id = s.id and k.user_id = auth.uid()),
         s.maker_id = auth.uid()
    from public.stickers s
    join public.profiles p on p.id = s.maker_id
   where s.id = any (ids)
     and not s.taken_down
$$;

/* Anon reads it: a sticker in a wall post draws for a signed-out visitor,
   and that is the lookup that turns a token into a picture. */
grant execute on function public.sticker_rows(uuid[]) to anon, authenticated;

/** Yours, newest first. */
create or replace function public.stickers_mine(how_many int default 200)
returns table (
  id uuid, label text, path text, saves int, made_at timestamptz,
  maker_id uuid, maker_username text, maker_display_name text,
  source text, source_ref text, kept boolean, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select s.id, s.label, s.path, s.saves, s.made_at,
         s.maker_id, p.username, p.display_name,
         s.source, s.source_ref,
         exists (select 1 from public.sticker_saves k
                  where k.sticker_id = s.id and k.user_id = auth.uid()),
         true
    from public.stickers s
    join public.profiles p on p.id = s.maker_id
   where s.maker_id = auth.uid()
     and not s.taken_down
   order by s.made_at desc
   limit greatest(1, least(coalesce(how_many, 200), 300))
$$;

/** The ones you kept, newest kept first. */
create or replace function public.stickers_kept(how_many int default 200)
returns table (
  id uuid, label text, path text, saves int, made_at timestamptz,
  maker_id uuid, maker_username text, maker_display_name text,
  source text, source_ref text, kept boolean, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select s.id, s.label, s.path, s.saves, s.made_at,
         s.maker_id, p.username, p.display_name,
         s.source, s.source_ref,
         true,
         s.maker_id = auth.uid()
    from public.sticker_saves k
    join public.stickers s on s.id = k.sticker_id
    join public.profiles p on p.id = s.maker_id
   where k.user_id = auth.uid()
     and not s.taken_down
   order by k.at desc
   limit greatest(1, least(coalesce(how_many, 200), 300))
$$;

grant execute on function public.stickers_mine(int) to authenticated;
grant execute on function public.stickers_kept(int) to authenticated;

/*
 * The feed: one at a time, somebody else's, shuffled.
 *
 * Staw wants it the way a short video app works, which means the order has
 * to keep producing something new rather than pinning the same five at the
 * top for a week. So: random among the ones this person has not been shown
 * yet, with the already-seen ids passed up by the client.
 *
 * Not "most saved first", which is what a popularity sort would be, and
 * which would mean a sticker made today is never seen by anybody and
 * therefore never saved. A platform that is a week old has no numbers to
 * sort by honestly - `docs/vision.md`, no fake numbers - and random is the
 * truthful order for a pile this size.
 *
 * Your own are not in it. You have them in Yours, and a feed that shows
 * you your own work is a feed with nothing to discover in it.
 */
create or replace function public.sticker_feed(seen uuid[] default '{}', how_many int default 12)
returns table (
  id uuid, label text, path text, saves int, made_at timestamptz,
  maker_id uuid, maker_username text, maker_display_name text,
  source text, source_ref text, kept boolean, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select s.id, s.label, s.path, s.saves, s.made_at,
         s.maker_id, p.username, p.display_name,
         s.source, s.source_ref,
         exists (select 1 from public.sticker_saves k
                  where k.sticker_id = s.id and k.user_id = auth.uid()),
         false
    from public.stickers s
    join public.profiles p on p.id = s.maker_id
   where not s.taken_down
     and s.maker_id is distinct from auth.uid()
     and not (s.id = any (coalesce(seen, '{}')))
   order by random()
   limit greatest(1, least(coalesce(how_many, 12), 30))
$$;

grant execute on function public.sticker_feed(uuid[], int) to authenticated;

commit;
