begin;

/*
 * What a flick was missing: a number, people talking under it, a way to
 * say "not this one", and a way for its owner to fix the caption.
 *
 * Staw's list, in his words: "i want that each flick has its own ID, like
 * what we did for items"; buttons down the side being "reactions,
 * comments, share"; and a more button with "'not interested', report,
 * take down (if superadmin only) and edit if u are the owner of the
 * flick".
 *
 * The number was already there - 0395 gave `flicks.content_id` off the
 * same sequence as everything else that has a page - so what is new here
 * is being able to *look one up by it*, which is what makes it a number
 * people can paste rather than a column nobody reads.
 */

set search_path = public, extensions;

/* ------------------------------------------------------------- comments */

/*
 * One level, like a wall post's replies and for the same reason: a reply
 * to a reply is a thread, and a thread under a flick is a forum, which
 * this platform already has.
 */
create table if not exists public.flick_comments (
  id bigint primary key generated always as identity,
  flick_id uuid not null references public.flicks on delete cascade,
  author_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 400),
  is_removed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists flick_comments_by_flick
  on public.flick_comments (flick_id, created_at)
  where not is_removed;

/* ------------------------------------------------ not interested, thanks */

/*
 * "Not interested" is a row, unlike the feed's `seen` list, which is the
 * client's memory.
 *
 * The difference is what each one is for. `seen` says "you have had this
 * one this time" and may be forgotten the moment the tab shuts - coming
 * back tomorrow to a reshuffled feed is what anybody expects. This says
 * "do not show me this again", and a preference that forgets itself on a
 * reload is not a preference, it is an annoyance with a button.
 */
create table if not exists public.flick_hidden (
  flick_id uuid not null references public.flicks on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now(),
  primary key (flick_id, user_id)
);

/*
 * Grants beside the tables, both of them - the fourth trap in CLAUDE.md,
 * which has cost this project a fortnight twice.
 *
 * Comments are readable by a signed-out visitor, because a flick's link
 * is a link somebody sends a friend and the talk under it is part of
 * what they were sent. What you have hidden is yours alone.
 */
grant select on public.flick_comments to anon, authenticated;
grant select on public.flick_hidden to authenticated;

alter table public.flick_comments enable row level security;
alter table public.flick_hidden enable row level security;

drop policy if exists flick_comments_read on public.flick_comments;
create policy flick_comments_read on public.flick_comments for select
  using (not is_removed or author_id = auth.uid());

drop policy if exists flick_hidden_read_mine on public.flick_hidden;
create policy flick_hidden_read_mine on public.flick_hidden for select
  to authenticated using (user_id = auth.uid());

comment on table public.flick_comments is 'What people said under a flick. One level.';
comment on table public.flick_hidden is 'Flicks somebody asked not to be shown again.';

/* ----------------------------------------------------------- saying one */

create or replace function public.comment_on_flick(which uuid, body text)
returns bigint
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        made bigint;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if body is null or char_length(btrim(body)) = 0 then
    raise exception 'Say something first!';
  end if;

  if not exists (select 1 from public.flicks f where f.id = which and not f.is_removed) then
    raise exception 'That flick is gone.';
  end if;

  insert into public.flick_comments (flick_id, author_id, body)
  values (which, me, btrim(body))
  returning id into made;

  return made;
end
$$;

/*
 * Taking one down: the person who wrote it, the flick's owner, or a
 * moderator. The same three who may remove a wall post, and the same
 * reasoning - it is your words, your flick, or the platform's problem.
 */
create or replace function public.remove_flick_comment(which bigint)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        gone bigint;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  update public.flick_comments c
     set is_removed = true
   where c.id = which
     and not c.is_removed
     and (
       c.author_id = me
       or public.is_moderator()
       or exists (select 1 from public.flicks f
                   where f.id = c.flick_id and f.owner_id = me)
     )
   returning c.id into gone;

  if gone is null then raise exception 'That is not yours to remove.'; end if;
end
$$;

create or replace function public.flick_talk(which uuid, how_many int default 100)
returns table (
  id bigint, body text, created_at timestamptz,
  author_id uuid, author_username text, author_display_name text,
  author_avatar_url text, mine boolean)
language sql stable security definer
set search_path = public, extensions as $$
  select c.id, c.body, c.created_at,
         c.author_id, p.username, p.display_name, p.avatar_url,
         c.author_id = auth.uid()
    from public.flick_comments c
    join public.profiles p on p.id = c.author_id
   where c.flick_id = which and not c.is_removed
   order by c.created_at
   limit greatest(1, least(coalesce(how_many, 100), 200))
$$;

grant execute on function public.comment_on_flick(uuid, text) to authenticated;
grant execute on function public.remove_flick_comment(bigint) to authenticated;
grant execute on function public.flick_talk(uuid, int) to anon, authenticated;

/* ------------------------------------------------------- not interested */

create or replace function public.hide_flick(which uuid, hidden boolean default true)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;

  if hidden then
    insert into public.flick_hidden (flick_id, user_id) values (which, me)
    on conflict (flick_id, user_id) do nothing;
  else
    delete from public.flick_hidden where flick_id = which and user_id = me;
  end if;
end
$$;

grant execute on function public.hide_flick(uuid, boolean) to authenticated;

/* ------------------------------------------------------------- fixing one */

/*
 * The caption and the track, and nothing else.
 *
 * Not the pictures. Changing what is in a flick after people have reacted
 * to it and talked under it turns their words into a reply to something
 * they never saw - the same reason a forum post keeps its attachments.
 * Take it down and post the one you meant.
 *
 * `null` for the track takes it off; passing the one it already has
 * leaves it. There is no way to say "leave the caption alone" separately,
 * because the card always sends both and a half-update is a thing nobody
 * can see the result of.
 */
create or replace function public.edit_flick(
  which uuid, caption text default null, audio uuid default null)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare me uuid := auth.uid();
        is_pictures boolean;
        touched uuid;
        /*
         * The caption, tidied, under a name that is not also a column.
         *
         * Written `set caption = nullif(btrim(caption), '')` first, which
         * raises "column reference caption is ambiguous" - plpgsql cannot
         * tell the parameter from the column being set. It is worth the
         * note because of *how* that showed up: the ownership check below
         * never ran, so the test proving a stranger cannot edit somebody
         * else's flick passed on the wrong error. A refusal is only
         * tested when you have read the reason it gave.
         *
         * A DECLARE default has no table in scope, so the same expression
         * is unambiguous here.
         */
        said text := nullif(btrim(caption), '');
begin
  if me is null then raise exception 'Sign in first.'; end if;

  select exists (
    select 1 from public.flick_items i
     where i.flick_id = which and i.kind = 'shot'
  ) into is_pictures;

  /* A clip carries its own sound. The same refusal `publish_flick` makes,
     and it has to be made twice or the edit is a way round it. */
  if audio is not null and not is_pictures then
    raise exception 'A clip already has its own sound.';
  end if;

  if audio is not null and not exists (
    select 1 from public.assets a
     where a.id = audio and a.kind = 'audio'
       and a.is_public and a.status = 'approved'
  ) then
    raise exception 'Pick a track from the marketplace.';
  end if;

  update public.flicks f
     set caption = said,
         audio_id = audio
   where f.id = which and f.owner_id = me and not f.is_removed
   returning f.id into touched;

  if touched is null then raise exception 'That is not yours to change.'; end if;
end
$$;

grant execute on function public.edit_flick(uuid, text, uuid) to authenticated;

commit;
