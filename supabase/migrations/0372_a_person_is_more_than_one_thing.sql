begin;

/*
 * Up to three roles on the forum, instead of one.
 *
 * Staw: "make it so on the forum you can have multiple roles (up to 3)".
 * `forum_profiles.tag` held exactly one, which meant somebody who builds
 * and moderates and writes tutorials had to pick which of the three they
 * were that week.
 *
 * Three is the cap and it is enforced in two places on purpose. The
 * function refuses a fourth with a sentence somebody can read; a trigger
 * refuses a fourth however the row got there. The function is the message
 * and the trigger is the rule - a check that only lives in the function
 * is a check that a future writer forgets.
 *
 * `forum_profiles.tag` stays, and is written with the first of the
 * chosen roles by the one function that writes any of this, so nothing
 * reading the old column reads a lie. Nothing in this repository reads it
 * any more: the table below is where roles live.
 */

set search_path = public, extensions;

-- ------------------------------------------------------- where they live

create table if not exists public.forum_profile_tags (
  user_id uuid not null references public.profiles on delete cascade,
  code text not null references public.forum_tags (code) on delete cascade,
  /** The order somebody put them in, so the first one is the first one. */
  position smallint not null default 0,
  primary key (user_id, code)
);

create index if not exists forum_profile_tags_by_user
  on public.forum_profile_tags (user_id, position);

alter table public.forum_profile_tags enable row level security;

/*
 * The grant, in the same file as the table and the policy.
 *
 * A policy decides which rows a role may see; a grant decides whether the
 * role may touch the table at all, and a new table has no grants. This
 * project has shipped two tables that were carefully policed and simply
 * unreachable.
 */
grant select on public.forum_profile_tags to anon, authenticated;
revoke insert, update, delete on public.forum_profile_tags from anon, authenticated;

drop policy if exists forum_profile_tags_are_public on public.forum_profile_tags;
create policy forum_profile_tags_are_public
  on public.forum_profile_tags for select using (true);

-- ---------------------------------------------------------- three, at most

create or replace function public.forum_tags_are_three_at_most()
returns trigger language plpgsql security definer
set search_path = public, extensions as $$
begin
  if (select count(*) from public.forum_profile_tags where user_id = new.user_id) > 3 then
    raise exception 'Three roles at most.';
  end if;
  return null;
end $$;

drop trigger if exists z_forum_tags_are_three_at_most on public.forum_profile_tags;
create trigger z_forum_tags_are_three_at_most
  after insert or update on public.forum_profile_tags
  for each row execute function public.forum_tags_are_three_at_most();

-- ---------------------------------------------------- what was already set

/* Whoever had one keeps it, as their first. */
insert into public.forum_profile_tags (user_id, code, position)
select f.user_id, f.tag, 0
  from public.forum_profiles f
 where f.tag is not null
on conflict (user_id, code) do nothing;

-- -------------------------------------------------------------- reading

/**
 * The codes somebody chose, in their own order.
 *
 * The automatic `staff` tag is not in here and never was: staff wear the
 * k beside their name through `name_marks`, and saying it twice in one
 * line is saying it twice.
 */
create or replace function public.forum_tag_codes(in_user uuid)
returns text[]
language sql stable security definer
set search_path = public, extensions as $$
  select coalesce(array_agg(t.code order by t.position, t.code), '{}')
    from public.forum_profile_tags t
   where t.user_id = in_user;
$$;

/** The same, as the words themselves, for a page that has to draw them. */
create or replace function public.forum_tag_labels(in_user uuid)
returns text[]
language sql stable security definer
set search_path = public, extensions as $$
  select coalesce(array_agg(g.label order by t.position, g.label), '{}')
    from public.forum_profile_tags t
    join public.forum_tags g on g.code = t.code
   where t.user_id = in_user;
$$;

grant execute on function public.forum_tag_codes(uuid) to anon, authenticated;
grant execute on function public.forum_tag_labels(uuid) to anon, authenticated;

/*
 * The old single-label lookup, kept and pointed at the new table.
 *
 * Nothing in this repository calls it after this migration. It stays
 * because something outside this repository might, and a function left
 * reading a column that is no longer the truth is how two windows start
 * disagreeing.
 */
create or replace function public.forum_tag_label(in_user uuid)
returns text
language sql stable security definer
set search_path = public, extensions as $$
  select (public.forum_tag_labels(in_user))[1];
$$;

-- ------------------------------------------------------------- writing

/*
 * One writer, and it takes an array now.
 *
 * The old two-argument form is dropped rather than left beside this one:
 * two functions writing the same roles is the shape that lets a caller
 * quietly set one role and wipe the other two.
 */
drop function if exists public.set_forum_profile(text, text);

create or replace function public.set_forum_profile(
  in_tags text[] default null,
  in_bio text default null
)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  wanted text[];
  one text;
  at smallint := 0;
  words text;
  had text;
  now_says text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;

  /* Empty strings out, duplicates out, order kept. */
  select coalesce(array_agg(distinct_code order by first_seen), '{}')
    into wanted
    from (
      select code as distinct_code, min(ord) as first_seen
        from unnest(coalesce(in_tags, '{}')) with ordinality as t(code, ord)
       where nullif(trim(code), '') is not null
       group by code
    ) tidy;

  if array_length(wanted, 1) > 3 then
    raise exception 'Three roles at most.';
  end if;

  foreach one in array wanted loop
    if not exists (select 1 from public.forum_tags where code = one) then
      raise exception 'There is no such role.';
    end if;
    if exists (select 1 from public.forum_tags where code = one and automatic) then
      raise exception 'That one is given, not chosen.';
    end if;
  end loop;

  words := nullif(trim(coalesce(in_bio, '')), '');
  if words is not null and char_length(words) > 500 then
    raise exception 'Five hundred characters at most.';
  end if;

  select bio into had from public.forum_profiles where user_id = auth.uid();

  insert into public.forum_profiles (user_id, tag, bio, updated_at)
  values (auth.uid(), wanted[1], words, now())
  on conflict (user_id) do update
    set tag = excluded.tag, bio = excluded.bio, updated_at = now();

  delete from public.forum_profile_tags
   where user_id = auth.uid()
     and not (code = any (wanted));

  foreach one in array wanted loop
    insert into public.forum_profile_tags (user_id, code, position)
    values (auth.uid(), one, at)
    on conflict (user_id, code) do update set position = excluded.position;
    at := at + 1;
  end loop;

  /*
   * Read the stored words back rather than queueing what was typed: the
   * censor runs on the way in, so the machine should read what a stranger
   * will actually see.
   */
  select bio into now_says from public.forum_profiles where user_id = auth.uid();

  if coalesce(now_says, '') <> '' and now_says is distinct from had then
    insert into public.names_to_read (who, kind, body)
    values (auth.uid(), 'forum_bio', now_says);
  end if;
end $$;

grant execute on function public.set_forum_profile(text[], text) to authenticated;

-- ------------------------------------------------------- the forum profile

create or replace function public.forum_profile(in_username text)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  marks text[],
  tags text[],
  tag_labels text[],
  bio text,
  bio_is_own boolean,
  discord text,
  joined_at timestamptz,
  topic_count integer,
  post_count integer,
  is_me boolean
)
language sql stable security definer
set search_path = public, extensions as $$
  select p.id,
         p.username,
         coalesce(p.display_name, p.username),
         p.avatar_url,
         public.name_marks(p.id),
         array_remove(
           array[case when public.wears_staff_badge(p.id) then 'staff' end],
           null
         ) || public.forum_tag_codes(p.id),
         array_remove(
           array[case when public.wears_staff_badge(p.id)
                      then (select label from public.forum_tags where code = 'staff') end],
           null
         ) || public.forum_tag_labels(p.id),
         coalesce(f.bio, p.bio),
         (f.bio is not null),
         public.discord_handle_of(p.id),
         p.created_at,
         (select count(*)::integer from public.forum_topics t
           where t.author_id = p.id and not t.is_removed),
         (select count(*)::integer from public.forum_posts r
           where r.author_id = p.id and not r.is_removed),
         coalesce(p.id = auth.uid(), false)
    from public.profiles p
    left join public.forum_profiles f on f.user_id = p.id
   where lower(p.username) = lower(in_username);
$$;

grant execute on function public.forum_profile(text) to anon, authenticated;

-- ------------------------------------------------- the five that draw a name

/*
 * Every function that returns an author returns `author_tags text[]` now
 * rather than one `author_tag`. They are dropped and recreated because
 * `create or replace function` will not change a return table - the same
 * note 0281 and 0300 left, and the same reason.
 */
drop function if exists public.forum_replies(bigint, integer, integer);

create function public.forum_replies(in_topic bigint, in_limit integer DEFAULT 50, in_offset integer DEFAULT 0)
 RETURNS TABLE(id bigint, topic_id bigint, body text, images text[], reply_to bigint, reply_to_name text, is_removed boolean, like_count integer, created_at timestamp with time zone, edited_at timestamp with time zone, is_answer boolean, author_id uuid, author_username text, author_name text, author_avatar text, author_is_verified boolean, author_is_admin boolean, author_is_moderator boolean, author_tags text[], liked boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  select r.id, r.topic_id, r.body, r.images,
         r.reply_to, coalesce(q.display_name, q.username),
         r.is_removed, r.like_count, r.created_at, r.edited_at,
         (t.answer_id = r.id),
         p.id, p.username, coalesce(p.display_name, p.username), p.avatar_url,
         coalesce(p.is_verified, false), coalesce(p.is_admin, false),
         coalesce(p.is_moderator, false),
         public.forum_tag_labels(p.id),
         exists (
           select 1 from public.forum_likes l
            where l.target_type = 'post' and l.target_id = r.id
              and l.user_id = auth.uid()
         )
    from public.forum_posts r
    join public.forum_topics t on t.id = r.topic_id
    join public.profiles p on p.id = r.author_id
    left join public.forum_posts o on o.id = r.reply_to
    left join public.profiles q on q.id = o.author_id
   where r.topic_id = in_topic
     and (not r.is_removed or r.author_id = auth.uid() or public.is_moderator())
   order by (t.answer_id = r.id) desc, r.created_at
   limit greatest(1, least(coalesce(in_limit, 50), 100))
  offset greatest(0, coalesce(in_offset, 0));
$function$;

grant execute on function public.forum_replies(bigint, integer, integer) to anon, authenticated;

drop function if exists public.forum_search(text, text, integer, integer);

create function public.forum_search(in_terms text, in_category text DEFAULT NULL::text, in_limit integer DEFAULT 20, in_offset integer DEFAULT 0)
 RETURNS TABLE(id bigint, category text, category_name text, title text, body text, images text[], status text, is_pinned boolean, is_locked boolean, is_removed boolean, view_count integer, reply_count integer, like_count integer, answer_id bigint, last_post_at timestamp with time zone, created_at timestamp with time zone, author_id uuid, author_username text, author_name text, author_avatar text, author_is_verified boolean, author_is_admin boolean, author_is_moderator boolean, author_tags text[], liked boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  with asked as (
    select websearch_to_tsquery('english', coalesce(in_terms, '')) as q
  )
  select t.id, t.category, c.name,
         t.title, t.body, t.images,
         t.status, t.is_pinned, t.is_locked, t.is_removed,
         t.view_count, t.reply_count, t.like_count,
         t.answer_id, t.last_post_at, t.created_at,
         p.id, p.username, coalesce(p.display_name, p.username), p.avatar_url,
         coalesce(p.is_verified, false), coalesce(p.is_admin, false),
         coalesce(p.is_moderator, false),
         public.forum_tag_labels(p.id),
         exists (
           select 1 from public.forum_likes l
            where l.target_type = 'topic' and l.target_id = t.id
              and l.user_id = auth.uid()
         )
    from public.forum_topics t
    join public.forum_categories c on c.slug = t.category
    join public.profiles p on p.id = t.author_id
    cross join asked
   where not t.is_removed
     and not c.is_hidden
     and asked.q is not null
     and numnode(asked.q) > 0
     and (in_category is null or t.category = in_category)
     and (
       (
         setweight(to_tsvector('english', coalesce(t.title, '')), 'A') ||
         setweight(to_tsvector('english', coalesce(t.body, '')), 'B')
       ) @@ asked.q
       or exists (
         select 1 from public.forum_posts r
          where r.topic_id = t.id
            and not r.is_removed
            and to_tsvector('english', coalesce(r.body, '')) @@ asked.q
       )
     )
   order by
     ts_rank(
       setweight(to_tsvector('english', coalesce(t.title, '')), 'A') ||
       setweight(to_tsvector('english', coalesce(t.body, '')), 'B'),
       asked.q
     ) desc,
     t.last_post_at desc
   limit greatest(1, least(coalesce(in_limit, 20), 50))
  offset greatest(0, coalesce(in_offset, 0));
$function$;

grant execute on function public.forum_search(text, text, integer, integer) to anon, authenticated;

drop function if exists public.forum_staff_topics(text, text, integer, integer);

create function public.forum_staff_topics(in_which text DEFAULT 'all'::text, in_category text DEFAULT NULL::text, in_limit integer DEFAULT 60, in_offset integer DEFAULT 0)
 RETURNS TABLE(id bigint, category text, category_name text, title text, body text, images text[], status text, is_pinned boolean, is_locked boolean, is_removed boolean, view_count integer, reply_count integer, like_count integer, answer_id bigint, last_post_at timestamp with time zone, created_at timestamp with time zone, author_id uuid, author_username text, author_name text, author_avatar text, author_is_verified boolean, author_is_admin boolean, author_is_moderator boolean, author_tags text[], liked boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  if not public.is_moderator() then
    raise exception 'This is staff only.' using errcode = '42501';
  end if;

  return query
  select t.id, t.category, c.name,
         t.title, t.body, t.images,
         t.status, t.is_pinned, t.is_locked, t.is_removed,
         t.view_count, t.reply_count, t.like_count,
         t.answer_id, t.last_post_at, t.created_at,
         p.id, p.username, coalesce(p.display_name, p.username), p.avatar_url,
         coalesce(p.is_verified, false), coalesce(p.is_admin, false),
         coalesce(p.is_moderator, false),
         public.forum_tag_labels(p.id),
         false
    from public.forum_topics t
    join public.forum_categories c on c.slug = t.category
    join public.profiles p on p.id = t.author_id
   where (in_category is null or t.category = in_category)
     and case in_which
           when 'removed' then t.is_removed
           when 'locked' then t.is_locked and not t.is_removed
           when 'pinned' then t.is_pinned and not t.is_removed
           when 'live' then not t.is_removed
           else true
         end
   order by t.created_at desc
   limit least(greatest(coalesce(in_limit, 60), 1), 200)
  offset greatest(coalesce(in_offset, 0), 0);
end $function$;

grant execute on function public.forum_staff_topics(text, text, integer, integer) to anon, authenticated;

drop function if exists public.forum_topic(bigint);

create function public.forum_topic(in_id bigint)
 RETURNS TABLE(id bigint, category text, category_name text, category_kind text, title text, body text, images text[], status text, status_at timestamp with time zone, status_by_name text, is_pinned boolean, is_locked boolean, is_removed boolean, view_count integer, reply_count integer, like_count integer, answer_id bigint, last_post_at timestamp with time zone, created_at timestamp with time zone, edited_at timestamp with time zone, author_id uuid, author_username text, author_name text, author_avatar text, author_is_verified boolean, author_is_admin boolean, author_is_moderator boolean, author_tags text[], liked boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  select t.id, t.category, c.name, c.kind,
         t.title, t.body, t.images,
         t.status, t.status_at, s.display_name,
         t.is_pinned, t.is_locked, t.is_removed,
         t.view_count, t.reply_count, t.like_count,
         t.answer_id, t.last_post_at, t.created_at, t.edited_at,
         p.id, p.username, coalesce(p.display_name, p.username), p.avatar_url,
         coalesce(p.is_verified, false), coalesce(p.is_admin, false),
         coalesce(p.is_moderator, false),
         public.forum_tag_labels(p.id),
         exists (
           select 1 from public.forum_likes l
            where l.target_type = 'topic' and l.target_id = t.id
              and l.user_id = auth.uid()
         )
    from public.forum_topics t
    join public.forum_categories c on c.slug = t.category
    join public.profiles p on p.id = t.author_id
    left join public.profiles s on s.id = t.status_by
   where t.id = in_id
     and (not t.is_removed or t.author_id = auth.uid() or public.is_moderator());
$function$;

grant execute on function public.forum_topic(bigint) to anon, authenticated;

drop function if exists public.forum_topics_list(text, text, integer, integer, boolean);

create function public.forum_topics_list(in_category text DEFAULT NULL::text, in_sort text DEFAULT 'active'::text, in_limit integer DEFAULT 20, in_offset integer DEFAULT 0, in_unanswered boolean DEFAULT false)
 RETURNS TABLE(id bigint, category text, category_name text, title text, body text, images text[], status text, is_pinned boolean, is_locked boolean, is_removed boolean, view_count integer, reply_count integer, like_count integer, answer_id bigint, last_post_at timestamp with time zone, created_at timestamp with time zone, author_id uuid, author_username text, author_name text, author_avatar text, author_is_verified boolean, author_is_admin boolean, author_is_moderator boolean, author_tags text[], liked boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  select t.id, t.category, c.name,
         t.title, t.body, t.images,
         t.status, t.is_pinned, t.is_locked, t.is_removed,
         t.view_count, t.reply_count, t.like_count,
         t.answer_id, t.last_post_at, t.created_at,
         p.id, p.username, coalesce(p.display_name, p.username), p.avatar_url,
         coalesce(p.is_verified, false), coalesce(p.is_admin, false),
         coalesce(p.is_moderator, false),
         public.forum_tag_labels(p.id),
         exists (
           select 1 from public.forum_likes l
            where l.target_type = 'topic' and l.target_id = t.id
              and l.user_id = auth.uid()
         )
    from public.forum_topics t
    join public.forum_categories c on c.slug = t.category
    join public.profiles p on p.id = t.author_id
   where not t.is_removed
     and not c.is_hidden
     and (in_category is null or t.category = in_category)
     and (not in_unanswered or t.reply_count = 0)
   order by
     (in_category is not null and t.is_pinned) desc,
     case when in_sort = 'new' then t.created_at end desc nulls last,
     case when in_sort = 'helpful' then t.like_count end desc nulls last,
     case when in_sort = 'viewed' then t.view_count end desc nulls last,
     case when in_sort = 'interesting'
          then (t.like_count * 3 + t.reply_count * 2 + t.view_count)
          end desc nulls last,
     t.last_post_at desc
   limit greatest(1, least(coalesce(in_limit, 20), 50))
  offset greatest(0, coalesce(in_offset, 0));
$function$;

grant execute on function public.forum_topics_list(text, text, integer, integer, boolean) to anon, authenticated;

commit;
