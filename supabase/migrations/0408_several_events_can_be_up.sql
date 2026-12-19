/*
 * 0408 - several events can be up at once
 * -----------------------------------------------------------------------
 * 0407 let `platform_event_showing()` hand back six rows, but nothing
 * could ever put a second one up: both `save_platform_event` and
 * `show_platform_event` took every other event down whenever one went up.
 * That rule lived in the writers, so the reader changing meant nothing.
 *
 * Both are rewritten here, unchanged apart from that block, which becomes
 * a cap: a seventh is refused rather than silently swallowed, because the
 * reader stops at six and an event that is up and invisible is worse than
 * one the panel refused.
 */
begin;

create or replace function public.save_platform_event(
  which uuid default null,
  tag text default 'Event',
  name text default '',
  blurb text default '',
  link text default '/',
  action text default 'Have a look',
  theme text default 'kobblon',
  prizes jsonb default '[]'::jsonb,
  until date default null,
  showing boolean default false,
  art_url text default null,
  back_url text default null,
  back_colour text default null,
  note text default ''
)
returns uuid
language plpgsql security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  made uuid;
  look text := lower(nullif(btrim(coalesce(theme, '')), ''));
  tidy jsonb := '[]'::jsonb;
  one jsonb;
  art text := nullif(btrim(coalesce(save_platform_event.art_url, '')), '');
  back text := nullif(btrim(coalesce(save_platform_event.back_url, '')), '');
  paint text := nullif(btrim(lower(coalesce(save_platform_event.back_colour, ''))), '');
begin
  perform public.require_superadmin();

  if coalesce(btrim(save_platform_event.name), '') = '' then
    raise exception 'An event needs a name.';
  end if;
  if coalesce(btrim(save_platform_event.tag), '') = '' then
    raise exception 'An event needs the small word over its name.';
  end if;
  if coalesce(btrim(save_platform_event.action), '') = '' then
    raise exception 'An event needs something written on its button.';
  end if;
  if coalesce(btrim(save_platform_event.link), '') = '' or btrim(save_platform_event.link) !~ '^(/|https://)' then
    raise exception 'A link is a path on this site or an https address.';
  end if;

  look := coalesce(look, 'kobblon');
  if look not in ('kobblon', 'halloween', 'christmas') then
    raise exception 'The art is Kobblon, Halloween or Christmas.';
  end if;

  /*
   * The two pictures are addresses the bucket handed back, so https and
   * nothing else - and checked here rather than trusted, because this
   * function is what stands between a superadmin's panel and the first
   * thing on the homepage. A `javascript:` in an `img` does nothing, but
   * the same field will be read by the Workspace one day and the rule is
   * cheaper to keep than to remember.
   */
  if art is not null and art !~ '^https://' then
    raise exception 'The art is a picture that has been uploaded.';
  end if;
  if back is not null and back !~ '^https://' then
    raise exception 'The background is a picture that has been uploaded.';
  end if;
  if paint is not null and paint !~ '^#[0-9a-f]{6}$' then
    raise exception 'A background colour is six hex digits after a hash.';
  end if;

  if jsonb_typeof(coalesce(save_platform_event.prizes, '[]'::jsonb)) <> 'array' then
    raise exception 'The prizes are a list.';
  end if;
  for one in
    select value from jsonb_array_elements(coalesce(save_platform_event.prizes, '[]'::jsonb))
  loop
    /* Three at most, counted after the empty ones are dropped rather than
     * before - a blank row left in the form should not spend one of them. */
    exit when jsonb_array_length(tidy) >= 3;
    if coalesce(btrim(one ->> 'place'), '') = '' then continue; end if;
    tidy := tidy || jsonb_build_array(jsonb_build_object(
      'place', left(btrim(one ->> 'place'), 12),
      'brix', greatest(0, floor(coalesce((one ->> 'brix')::numeric, 0))::bigint)
    ));
  end loop;

  if which is null then
    insert into public.platform_events
      (tag, name, blurb, link, action, theme, prizes, until, showing,
       art_url, back_url, back_colour, note, written_by)
    values (
      left(btrim(save_platform_event.tag), 40), left(btrim(save_platform_event.name), 80),
      left(btrim(coalesce(save_platform_event.blurb, '')), 240),
      btrim(save_platform_event.link), left(btrim(save_platform_event.action), 40), look, tidy,
      save_platform_event.until, coalesce(save_platform_event.showing, false),
      art, back, paint, left(btrim(coalesce(save_platform_event.note, '')), 80), me
    )
    returning id into made;
  else
    /*
     * Every argument qualified with the function's own name. Unqualified,
     * `tag = left(btrim(tag), 40)` is ambiguous between the parameter and
     * the column, and Postgres refuses the whole statement - which the
     * behavioural check found, on the update path only, because the insert
     * above names its columns in a list and has no such ambiguity.
     */
    update public.platform_events set
      tag = left(btrim(save_platform_event.tag), 40),
      name = left(btrim(save_platform_event.name), 80),
      blurb = left(btrim(coalesce(save_platform_event.blurb, '')), 240),
      link = btrim(save_platform_event.link),
      action = left(btrim(save_platform_event.action), 40),
      theme = look,
      prizes = tidy,
      until = save_platform_event.until,
      showing = coalesce(save_platform_event.showing, false),
      art_url = art,
      back_url = back,
      back_colour = paint,
      note = left(btrim(coalesce(save_platform_event.note, '')), 80),
      updated_at = now()
    where id = which
    returning id into made;
    if made is null then raise exception 'There is no such event.'; end if;
  end if;

  /* Six can be up at once now, and the banner turns through them. Putting
   * one up no longer takes the others down. The cap is here because the
   * reading function only hands back six. */
  if coalesce(save_platform_event.showing, false) then
    if (select count(*) from public.platform_events e
         where e.showing and e.id <> made) >= 6 then
      raise exception 'Six events can be up at once. Take one down first.';
    end if;
  end if;

  perform public.write_admin_log('event', null, jsonb_build_object(
    'event', made, 'name', left(btrim(save_platform_event.name), 80),
    'showing', coalesce(save_platform_event.showing, false)
  ));

  return made;
end;
$$;

grant execute on function public.save_platform_event to authenticated;

-- ------------------------------------------------------------- the switch

create or replace function public.show_platform_event(which uuid, shown boolean)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare touched uuid;
begin
  perform public.require_superadmin();

  if not exists (select 1 from public.platform_events where id = which) then
    raise exception 'There is no such event.';
  end if;

  if coalesce(shown, false) then
    if (select count(*) from public.platform_events e
         where e.showing and e.id <> which) >= 6 then
      raise exception 'Six events can be up at once. Take one down first.';
    end if;
  end if;

  update public.platform_events
     set showing = coalesce(shown, false), updated_at = now()
   where id = which
  returning id into touched;
  if touched is null then raise exception 'There is no such event.'; end if;

  perform public.write_admin_log('event', null, jsonb_build_object(
    'event', which, 'showing', coalesce(shown, false)
  ));
end;
$$;

grant execute on function public.show_platform_event to authenticated;

commit;
