begin;

/*
 * `react` never knew about flicks.
 *
 * 0395 added `'flick'` to the `reactions` table's check constraint and
 * stopped there, so the column would hold one and the only function
 * that writes the column refused to: "You can react to a post, a World
 * or a clip." Staw found it from the feed - "the reaction thing doesnt
 * work properly" - which is exactly what it looks like from outside,
 * because the button is there and the error is a toast.
 *
 * The lesson is the one 0376 is named after and it keeps costing this
 * project rounds: **a kind of thing is not added until every list that
 * decides what a kind may be has it.** The constraint and the function
 * are two such lists, and adding a thing to one of them is adding it to
 * none.
 *
 * Taken from 0386, which is the last version of this function, with one
 * branch added and nothing else touched. Starting from an older copy is
 * how three faces each nearly became one face each.
 */

set search_path = public, extensions;

create or replace function public.react(what text, which text, face text)
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  had boolean;
  how_many integer;
begin
  if me is null then
    raise exception 'Sign in first.';
  end if;

  if what not in ('post', 'world', 'clip', 'wall_post', 'flick') then
    raise exception 'You can react to a post, a World, a clip or a flick.';
  end if;

  if face is null or not (face = any (public.reaction_faces())) then
    raise exception 'That is not one of the faces.';
  end if;

  if what = 'world' and not public.in_the_klub(me, 'lite') then
    raise exception 'Reacting to a World is a Kobblon Klub thing.';
  end if;

  /* A wall post has to exist and not be removed. Without it, reacting is
     a way to find out whether a numbered row exists by whether the insert
     succeeds. */
  /*
   * A flick has to exist and not be down, the same check a wall post
   * gets. Without it a reaction is a row pointing at nothing, which
   * counts towards a number on a card nobody can open.
   */
  if what = 'flick' then
    if which !~ '^[0-9a-f-]{36}$'
       or not exists (select 1 from public.flicks f
                       where f.id = which::uuid and not f.is_removed) then
      raise exception 'There is no flick with that number.';
    end if;
  end if;

  if what = 'wall_post' then
    if which !~ '^[0-9]+$'
       or not exists (select 1 from public.wall_posts p
                       where p.id = which::bigint and not p.is_removed) then
      raise exception 'There is no post with that number.';
    end if;
  end if;

  select true into had from public.reactions
   where target_type = what and target_id = which
     and user_id = me and reactions.face = react.face;

  if had then
    delete from public.reactions
     where target_type = what and target_id = which
       and user_id = me and reactions.face = react.face;
    return 'off';
  end if;

  select count(*) into how_many from public.reactions
   where target_type = what and target_id = which and user_id = me;

  if how_many >= 3 then
    raise exception 'Three faces is as much as anybody can say about one thing.';
  end if;

  insert into public.reactions (target_type, target_id, user_id, face)
  values (what, which, me, react.face);

  return 'on';
end $$;

revoke all on function public.react(text, text, text) from public;

grant execute on function public.react(text, text, text) to authenticated;

/*
 * The two lists, made to answer for each other. The same shape of check
 * 0376 and 0393 use, for the same reason.
 */
do $check$
declare missing text;
begin
  select string_agg(kind, ', ') into missing
    from (
      select unnest(array['post', 'world', 'clip', 'wall_post', 'flick']) as kind
    ) wanted
   where not exists (
     select 1 from pg_constraint
      where conname = 'reactions_target_type_check'
        and pg_get_constraintdef(oid) like '%' || '''' || wanted.kind || '''' || '%'
   );
  if missing is not null then
    raise exception 'react() accepts a kind the reactions table refuses: %', missing;
  end if;
end $check$;

commit;
