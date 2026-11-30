begin;

/*
 * The one reportable kind nobody could act on.
 *
 * `take_down` knows assets, Worlds, spaces, style items, communities,
 * avatar items, adverts and faces. It never knew outfits - and an outfit
 * is reportable, is listed on the Catalog, and has a price on it. A
 * moderator with a reported outfit open in the console pressed Take it
 * down and got "Kobblon does not know how to take down a outfit.", which
 * is the console telling somebody that the thing they are looking at is
 * not its problem.
 *
 * Staw found it from the console with a report in front of him.
 *
 * One branch, and the rest of the function - who is allowed, the reason
 * being required, the notification and the mail to whoever made it - is
 * untouched and now applies to outfits too.
 */

set search_path = public, extensions;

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

commit;
