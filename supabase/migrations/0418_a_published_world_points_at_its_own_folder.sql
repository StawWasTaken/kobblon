begin;

/*
 * A published World's manifest_url points at its own folder.
 *
 * The applications, round 121: "`worlds.manifest_url` for First Ground is
 * `https://kobblon.com/experiences/first-ground.json` and its storage folder
 * is empty. But a save goes to the folder while the row keeps pointing at
 * the site, so an edit would never be played."
 *
 * Right, and it is the worst shape a bug can have: everything succeeds.
 * The Workspace saves, storage accepts it, publishing returns without
 * error, and the World that gets played is a file on the website that
 * nothing wrote to. No error anywhere, and the edit is simply gone.
 *
 * `create_world` has pointed new Worlds at `<id>/manifest.json` since 0076.
 * Only the handful of Worlds that predate it still point at the site, and
 * nothing has ever moved them across.
 *
 * So publishing moves it, and only on the evidence: a manifest has to
 * actually be in the folder. A World whose folder is empty keeps the
 * address it has, because repointing that one would take a World that
 * plays today and make it 404.
 */

create or replace function public.world_has_manifest(which uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  /*
   * `security definer` because storage.objects is not readable by an
   * ordinary signed-in person, and this answers one yes-or-no question
   * about one World rather than handing anybody the file list.
   */
  select exists (
    select 1 from storage.objects o
     where o.bucket_id = 'worlds'
       and o.name = which::text || '/manifest.json'
  )
$$;

grant execute on function public.world_has_manifest(uuid) to authenticated;

create or replace function public.publish_world(which uuid, out_now boolean default true)
returns public.worlds
language plpgsql security definer set search_path = public, extensions as $$
declare mine public.worlds;
declare folder text;
begin
  select * into mine from public.worlds where id = which;

  if mine.id is null then
    raise exception 'There is no World of yours with that number.';
  end if;

  if mine.owner_id <> auth.uid() and not public.is_moderator() then
    raise exception 'That is not your World.';
  end if;

  if out_now and public.is_blocked_from('publish') then
    raise exception 'Publishing is switched off on this account.';
  end if;

  /*
   * Where this World's own manifest lives, which is where every save has
   * been going. Taken only when there is something there to take.
   */
  folder := public.storage_base() || '/worlds/' || which::text || '/manifest.json';
  if not public.world_has_manifest(which) then
    folder := mine.manifest_url;
  end if;

  update public.worlds
     set is_published = out_now,
         manifest_url = folder,
         published_at = case when out_now and published_at is null then now() else published_at end,
         updated_at = now()
   where id = which
  returning * into mine;

  return mine;
end $$;

grant execute on function public.publish_world(uuid, boolean) to authenticated;

commit;
