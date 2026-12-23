begin;

/*
 * An account that was not reactivated cannot play.
 *
 * Staw: "accounts that werent reactivated (when u get a warning for
 * example then on the website you click 'reactivate my account' and if
 * you dont then you cant play worlds as long as ur account isnt
 * reactivated)".
 *
 * Two holes in `may_play` as 0334 left it, both reported by the
 * applications session:
 *
 * 1. A warning nobody has answered stopped nothing at all. The card went
 *    up on the website and the person carried on playing around it.
 * 2. A suspension whose time was up lifted itself, right here, inside
 *    the function that is supposed to be only asking a question. So
 *    trying to join was enough to end a suspension and the "Come back"
 *    button was decoration. Only `acknowledge_my_standing` lifts one now.
 *
 * Splitting the question in two, because the two doors want different
 * answers. Being thrown out of a World you are standing in is not the
 * same as not being let into the next one, and a warning should only do
 * the second.
 */

-- ------------------------------------------------- may you stay where you are

create or replace function public.may_stay(who uuid)
returns boolean
language plpgsql security definer
set search_path = public, extensions as $$
declare
  banned boolean;
  held boolean;
begin
  if who is null then return false; end if;

  /*
   * Asking only. The update that used to live here is gone: a function
   * called on every heartbeat is the wrong place to end a punishment,
   * and ending it silently meant nobody ever had to answer for it.
   *
   * A suspension whose time has run out therefore still reads as held.
   * That is deliberate. `acknowledge_my_standing` is what clears it, and
   * it already refuses to clear one that has not run out yet.
   */
  select coalesce(is_banned, false), coalesce(is_suspended, false)
    into banned, held
    from public.profiles where id = who;

  if not found then return false; end if;
  return not banned and not held;
end $$;

-- -------------------------------------------------- may you walk into another

create or replace function public.may_play(who uuid)
returns boolean
language plpgsql security definer
set search_path = public, extensions as $$
begin
  if who is null then return false; end if;
  if not public.may_stay(who) then return false; end if;

  /*
   * And the new half: a warning that is sitting there unanswered. Not
   * `is_void`, because a warning somebody took back is not a warning,
   * and `acknowledged_at is null`, because answering it is the whole
   * point of the card.
   */
  if exists (
    select 1 from public.violations v
     where v.user_id = who
       and v.action = 'warning'
       and v.acknowledged_at is null
       and not v.is_void
  ) then
    return false;
  end if;

  return true;
end $$;

/*
 * No client may call either, and that is the whole grant list. Both are
 * `security definer` taking an account rather than reading `auth.uid()`,
 * so handing either to `authenticated` would be a way to ask the
 * database whether a stranger is suspended, one call per name. Both
 * callers are `security definer` themselves and reach these as the owner.
 */
revoke all on function public.may_stay(uuid) from public;
revoke all on function public.may_stay(uuid) from authenticated;
revoke all on function public.may_play(uuid) from public;
revoke all on function public.may_play(uuid) from authenticated;

-- ------------------------------------------------------------ staying put

create or replace function public.still_in_world(server uuid)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := auth.uid();
begin
  if me is null then return false; end if;

  /*
   * `may_stay`, not `may_play`. A warning that lands while somebody is
   * in the middle of a World must not pull the floor out from under
   * them: the Launcher puts the card over the World and it cannot be put
   * away without answering or leaving. Refusing the next join is enough.
   *
   * A suspension or a closure still removes them on the spot.
   */
  if not public.may_stay(me) then
    delete from public.world_players where user_id = me;
    return false;
  end if;

  update public.world_players
     set last_seen = clock_timestamp()
   where server_id = server and user_id = me;

  return true;
end $$;

revoke all on function public.still_in_world(uuid) from public;
grant execute on function public.still_in_world(uuid) to authenticated;

commit;
