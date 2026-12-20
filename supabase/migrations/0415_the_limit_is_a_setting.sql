/*
 * The let-off limit is settable from the console.
 *
 * 0413 put `let_off_limit` on `ai_settings` and 0414 reads it. A number
 * only a migration can change is a number nobody changes, and this one is
 * a judgement call about how patient the platform is - which is Staw's,
 * not a decision to be buried in SQL.
 *
 * `set_ai_settings` gains an argument, so the old one is dropped first by
 * its exact signature. `create or replace` with a new parameter does not
 * replace anything: it makes a second function, and every call that passes
 * the old eight becomes ambiguous and starts failing. That is how a page
 * of switches stops working the day a setting is added to it.
 */

begin;

drop function if exists public.set_ai_settings(
  boolean, text, integer, integer, boolean, boolean, text, text
);

create or replace function public.set_ai_settings(
  turn_on boolean default null, how text default null,
  minutes integer default null, over integer default null,
  warn boolean default null, suspend boolean default null,
  which_model text default null, which_vision_model text default null,
  let_offs integer default null
)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'Only Kobblon sets the machine.';
  end if;

  update public.ai_settings
     set is_on = coalesce(turn_on, is_on),
         mode = coalesce(how, mode),
         after_minutes = coalesce(minutes, after_minutes),
         when_over = coalesce(over, when_over),
         may_warn = coalesce(warn, may_warn),
         may_suspend = coalesce(suspend, may_suspend),
         model = coalesce(nullif(btrim(coalesce(which_model, '')), ''), model),
         vision_model = coalesce(nullif(btrim(coalesce(which_vision_model, '')), ''), vision_model),
         /* Held to the column's own range rather than trusted: the console
            is a web page and a web page sends what it is told to send. */
         let_off_limit = coalesce(least(greatest(let_offs, 1), 100), let_off_limit),
         updated_at = now()
   where id;

  perform public.write_admin_log('ai-settings', null, jsonb_build_object(
    'on', turn_on, 'mode', how, 'minutes', minutes, 'over', over,
    'warn', warn, 'suspend', suspend, 'let_offs', let_offs
  ));
end;
$$;

grant execute on function public.set_ai_settings to authenticated;

commit;
