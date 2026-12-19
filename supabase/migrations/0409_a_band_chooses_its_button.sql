/*
 * 0409 - a band chooses its button
 * -----------------------------------------------------------------------
 * Staw: "for event banner headers i want to be able to choose which button
 * u wanna choose and also u can make a custom one".
 *
 * Two columns. `action_look` is one of the six buttons the site already
 * presses, or `custom`; `action_colour` is the custom one's face, and is
 * cleared whenever the look is not custom so a leftover colour cannot come
 * back on the next change.
 *
 * Both readers are rebuilt for the two new columns, and `save_platform_event`
 * is dropped by its old signature before it is written: adding parameters
 * with defaults writes a second function beside the first, and a call then
 * matches both and resolves to neither.
 */
begin;

alter table public.platform_events
  add column if not exists action_look text not null default 'blue',
  add column if not exists action_colour text;

alter table public.platform_events
  drop constraint if exists platform_events_action_look_check;
alter table public.platform_events
  add constraint platform_events_action_look_check
  check (action_look in ('blue', 'green', 'gold', 'red', 'white', 'black', 'custom'));

-- ------------------------------------------------------------- what is up

drop function if exists public.platform_event_showing();
create function public.platform_event_showing()
returns table (
  id uuid, tag text, name text, blurb text, link text,
  action text, theme text, prizes jsonb, until date,
  art_url text, back_url text, back_colour text, note text,
  action_look text, action_colour text
)
language sql stable security definer
set search_path = public, extensions as $$
  select e.id, e.tag, e.name, e.blurb, e.link, e.action, e.theme, e.prizes, e.until,
         e.art_url, e.back_url, e.back_colour, e.note,
         e.action_look, e.action_colour
    from public.platform_events e
   where e.showing
     and (e.until is null or e.until > (now() at time zone 'utc')::date)
   order by e.created_at desc
   limit 6;
$$;

grant execute on function public.platform_event_showing to anon, authenticated;

drop function if exists public.platform_events_all();
create function public.platform_events_all()
returns table (
  id uuid, tag text, name text, blurb text, link text, action text,
  theme text, prizes jsonb, until date, showing boolean,
  art_url text, back_url text, back_colour text, note text,
  action_look text, action_colour text,
  written_by uuid, created_at timestamptz
)
language plpgsql stable security definer
set search_path = public, extensions as $$
begin
  perform public.require_superadmin();
  return query
    select e.id, e.tag, e.name, e.blurb, e.link, e.action, e.theme,
           e.prizes, e.until, e.showing,
           e.art_url, e.back_url, e.back_colour, e.note,
           e.action_look, e.action_colour,
           e.written_by, e.created_at
      from public.platform_events e
     order by e.showing desc, e.created_at desc
     limit 50;
end;
$$;

grant execute on function public.platform_events_all to authenticated;

-- -------------------------------------------------------------- writing one

drop function if exists public.save_platform_event(
  uuid, text, text, text, text, text, text, jsonb, date, boolean,
  text, text, text, text);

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
  note text default '',
  action_look text default 'blue',
  action_colour text default null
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
  press text := coalesce(nullif(btrim(lower(coalesce(save_platform_event.action_look, ''))), ''), 'blue');
  face text := nullif(btrim(lower(coalesce(save_platform_event.action_colour, ''))), '');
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

  /* The six the site has, or one of its own. A name that is not one of
   * these would draw no button at all, and a band with no way in is the
   * one thing a band cannot be. */
  if press not in ('blue', 'green', 'gold', 'red', 'white', 'black', 'custom') then
    raise exception 'That is not one of the buttons.';
  end if;
  if press = 'custom' then
    if face is null then
      raise exception 'A custom button needs a colour.';
    end if;
    if face !~ '^#[0-9a-f]{6}$' then
      raise exception 'A button colour is six hex digits after a hash.';
    end if;
  else
    /* Dropped rather than kept: a colour left over from a custom button
     * is a value that means nothing and would come back on the next
     * change. */
    face := null;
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
       art_url, back_url, back_colour, note, action_look, action_colour, written_by)
    values (
      left(btrim(save_platform_event.tag), 40), left(btrim(save_platform_event.name), 80),
      left(btrim(coalesce(save_platform_event.blurb, '')), 240),
      btrim(save_platform_event.link), left(btrim(save_platform_event.action), 40), look, tidy,
      save_platform_event.until, coalesce(save_platform_event.showing, false),
      art, back, paint, left(btrim(coalesce(save_platform_event.note, '')), 80),
      press, face, me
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
      action_look = press,
      action_colour = face,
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

commit;
