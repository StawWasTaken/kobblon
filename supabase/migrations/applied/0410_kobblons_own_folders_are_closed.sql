/*
 * 0410 - nothing is put into a folder Kobblon made
 * -----------------------------------------------------------------------
 * Staw: "make it so you cant put images & videos put into a kobblon-made
 * folder, so including brixbacks".
 *
 * `put_media_in_folder` took any folder the caller owns, and an `auto`
 * folder is still one of those: Brixbacks could be renamed into by hand
 * even though it cannot be renamed or deleted. It refuses one now.
 *
 * Which leaves the way Kobblon fills its own: `put_media_in_kept_folder`,
 * which takes the folder by *name* and checks that name against the same
 * literal list `kept_media_folder` uses. So the only things that reach an
 * `auto` folder are the ones the platform puts there, and an account
 * cannot ask for a folder of its own choosing by naming it.
 */
begin;

create or replace function public.put_media_in_folder(kind text, which uuid, folder uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  touched int := 0;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if kind not in ('clip', 'shot') then raise exception 'There is no such kind.'; end if;

  if folder is not null then
    if not exists (
      select 1 from public.media_folders where id = folder and owner_id = me
    ) then
      raise exception 'That folder is not yours.';
    end if;
    if exists (
      select 1 from public.media_folders where id = folder and auto
    ) then
      raise exception 'Kobblon fills that folder itself.';
    end if;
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
 * How Kobblon fills a folder of its own.
 *
 * By name, not by id, and the name is checked against the same list
 * `kept_media_folder` checks: that is what stops this being a way round
 * the rule above. The folder is made on first use, exactly as asking for
 * it would have made it.
 */
create or replace function public.put_media_in_kept_folder(
  kind text, which uuid, folder_name text
)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  home public.media_folders;
  touched int := 0;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if kind not in ('clip', 'shot') then raise exception 'There is no such kind.'; end if;

  /* Theirs first, then the folder. The other way round, somebody
     naming a picture that is not theirs would be refused and still
     leave a brand new empty folder on their own account. */
  if kind = 'clip' then
    if not exists (
      select 1 from public.clips where id = which and owner_id = me and not is_removed
    ) then raise exception 'That is not yours.'; end if;
  else
    if not exists (
      select 1 from public.screenshots where id = which and owner_id = me and not is_removed
    ) then raise exception 'That is not yours.'; end if;
  end if;

  home := public.kept_media_folder(folder_name);

  if kind = 'clip' then
    update public.clips set folder_id = home.id
     where id = which and owner_id = me and not is_removed;
  else
    update public.screenshots set folder_id = home.id
     where id = which and owner_id = me and not is_removed;
  end if;

  get diagnostics touched = row_count;
  if touched = 0 then raise exception 'That is not yours.'; end if;
end;
$$;

revoke execute on function public.put_media_in_kept_folder from public;
grant execute on function public.put_media_in_kept_folder to authenticated;

commit;
