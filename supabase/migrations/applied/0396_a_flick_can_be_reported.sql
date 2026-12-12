begin;

/*
 * A flick can be reported, and taken down.
 *
 * Same file, same four places, same reason as 0393 did it for stickers:
 * 0395 puts people's pictures in front of everybody on Kobblon, and
 * shipping that without a button under it was never on.
 *
 * 0376 exists because two of these four were allowed to disagree once -
 * `reports` gained `outfit` and `violations` did not, so a moderator
 * could take a report and not record what they did about it. They are
 * changed together here and the check at the bottom makes them answer
 * for each other.
 *
 * Both functions are the last version of themselves - 0393 - with one
 * branch added and nothing else touched.
 */

set search_path = public, extensions;

alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in (
    'profile', 'space', 'message', 'ad', 'asset', 'community', 'style',
    'avatar_item', 'voice', 'outfit', 'forum_topic', 'forum_post',
    'sticker', 'flick'));

alter table public.violations drop constraint if exists violations_target_type_check;
alter table public.violations add constraint violations_target_type_check
  check (
    target_type is null
    or target_type = any (array[
      'profile', 'space', 'message', 'asset', 'style_item', 'comment',
      'world', 'community', 'avatar_item', 'ad', 'style', 'voice',
      'outfit', 'forum_topic', 'forum_post', 'sticker', 'flick'
    ])
  );

create or replace function public.report_subject(kind text, which text)
returns table (owner_id uuid, label text, link text, gone boolean)
language plpgsql stable security definer
set search_path = public, extensions as $$
declare id_as_uuid uuid;
begin
  begin
    id_as_uuid := which::uuid;
  exception when others then
    id_as_uuid := null;
  end;

  if kind = 'profile' then
    return query select p.id, p.username, '/u/' || p.username, false
                   from public.profiles p where p.id = id_as_uuid;
  elsif kind = 'voice' then
    return query select p.id, p.username || ', in voice', '/u/' || p.username, false
                   from public.profiles p where p.id = id_as_uuid;
  elsif kind = 'message' then
    return query select m.sender_id, 'A message', null::text, false
                   from public.messages m where m.id = (nullif(which, '')::bigint);
  elsif kind = 'space' then
    return query select s.owner_id, s.name, '/s/' || s.id::text, s.is_removed
                   from public.spaces s where s.id = id_as_uuid;
  elsif kind = 'world' then
    return query select w.owner_id, w.name, '/w/' || w.id::text, w.is_removed
                   from public.worlds w where w.id = id_as_uuid;
  elsif kind = 'asset' then
    return query select a.creator_id, a.name, '/create/asset/' || a.id::text,
                        a.status::text = 'removed'
                   from public.assets a where a.id = id_as_uuid;
  elsif kind = 'community' then
    return query select c.owner_id, c.name, '/c/' || c.id::text, c.is_removed
                   from public.communities c where c.id = id_as_uuid;
  elsif kind in ('style', 'style_item') then
    return query select t.creator_id, t.name, '/style/' || t.id::text, t.is_removed
                   from public.style_items t where t.id = id_as_uuid;
  elsif kind = 'avatar_item' then
    return query select i.creator_id, i.name, '/catalog/' || i.id::text, i.is_removed
                   from public.avatar_items i where i.id = id_as_uuid;
  /*
   * The new one. The link is the outfit's own page, by the number in its
   * address rather than its uuid, so a moderator lands where a person would
   * - the same page the report was sent from.
   */
  elsif kind = 'outfit' then
    return query select o.owner_id, o.name,
                        '/catalog/outfit/OUTF-' || o.content_id::text,
                        o.is_removed
                   from public.outfits o where o.id = id_as_uuid;
  /*
   * The forum. A topic's link is its own page; a reply's is the topic it is
   * in, because there is nowhere else to send somebody - a reply is read in
   * its thread or not at all. Both report their author, so a moderator
   * acting on one acts on the person who wrote it rather than the person
   * who started the thread.
   */
  elsif kind = 'forum_topic' then
    return query select t.author_id, t.title, '/forum/t/' || t.id::text, t.is_removed
                   from public.forum_topics t where t.id = (nullif(which, '')::bigint);
  elsif kind = 'forum_post' then
    return query select r.author_id, 'A forum reply',
                        '/forum/t/' || r.topic_id::text, r.is_removed
                   from public.forum_posts r where r.id = (nullif(which, '')::bigint);
  elsif kind = 'sticker' then
    /*
     * A picture a stranger made, sent into somebody's conversation. Of
     * everything on this list it is the one most likely to need a
     * moderator, so it was never going to ship unreportable.
     *
     * The link is the feed opened on that one sticker, which is the same
     * page the person reporting it was looking at.
     */
    return query select s.maker_id, s.label, '/stickers/' || s.id::text, s.taken_down
                   from public.stickers s where s.id = id_as_uuid;
  elsif kind = 'flick' then
    /*
     * A flick is somebody's pictures on the front of the feed, which is
     * the widest audience anything on Kobblon reaches. The link is the
     * feed opened on that one, which is the page the report came from.
     */
    return query select f.owner_id,
                        coalesce(f.caption, 'A flick'),
                        '/flicks/' || f.id::text,
                        f.is_removed
                   from public.flicks f where f.id = id_as_uuid;
  elsif kind = 'ad' then
    return query select d.buyer_id, 'An advert', d.target_path, not d.is_active
                   from public.ads d where d.id = id_as_uuid;
  else
    return;
  end if;
end $$;

grant execute on function public.report_subject(text, text) to authenticated;

create or replace function public.take_down(what text, which uuid, reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  me uuid := auth.uid();
  owner uuid;
  title text;
  said text := btrim(coalesce(reason, ''));
begin
  if not (public.is_kobblon() or public.is_moderator() or public.is_the_worker()) then
    raise exception 'That is not yours to take down.';
  end if;

  if char_length(said) < 3 then
    raise exception 'Say why. A removal with no reason teaches people that this is arbitrary.';
  end if;

  if what = 'asset' then
    update public.assets set status = 'removed'
     where id = which returning creator_id, name into owner, title;

  elsif what = 'world' then
    update public.worlds set is_removed = true, is_published = false
     where id = which returning owner_id, name into owner, title;

  elsif what = 'space' then
    update public.spaces set is_removed = true, is_published = false
     where id = which returning owner_id, name into owner, title;

  elsif what in ('style', 'style_item') then
    update public.style_items set is_removed = true, is_public = false
     where id = which returning creator_id, name into owner, title;

  elsif what = 'community' then
    update public.communities set is_removed = true
     where id = which returning owner_id, name into owner, title;

  elsif what = 'avatar_item' then
    update public.avatar_items set is_removed = true
     where id = which returning creator_id, name into owner, title;

  elsif what = 'ad' then
    update public.ads set is_active = false
     where id = which returning buyer_id, 'An advert' into owner, title;

  elsif what = 'outfit' then
    /*
     * An outfit is a thing somebody made, listed on the Catalog with a
     * price on it, and it was the one reportable kind this function had
     * never been taught. A moderator pressing Take it down on a reported
     * outfit got "Kobblon does not know how to take down a outfit." -
     * reported by Staw from the console, with the report open in front of
     * him and nothing he could do about it.
     *
     * Unlisted as well as removed, for the same reason a World is
     * unpublished: a removed thing that is still for sale is still for
     * sale.
     */
    update public.outfits set is_removed = true, is_public = false
     where id = which returning owner_id, name into owner, title;

  elsif what = 'face' then
    /* Kobblon's own, so there is nobody to tell, but it still comes down. */
    update public.faces set is_removed = true, is_public = false
     where id = which returning null::uuid, name into owner, title;

  elsif what = 'sticker' then
    /*
     * Down, not deleted. The row has to stay: `sticker_rows` filters on
     * `taken_down`, so the token in every message that already carried it
     * resolves to nothing and falls back to the characters somebody typed.
     * Deleting the row would do the same thing, but it would also take the
     * maker's name off a thing a moderator may still have to look at.
     */
    update public.stickers set taken_down = true
     where id = which returning maker_id, label into owner, title;

  elsif what = 'flick' then
    /*
     * Down, not deleted. The pictures in it are the person's own and
     * stay theirs in their Library; what comes down is the publishing of
     * them, which is the thing that was reported.
     */
    update public.flicks set is_removed = true
     where id = which returning owner_id, coalesce(caption, 'A flick') into owner, title;

  else
    raise exception 'Kobblon does not know how to take down a %.', what;
  end if;

  if title is null then
    raise exception 'There is no % with that number.', what;
  end if;

  if owner is null or owner = me then
    return; -- nothing to tell, or telling yourself
  end if;

  insert into public.notifications (user_id, kind, actor_id, body)
  values (owner, 'content_removed', me,
          left(title || ' was taken down. ' || said, 300));

  perform public.send_mail(
    owner,
    'moderation',
    title || ' was taken down',
    said || E'\n\nIf you think this is wrong, you can appeal from your account standing.',
    '/standing'
  );
end $function$;

grant execute on function public.take_down(text, uuid, text) to authenticated;

do $check$
declare missing text;
begin
  select string_agg(kind, ', ') into missing
    from (
      select unnest(array[
        'profile', 'space', 'message', 'ad', 'asset', 'community', 'style',
        'avatar_item', 'voice', 'outfit', 'forum_topic', 'forum_post',
        'sticker', 'flick'
      ]) as kind
    ) reportable
   where not exists (
     select 1 from pg_constraint
      where conname = 'violations_target_type_check'
        and pg_get_constraintdef(oid) like '%' || '''' || reportable.kind || '''' || '%'
   );
  if missing is not null then
    raise exception 'A moderator cannot record a violation about: %', missing;
  end if;
end $check$;

commit;
