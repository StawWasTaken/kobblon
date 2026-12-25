/*
 * Round 123 from the applications: private pictures and sounds in a World.
 *
 * Staw's rule is that something private can only be **used** by whoever
 * made it, in their own Worlds, but everybody who **plays** such a World
 * sees and hears it. The first half was there and the second was not:
 * `uploads_read` lets a file be read by its owner, a moderator, or
 * everybody once it is approved and public. So a private picture in a
 * published World worked for the person who built it and was missing for
 * everybody else. It was found with SND-1546, which Hazard Havoc uses.
 *
 * Worn things already have this (`uploads_worn_read`, 0114) and Spaces
 * have `space_assets` (0030). This is the same for Worlds, and it is
 * deliberately the same shape rather than a third idea.
 *
 * **An id is not a permission.** Typing somebody else's private id into a
 * World must not make it readable to that World's players, which is why
 * the check is here and not in the Workspace.
 */

begin;

/*
 * What a World is allowed to reach into. Nobody writes it directly.
 */
create table if not exists public.world_assets (
  world_id uuid not null references public.worlds on delete cascade,
  asset_id uuid not null references public.assets on delete cascade,
  added_at timestamptz not null default now(),
  primary key (world_id, asset_id)
);

create index if not exists world_assets_asset_idx on public.world_assets (asset_id);

/*
 * Grants in the same file as the table. Reading which assets a World uses
 * is public, the same way `space_assets` is: it is a list of ids, and the
 * file behind one is still gated by the storage rule below. Writing is
 * through the function and nowhere else, because a client that could
 * insert here could put anybody's private file into a World it owns.
 */
alter table public.world_assets enable row level security;

drop policy if exists world_assets_read on public.world_assets;
create policy world_assets_read on public.world_assets for select using (true);

grant select on public.world_assets to anon, authenticated;
revoke insert, update, delete on public.world_assets from anon, authenticated;

/**
 * Say what a World uses, when it is published.
 *
 * Given the World and the content ids in it. Each one is kept only if the
 * World's owner made it, or it is public. What does not pass is reported
 * rather than silently dropped, so the Workspace can tell the builder
 * which thing it refused and why. Anything no longer in the World is taken
 * out, so a picture removed from a World stops being readable through it.
 *
 * Approval is deliberately **not** checked here. Something still in review
 * can be listed, and the storage rule below will not serve it until it is
 * approved - so publishing a World while an upload is in the queue does
 * the right thing on its own once the queue clears.
 */
create or replace function public.use_assets_in_world(world uuid, content_ids bigint[])
returns table (content_id bigint, accepted boolean, why text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  owner uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  select w.owner_id into owner from public.worlds w where w.id = world;
  if owner is null then raise exception 'No such World.'; end if;
  if owner is distinct from me then
    raise exception 'Only the owner of this World can say what it uses.';
  end if;

  create temporary table wanted_assets on commit drop as
  select a.id, a.content_id as cid,
         (a.creator_id = owner or a.is_public) as allowed
    from public.assets a
   where a.content_id = any (coalesce(content_ids, '{}'::bigint[]));

  /* In: everything that passed. */
  insert into public.world_assets (world_id, asset_id)
  select world, w.id from wanted_assets w where w.allowed
  on conflict do nothing;

  /*
   * Out: anything this World carried that is not in the new list, or that
   * no longer passes. A World that stops using a picture stops being a way
   * to read it.
   */
  delete from public.world_assets wa
   where wa.world_id = world
     and not exists (
       select 1 from wanted_assets w where w.id = wa.asset_id and w.allowed
     );

  /* And the report, including ids that match no asset at all. */
  return query
  select c.cid,
         coalesce(w.allowed, false),
         case
           when w.id is null then 'No such thing.'
           when not w.allowed then 'That one is private and somebody else made it.'
           else null
         end
    from unnest(coalesce(content_ids, '{}'::bigint[])) as c(cid)
    left join wanted_assets w on w.cid = c.cid;
end $$;

/**
 * One thing a World uses: what kind it is and where its file is.
 *
 * For the people playing, so the applications do not have to find a
 * private thing some other way. The World has to be published and not
 * taken down; being in a server is not required, because the Launcher
 * asks for these while it is still loading.
 */
create or replace function public.world_asset(world uuid, wanted_content_id bigint)
returns table (kind text, file_path text)
language sql stable security definer set search_path = public, extensions as $$
  select a.kind::text, a.file_path
    from public.world_assets wa
    join public.assets a on a.id = wa.asset_id
    join public.worlds w on w.id = wa.world_id
   where wa.world_id = world
     and a.content_id = wanted_content_id
     and a.status = 'approved'
     and w.is_published and not w.is_removed;
$$;

grant execute on function public.use_assets_in_world(uuid, bigint[]) to authenticated;
grant execute on function public.world_asset(uuid, bigint) to anon, authenticated;

/*
 * And the read rule the whole round is for.
 *
 * `storage.objects.name` is written out in full, every time. CLAUDE.md's
 * fifth trap is exactly this policy shape on the `worlds` bucket: inside a
 * subquery over a table that has a `name` column, a bare `name` binds to
 * **that** table's, Postgres resolves it without a word of warning, and
 * nobody could upload a World's pictures for a year. `public.assets` has a
 * `name` column, so this is that same loaded gun.
 */
drop policy if exists uploads_in_world_read on storage.objects;
create policy uploads_in_world_read on storage.objects for select
  using (
    bucket_id = 'uploads'
    and exists (
      select 1
        from public.world_assets wa
        join public.assets a on a.id = wa.asset_id
        join public.worlds w on w.id = wa.world_id
       where a.file_path = storage.objects.name
         and a.status = 'approved'
         and w.is_published
         and not w.is_removed
    )
  );

commit;
