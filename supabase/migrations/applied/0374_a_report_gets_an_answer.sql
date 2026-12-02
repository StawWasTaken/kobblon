begin;

/*
 * Telling somebody their report was acted on.
 *
 * Staw: "also tell people in notifications when we actually acted on
 * their report". A report went into the console and nothing ever came
 * back out of it. The person who took the trouble to report something
 * had no way of knowing whether anybody had looked, which teaches people
 * that reporting is shouting into a cupboard - and a platform that wants
 * reports has to answer them.
 *
 * **A trigger on the row rather than a line in each function.** There are
 * three ways a report is settled today - `judge_report` for the console's
 * decisions, `settle_report` for a flip by hand, and the same function
 * again for a machine verdict - and a fourth will be written one day. The
 * event that matters is the row leaving 'open', so that is what is
 * watched. A copy of this in each function is three copies that will
 * become four, and the fourth is the one that forgets.
 *
 * **What it does not say.** Not who was reported, not what was decided
 * about them, not whether anybody was suspended. The reporter is owed an
 * answer about their own report, not a window into somebody else's
 * standing - and a notification that reads "we suspended them" is a
 * notification that gets screenshotted.
 *
 * Only `actioned`. A dismissal is deliberately silent here: Staw asked
 * for "when we actually acted on their report", and a notification
 * saying "we decided it was nothing" picks a fight with somebody who was
 * trying to help.
 */

set search_path = public, extensions;

-- ----------------------------------------------------------- a new kind

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in (
    'friend_request', 'friend_accepted', 'best_friend_request',
    'best_friend_accepted', 'space_like', 'space_visit', 'message',
    'system', 'event_started', 'world_updated', 'content_removed',
    'forum_reply', 'forum_staff', 'world_invite', 'party_invite',
    'report_handled'
  ));

-- ------------------------------------------------------------ the answer

create or replace function public.a_report_was_acted_on()
returns trigger language plpgsql security definer
set search_path = public, extensions as $$
begin
  /*
   * The event, named exactly: a report that was open and is now actioned.
   * Not "the row was updated and the status is actioned", which fires
   * again every time a note is added to a report that was settled last
   * week.
   */
  if new.status <> 'actioned' or coalesce(old.status, '') = 'actioned' then
    return null;
  end if;

  /* Nobody is told they acted on their own report. */
  if new.reporter_id is null or new.reporter_id = new.handled_by then
    return null;
  end if;

  insert into public.notifications (user_id, kind, actor_id, body)
  values (
    new.reporter_id,
    'report_handled',
    null,
    'Thanks for the report. We looked at it and acted on it.'
  );

  return null;
end $$;

drop trigger if exists z_a_report_was_acted_on on public.reports;
create trigger z_a_report_was_acted_on
  after update of status on public.reports
  for each row execute function public.a_report_was_acted_on();

commit;
