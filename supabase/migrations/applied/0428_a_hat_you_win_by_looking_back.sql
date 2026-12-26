/*
 * The Brixback hat: an item nobody can buy.
 *
 * Staw wants ACCS-1608 given to everybody who watches their Brixback,
 * and the Catalog's buy button to send you to Brixback instead of
 * taking your Brix.
 *
 * Nothing recorded who had watched theirs. `brixback(for_year)` is a
 * pure read of what somebody did that year and writes nothing, so
 * "everybody who did Brixback" had no answer in the data and neither
 * did the backfill. So this adds the record, grants from it, and gives
 * the hat to every account that exists today, because Brixback 2026 is
 * open to all of them and Staw would rather be generous than exact
 * about a thing nobody could have known to record.
 *
 * It does NOT write a finished row for those people. Saying they
 * watched it when nobody knows whether they did would be a lie stored
 * in a table, and `finish_brixback` would then never fire for them.
 * They get the hat; the record stays honest and fills itself in.
 */

begin;

/*
 * How you come by it, when buying is not how.
 *
 * Null is every item that has ever existed: you pay and it is yours.
 * A value means the Catalog must not sell it and should say where it
 * comes from instead.
 *
 * A column rather than ACCS-1608 written into the website, because the
 * next one of these is a certainty and a hardcoded id is a thing the
 * applications cannot see.
 */
alter table public.avatar_items
  add column if not exists earned_by text;

alter table public.avatar_items
  drop constraint if exists avatar_item_earned_by_is_known;
alter table public.avatar_items
  add constraint avatar_item_earned_by_is_known
  check (earned_by is null or earned_by in ('brixback'));

comment on column public.avatar_items.earned_by is
  'Null means it is for sale. Otherwise what wins it, and the Catalog '
  'sends you there rather than selling it.';

/*
 * Who has reached the end of their Brixback.
 *
 * A row per person per year, so 2027 is its own thing and the hat it
 * carries is its own hat.
 */
create table if not exists public.brixback_finished (
  user_id uuid not null references public.profiles(id) on delete cascade,
  year int not null,
  at timestamptz not null default now(),
  primary key (user_id, year)
);

/*
 * The grants, in the same file as the table.
 *
 * This project has twice written a policy with no grant and shipped a
 * table that read as carefully protected and was simply unreachable.
 * A policy picks the rows; a grant decides whether the role may touch
 * the table at all, and a new table has none.
 */
grant select on public.brixback_finished to authenticated;
grant select on public.brixback_finished to anon;

alter table public.brixback_finished enable row level security;

drop policy if exists brixback_finished_read on public.brixback_finished;
create policy brixback_finished_read on public.brixback_finished
  for select using (user_id = auth.uid());

comment on table public.brixback_finished is
  'Who reached the end of their Brixback, and when. Written only by '
  'finish_brixback.';

/*
 * A kind for winning something.
 *
 * `notifications.kind` is text with a check constraint listing every
 * kind that exists, so a new one is refused by the table and not by
 * anything a reader would think to look at. The migration applies
 * cleanly and the function throws for every person who calls it: the
 * first run of `finish_brixback` under a real signed-in identity is
 * what found this, and nothing short of that would have.
 *
 * Added here rather than in the file that sends one, so the kind
 * exists before anything writes it.
 */
alter table public.notifications
  drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind = any (array[
    'friend_request', 'friend_accepted', 'best_friend_request',
    'best_friend_accepted', 'space_like', 'space_visit', 'message',
    'system', 'event_started', 'world_updated', 'content_removed',
    'forum_reply', 'forum_staff', 'world_invite', 'party_invite',
    'report_handled', 'brixback_prize'
  ]));

/*
 * A kind for winning something.
 *
 * `notifications.kind` is text with a check constraint listing every
 * kind that exists, so a new one is refused by the table and not by
 * anything a reader would think to look at. The migration applies
 * cleanly and the function throws for every person who calls it: the
 * first run of `finish_brixback` under a real signed-in identity is
 * what found this, and nothing short of that would have.
 *
 * Added here rather than in the file that sends one, so the kind
 * exists before anything writes it.
 */
alter table public.notifications
  drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check check (kind = any (array[
    'friend_request', 'friend_accepted', 'best_friend_request',
    'best_friend_accepted', 'space_like', 'space_visit', 'message',
    'system', 'event_started', 'world_updated', 'content_removed',
    'forum_reply', 'forum_staff', 'world_invite', 'party_invite',
    'report_handled', 'brixback_prize'
  ]));

commit;
