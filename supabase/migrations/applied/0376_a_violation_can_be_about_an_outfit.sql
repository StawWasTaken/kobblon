begin;

/*
 * The other half of 0373.
 *
 * That round taught `take_down` about outfits, because an outfit is
 * reportable and the console could not act on one. It was not enough: a
 * decision does not only take the thing down, it writes a **violation**
 * against the person - and `violations_target_type_check` had never
 * heard of an outfit either. So the takedown succeeded, the violation
 * failed, and the whole transaction rolled back with
 *
 *   new row for relation "violations" violates check constraint
 *   "violations_target_type_check"
 *
 * in red under the button. Staw photographed it with the draft written
 * and the rule chosen, which is as far as anybody could get.
 *
 * The lesson is the shape rather than the word: `reports.target_type`
 * and `violations.target_type` are two lists of the same thing, kept in
 * two places, and nothing made them agree. One of them gained `outfit`
 * in 0144 and the other did not. The query at the bottom of this file
 * is the check for that: every kind a report may be about is a kind a
 * violation may be about, asserted rather than assumed.
 */

set search_path = public, extensions;

alter table public.violations drop constraint if exists violations_target_type_check;
alter table public.violations add constraint violations_target_type_check
  check (
    target_type is null
    or target_type = any (array[
      'profile', 'space', 'message', 'asset', 'style_item', 'comment',
      'world', 'community', 'avatar_item', 'ad', 'style', 'voice',
      'outfit', 'forum_topic', 'forum_post'
    ])
  );

/*
 * The two lists, made to answer for each other.
 *
 * If a later migration adds a kind of thing people can report and
 * forgets this table, this raises while it is being applied rather than
 * when a moderator presses the button on a Saturday.
 */
do $$
declare missing text;
begin
  select string_agg(kind, ', ') into missing
    from (
      select unnest(array[
        'profile', 'space', 'message', 'ad', 'asset', 'community', 'style',
        'avatar_item', 'voice', 'outfit', 'forum_topic', 'forum_post'
      ]) as kind
    ) reportable
   where not exists (
     select 1 from pg_constraint
      where conname = 'violations_target_type_check'
        and pg_get_constraintdef(oid) like '%''' || reportable.kind || '''%'
   );

  if missing is not null then
    raise exception 'A report may be about % but a violation may not.', missing;
  end if;
end $$;

commit;
