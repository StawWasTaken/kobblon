/*
 * A let-off is remembered, so the hundredth time is not as free as the first.
 *
 * Staw swore repeatedly, in voice and in both chats, and expected something
 * to happen. Nothing did, and reading the ladder, nothing was the correct
 * answer: plain profanity at nobody breaks none of the eleven rules, the
 * patterns star it out, and Kobby judges it as breaking no rule.
 *
 * Underneath that sat a worse one, which is the reason this is a migration
 * and not a line in the policies page. A `nothing` outcome writes an
 * `ai_reviews` row and no `violation`. Nothing reads `ai_reviews` back into
 * the ladder - `behaviour_score` counts violations and chat timeouts and
 * nothing else. So the band never moves on a let-off, and a gravity 1 rule
 * can never escalate by itself: spam, cheating and copyright are decorative
 * unless somebody already has a record from a heavier rule. The applications
 * session suggested a gravity 1 "keep it clean" rule would start costing a
 * warning once the band slips. It would not. Nothing would ever slip it.
 *
 * So the let-off is counted. Staw: make repeats bite, and fix the dead rung.
 *
 * What is counted, and what is not, because this is the part that could go
 * badly wrong: **only a line somebody noticed.** Every ordinary line a
 * person types is a `nothing` review, so counting all of them would warn
 * the whole platform inside an hour. A line counts when the patterns
 * already masked it, or when Kobby named a real rule and the ladder still
 * came out at nothing. Saying hello a hundred times costs nothing, which is
 * right.
 *
 * The threshold is a setting rather than a number in here, so Staw can move
 * it without another migration.
 */

begin;

-- ------------------------------------------------------- who, and whether

/*
 * `ai_reviews` never recorded who it was about. It did not need to while
 * nothing read it back; it does now, and a count that has to join through
 * `chat_to_read` by a text id is a count that gets slower every week.
 */
alter table public.ai_reviews add column if not exists who uuid;

/*
 * Whether anybody noticed. Set when the patterns masked the line, or when
 * Kobby named a rule that exists. A plain let-off is left false and is
 * never counted against anybody.
 */
alter table public.ai_reviews add column if not exists noticed boolean not null default false;

create index if not exists ai_reviews_let_offs
  on public.ai_reviews (who, created_at desc)
  where decision = 'nothing' and noticed;

alter table public.ai_settings
  add column if not exists let_off_limit integer not null default 5
  check (let_off_limit between 1 and 100);

comment on column public.ai_settings.let_off_limit is
  'How many noticed let-offs in a day before the next one is a warning.';

-- -------------------------------------------------------------- the count

/**
 * How many times lately Kobby read something of theirs, noticed it, and let
 * it go anyway.
 *
 * Counted from the last time a superadmin cleared the record, the same as
 * `behaviour_score`: a bar put back to a hundred that still carries
 * yesterday's let-offs is not cleared.
 */
create or replace function public.let_off_lately(
  target uuid,
  within interval default '24 hours'
) returns integer
language sql stable security definer
set search_path = public, extensions as $$
  with cleared as (
    select coalesce(
      (select max(r.created_at) from public.behaviour_resets r where r.who = target),
      '-infinity'::timestamptz
    ) as at
  )
  select count(*)::integer
    from public.ai_reviews a, cleared c
   where a.who = target
     and a.decision = 'nothing'
     and a.noticed
     and a.created_at > now() - within
     and a.created_at > c.at
$$;

revoke all on function public.let_off_lately(uuid, interval) from public;
grant execute on function public.let_off_lately(uuid, interval) to authenticated;

commit;
