/*
 * A chat suspension that refuses, rather than one every client is asked
 * to draw.
 *
 * The applications session traced this and is right: nothing on the
 * server refused a message from a quieted account. `messages_send`
 * (0013) checks the sender, the conversation and guest status, and never
 * looks at `chat_timeouts`. The two triggers on `public.messages` rewrite
 * the body and stamp an edit; neither refuses. Every read of
 * `chat_timeouts` anywhere in this schema is a report: `my_chat_standing`,
 * the standing card, the appeal screens.
 *
 * So the suspension was enforced by whichever client happened to draw it.
 * The website hides the composer, which is why it never showed. A client
 * that does not - the Launcher's friends chat, today - lets a suspended
 * account talk, and a modified client ignores the row entirely.
 *
 * This is the one place it can be closed, because it is the only place
 * every client has to go through. Two pieces, deliberately:
 *
 *   * `public.is_quieted(channel)` - the question, asked once and
 *     answered the same way everywhere.
 *   * a `before insert` trigger on both message tables, so the refusal is
 *     a sentence somebody can read rather than "new row violates row-level
 *     security policy", which names nothing.
 *
 * And the policies carry it too. A trigger is the readable error; the
 * policy is the one that cannot be dropped by accident without the insert
 * also failing. Belt and braces on the one rule where a hole is somebody
 * being talked at by a person who was told to stop.
 *
 * Service-role writes are exempt on purpose: `auth.uid()` is null there,
 * nothing in this schema inserts a message that way today, and the key
 * never leaves a server. A modified client holds the anon key and acts as
 * the person, which is exactly the case the trigger catches.
 */

begin;

/**
 * Is whoever is asking quiet on this channel right now?
 *
 * `channels` is a text[] on `chat_timeouts` since 0208: `{chat}` or
 * `{chat,voice}`. The question is per channel because a voice suspension
 * and a chat suspension are different sanctions and a client that greys
 * out the wrong box is the bug 0208 was written about.
 */
create or replace function public.is_quieted(channel text default 'chat')
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.chat_timeouts t
     where t.who = auth.uid()
       and t.until > now()
       and channel = any(t.channels)
  )
$$;

revoke all on function public.is_quieted(text) from public;
grant execute on function public.is_quieted(text) to authenticated;

/** When it ends, for the sentence the refusal says. */
create or replace function public.quiet_until(channel text default 'chat')
returns timestamptz
language sql
stable
security definer
set search_path = public, extensions
as $$
  select max(t.until) from public.chat_timeouts t
   where t.who = auth.uid()
     and t.until > now()
     and channel = any(t.channels)
$$;

revoke all on function public.quiet_until(text) from public;
grant execute on function public.quiet_until(text) to authenticated;

/**
 * The refusal itself.
 *
 * Only for the person doing their own talking: `auth.uid()` null is the
 * service role, which is a server and not a client.
 */
create or replace function public.refuse_a_quieted_sender()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ends timestamptz;
begin
  if auth.uid() is null then return new; end if;
  if new.sender_id is distinct from auth.uid() then return new; end if;

  if public.is_quieted('chat') then
    ends := public.quiet_until('chat');
    raise exception 'You are quiet until %. Read your standing for why.', ends
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists messages_refuse_the_quiet on public.messages;
create trigger messages_refuse_the_quiet
  before insert on public.messages
  for each row execute function public.refuse_a_quieted_sender();

drop trigger if exists space_messages_refuse_the_quiet on public.space_messages;
create trigger space_messages_refuse_the_quiet
  before insert on public.space_messages
  for each row execute function public.refuse_a_quieted_sender();

/*
 * And in the policies, which is the half a dropped trigger cannot take
 * with it. Rebuilt from 0013's bodies with the one clause added, so
 * nothing else about who may post changes here.
 */
drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages for insert
  with check (
    sender_id = auth.uid()
    and public.in_conversation(conversation_id, auth.uid())
    and not public.is_guest()
    and not public.is_quieted('chat')
  );

drop policy if exists space_messages_send on public.space_messages;
create policy space_messages_send on public.space_messages for insert
  with check (
    sender_id = auth.uid()
    and not public.is_guest()
    and not public.is_quieted('chat')
    and exists (
      select 1 from public.spaces s
       where s.id = space_id and s.is_published and not s.is_removed and s.chat_enabled
    )
  );

commit;
