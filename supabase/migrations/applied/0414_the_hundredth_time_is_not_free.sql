/*
 * Kobby counts the let-offs, and the hundredth one is a warning.
 *
 * 0413 gave `ai_reviews` a person and a "somebody noticed" flag, and gave
 * `ai_settings` a limit. This is the function that writes them and reads
 * them back: the whole of the change to what actually happens to anybody.
 *
 * The shape, in order:
 *
 * 1. Every review this function writes now carries `who`. It never did,
 *    which is why nothing could count anything.
 * 2. `noticed` is true when the patterns had already masked the line, or
 *    when Kobby named a rule that exists. An ordinary line nobody objected
 *    to is still a `nothing` row and is still never counted.
 * 3. When the outcome would be `nothing` and the line was noticed, the
 *    count is asked. Over the limit, the rung becomes `warned`, which
 *    writes a violation, which moves the band - and the band is what makes
 *    the *next* one cost more. That is the dead rung fixed: a gravity 1
 *    rule can now reach a warning on its own, where before it could not
 *    reach anything, ever.
 *
 * The rule a repetition warning is filed under is `spam` when Kobby named
 * none, because spam is the one that already says "no repeating the same
 * line". Not a new rule: Staw's case was already covered by the eleven, it
 * simply could not bite.
 *
 * Two things deliberately not done. A let-off is never a chat suspension on
 * its own: the escalation stops at a warning and the ladder takes it from
 * there on the next real rule. And nothing here touches staff, because the
 * `kobby_hands_off` return above it is still the first thing asked.
 */

begin;

create or replace function public.judge_chat_line(
  line_id bigint,
  breaks boolean,
  rule_code text default null,
  quote text default null,
  reason text default null,
  model text default null
) returns text
language plpgsql security definer
set search_path = public, extensions as $$
declare
  rules record;
  line record;
  rule record;
  band text;
  rung text;
  said text;
  why text;
  noticed boolean;
  let_offs integer;
begin
  if not (public.is_the_worker()
          or coalesce((select is_admin from public.profiles where id = auth.uid()), false)) then
    raise exception 'Only the moderation worker may do that.';
  end if;

  select * into rules from public.ai_settings where id;
  if not rules.is_on then raise exception 'AI moderation is off.'; end if;

  select * into line from public.chat_to_read where id = line_id;
  if line is null then return 'gone'; end if;

  -- Read, whatever happens below, and before anything can return early.
  update public.chat_to_read set read_at = now() where id = line_id;

  -- What it was shown, kept as it was stored: already censored by the
  -- patterns. Evidence is what somebody said, not a chance to print it
  -- back at them uncensored.
  said := left(coalesce(nullif(quote, ''), line.body), 500);

  if coalesce(breaks, false) and rule_code is not null then
    select * into rule from public.moderation_rules where code = rule_code and is_on;
  end if;

  /*
   * Did anybody notice. The patterns masking it is the profanity case;
   * a real rule named is everything else. A line that is neither is an
   * ordinary line and is never counted against anybody, however many of
   * them there are.
   */
  noticed := coalesce(line.was_masked, false) or rule is not null;

  -- --------------------------------------------- nothing against the rules

  if not coalesce(breaks, false) or rule_code is null then
    /*
     * The let-off that is not free.
     *
     * Only when somebody noticed, only over the limit, and only as far as
     * a warning. A person who has been starred out five times in a day and
     * carried on is not somebody the platform has nothing to say to.
     */
    if noticed and line.who is not null and not public.kobby_hands_off(line.who) then
      let_offs := public.let_off_lately(line.who);
    else
      let_offs := 0;
    end if;

    if let_offs >= rules.let_off_limit and rules.may_warn then
      select * into rule from public.moderation_rules where code = 'spam' and is_on;
      why := left('Let off ' || let_offs || ' times already today and still at it.', 300);

      insert into public.ai_reviews (subject, subject_id, who, noticed, decision, reason, model, looked_at)
      values ('message', line_id::text, line.who, true, 'warned', why, model, said);

      insert into public.violations
        (user_id, rule, action, reason, target_type, target_id, evidence)
      values (line.who, coalesce(rule.code, 'spam'), 'warning', why,
              case when line.kind = 'voice' then 'voice' else 'message' end,
              line.ref, said);

      insert into public.notifications (user_id, kind, body)
      values (line.who, 'system',
              'Keep it clean! You have been let off a few times today, so this one is a warning.');

      return 'warned';
    end if;

    insert into public.ai_reviews (subject, subject_id, who, noticed, decision, reason, model, looked_at)
    values ('message', line_id::text, line.who, noticed, 'nothing',
            left(coalesce(reason, 'Nothing against the rules.'), 500), model, said);
    return 'nothing';
  end if;

  -- --------------------------------------------------------- a rule, then

  if rule is null then
    -- A rule the model invented is not a rule. Recorded as unsure so
    -- somebody can see the model is answering off the list it was given.
    insert into public.ai_reviews (subject, subject_id, who, decision, reason, model, looked_at)
    values ('message', line_id::text, line.who, 'unsure',
            left('Named a rule that does not exist: ' || rule_code, 500), model, said);
    return 'unsure';
  end if;

  if line.who is null then return 'nothing'; end if;
  if not exists (select 1 from public.profiles where id = line.who) then return 'nothing'; end if;

  /*
   * Staff are not the machine's to judge, and that is not an error.
   * Recorded rather than returned silently: what Kobby thought about a
   * moderator's line is worth a person seeing.
   */
  if public.kobby_hands_off(line.who) then
    insert into public.ai_reviews (subject, subject_id, who, decision, reason, model, looked_at)
    values ('message', line_id::text, line.who, 'staff',
            left('Rule ' || rule.ord || ' (' || rule.code || '), but this account is '
                 || 'Kobblon''s own, the founder''s or a member of staff. Left for a person. '
                 || coalesce(reason, ''), 500),
            model, said);
    return 'staff';
  end if;

  band := public.behaviour_band(public.behaviour_score(line.who));
  rung := public.what_kobby_may_do(rule.gravity, band);

  -- Said out loud: the rung that quiets chat quiets voice with it.
  if line.kind = 'voice' and rung = 'quieted' then
    rung := 'quieted_voice';
  end if;

  why := left(coalesce(nullif(reason, ''), rule.title), 300);

  /*
   * A light rule that keeps coming back.
   *
   * This is the other half of the dead rung. Gravity 1 on a clean record
   * is `nothing`, so spam and cheating used to be unreachable however
   * often they were broken. Over the limit they reach a warning, and the
   * warning moves the band, and the band is what the ladder reads next
   * time.
   */
  if rung = 'nothing' then
    let_offs := public.let_off_lately(line.who);
    if let_offs >= rules.let_off_limit then
      rung := 'warned';
      why := left(why || ' Let off ' || let_offs || ' times already today.', 300);
    end if;
  end if;

  -- Struck out where it was said, before anything else happens.
  perform public.hide_what_was_said(line.kind, line.ref);

  insert into public.ai_reviews (subject, subject_id, who, noticed, decision, reason, model, looked_at)
  values ('message', line_id::text, line.who, true,
          case rung when 'quieted_voice' then 'quieted' else rung end,
          left('Rule ' || rule.ord || ' (' || rule.code || '), ' || band || ': ' || why, 500),
          model, said);

  if rung = 'nothing' then return 'nothing'; end if;

  -- A warning is a letter and a row on the record. Not just a letter: a
  -- warning nobody can count is a warning that never escalates.
  if rung = 'warned' then
    if not rules.may_warn then return 'blocked'; end if;
    insert into public.violations
      (user_id, rule, action, reason, target_type, target_id, evidence)
    values (line.who, rule.code, 'warning',
            'Rule ' || rule.ord || ': ' || rule.title || '. ' || why,
            case when line.kind = 'voice' then 'voice' else 'message' end,
            line.ref, said);
    insert into public.notifications (user_id, kind, body)
    values (line.who, 'system',
            left('A warning about rule ' || rule.ord || ': ' || rule.title || '.', 300));
    return 'warned';
  end if;

  if rung in ('quieted', 'quieted_voice') then
    if not rules.may_warn then return 'blocked'; end if;

    perform public.mute_chat(
      line.who, why, 'machine', said, rule.code, rule.gravity,
      case when rung = 'quieted_voice' then array['chat', 'voice'] else array['chat'] end);

    -- The heavier rung also leaves a mark on the bar, which a chat
    -- suspension on its own does only faintly and only for three weeks.
    if rung = 'quieted_voice' then
      insert into public.violations
        (user_id, rule, action, reason, target_type, target_id, blocks, evidence)
      values (line.who, rule.code, 'feature_block',
              'Rule ' || rule.ord || ': ' || rule.title || '. ' || why,
              case when line.kind = 'voice' then 'voice' else 'message' end,
              line.ref, array['chat', 'voice'], said);
    end if;

    return rung;
  end if;

  -- The top of the ladder, and the end of it.
  if not rules.may_suspend then return 'blocked'; end if;

  insert into public.violations
    (user_id, rule, action, reason, target_type, target_id, evidence)
  values (line.who, rule.code, 'suspension',
          'Rule ' || rule.ord || ': ' || rule.title || '. ' || why,
          case when line.kind = 'voice' then 'voice' else 'message' end,
          line.ref, said);

  update public.profiles set is_suspended = true where id = line.who;
  perform public.flag_account(
    line.who, 'Kobby judged this serious enough to suspend. Rule ' || rule.ord
              || ': ' || rule.title || '.', said);
  insert into public.notifications (user_id, kind, body)
  values (line.who, 'system',
          left('Your account has been suspended over rule ' || rule.ord || ': '
               || rule.title || '. A person reads every appeal.', 300));

  return 'suspended';
end $$;

commit;
