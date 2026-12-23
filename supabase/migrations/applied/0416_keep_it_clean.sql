/*
 * A rule against swearing, which there was not one of.
 *
 * The applications session, round 116: Staw tested the system by
 * swearing repeatedly, in voice and in both chats, and expected
 * something to happen. Nothing did, and nothing was the correct answer.
 * `moderation_rules` had eleven rules and none of them was profanity, so
 * Kobby read a hundred repetitions of one word and correctly judged that
 * no rule was broken. `moderation_terms` starred it out and that was the
 * whole sanction.
 *
 * Staw, asked: "yeah add the keep it clean rule".
 *
 * Gravity 1 is the point. `what_kobby_may_do` floors gravity 1 at
 * nothing, so on a good record this still does nothing at all and no
 * child is suspended for one word. It starts costing a warning once a
 * band has slipped, and warnings move the band - which is the "at what
 * point" Staw was asking about.
 */
begin;

insert into public.moderation_rules (code, ord, title, body, gravity, channels, is_on)
values (
  'profanity', 12, 'Keep it clean',
  'Swearing is starred out rather than punished. Keep doing it after a '
    || 'warning and it counts against your record.',
  1, array['chat', 'voice'], true
)
on conflict (code) do update
  set ord = excluded.ord,
      title = excluded.title,
      body = excluded.body,
      gravity = excluded.gravity,
      channels = excluded.channels,
      is_on = excluded.is_on;

commit;
