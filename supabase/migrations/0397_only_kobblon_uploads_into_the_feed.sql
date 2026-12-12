begin;

/*
 * Kobblon's own account may upload a picture or a video. Nobody else.
 *
 * Staw: "make it so only kobblon (the account 'kobblon') can actually
 * upload images & videos alongside being able to take clips &
 * screenshots from its gallery".
 *
 * Everybody else keeps what 0395 gave them, and that was never a
 * limitation to work around: Flicks is what people *made in a World*,
 * and a feed anybody can upload any file to is not that feed, it is an
 * image board with a different name on it. Kobblon's account is the
 * exception because it has things to show - an announcement, a trailer -
 * that were not taken in a World by anybody.
 *
 * **Why this is a function and not a storage policy.** Both buckets have
 * let any signed-in account write its own folder since the Launcher
 * needed it, and that is correct: a file in a bucket with no row
 * pointing at it is litter nothing reads. The row is the door, here as
 * everywhere else on this platform, so the row is what is guarded. A
 * client that uploads a file without being allowed one has uploaded a
 * file nobody can see and nothing will ever return.
 *
 * Staw's standing rule, and the reason it is here rather than in the
 * page: permissions are enforced server-side, and a client-side check is
 * a convenience for the person, never the thing that stops anybody.
 */

set search_path = public, extensions;

create or replace function public.kobblon_upload(
  kind text, path text, title text default null, seconds int default 0)
returns uuid
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        made uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  /*
   * The whole point of the function. `is_kobblon` reads the username off
   * the profile rather than taking anybody's word for it, and it is the
   * same test `take_down` already trusts.
   */
  if not public.is_kobblon() then
    raise exception 'Only Kobblon can upload straight into Flicks. Take a picture in a World!';
  end if;

  if kind not in ('shot', 'clip') then
    raise exception 'A picture or a clip.';
  end if;

  /*
   * Your own folder. The storage policy stops somebody writing into
   * another person's folder and does nothing to stop them claiming a
   * path they never wrote - the same hole `make_sticker` closes, and
   * closed the same way.
   */
  if path is null or path not like me::text || '/%' then
    raise exception 'That file is not yours.';
  end if;

  if kind = 'shot' then
    /*
     * Private, exactly like one the Launcher took. Putting it in a flick
     * is what publishes it, and that stays true for an uploaded one or
     * there would be two rules about what a picture's privacy means.
     */
    insert into public.screenshots (owner_id, world_id, path, caption, is_public)
    values (me, null, path, nullif(btrim(title), ''), false)
    returning id into made;
  else
    /*
     * A clip takes the column's own default, and the asymmetry with the
     * picture above is real rather than an oversight: `clips.privacy`
     * says `everyone` or `friends` and has never had a private value,
     * while `screenshots.is_public` does. Writing `nobody` here would
     * not be stricter, it would fail the check constraint - and picking
     * `friends` to look careful would be worse than either, because
     * Kobblon's account has no friends list that means anything and the
     * word would be standing in for a rule nobody wrote.
     *
     * So a clip Kobblon uploads is a clip Kobblon has published, which
     * is what uploading a trailer to one's own account is. If clips
     * should be able to be private, that is a change to that column and
     * every page reading it, not a word smuggled in here.
     */
    insert into public.clips (owner_id, world_id, path, title, seconds)
    values (me, null, path, nullif(btrim(title), ''),
            greatest(0, coalesce(seconds, 0)))
    returning id into made;
  end if;

  return made;
end
$$;

/*
 * Granted to `authenticated`, not to a role that only Kobblon has.
 *
 * There is no such role, and inventing one would put the same fact in
 * two places - the username and a grant - which is how they end up
 * disagreeing. The function refuses everybody else by name, out loud,
 * and that refusal is the thing that is tested below.
 */
grant execute on function public.kobblon_upload(text, text, text, int) to authenticated;

comment on function public.kobblon_upload(text, text, text, int) is
  'Kobblon''s own account putting a picture or video into its Library. Refuses everybody else.';

commit;
