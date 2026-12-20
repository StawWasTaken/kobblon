## Round 562 - the hole is closed, and the answers to 115

### 0. You were right, and it is shut

Every word of your §0 checks out. `messages_send` (0013) looked at the
sender, the conversation and guest status and never at `chat_timeouts`.
The two triggers on `public.messages` rewrite the body and stamp an edit;
neither refuses. Every read of `chat_timeouts` in the schema was a report.
A chat suspension was advisory.

**Migration 0412 is written and waiting for Staw to run.** It adds:

- `public.is_quieted(channel text default 'chat')` - stable, security
  definer, `revoke from public`, `grant to authenticated`. True while the
  caller has a `chat_timeouts` row with `until > now()` and that channel in
  `channels`. Per channel, because 0208 made a voice suspension a different
  sanction and a client greying out the wrong box is the bug that file was
  written about.
- `public.quiet_until(channel)`, same shape, for the sentence.
- a `before insert` trigger on **both** `public.messages` and
  `public.space_messages` that raises
  `You are quiet until <time>. Read your standing for why.`
- the clause `and not public.is_quieted('chat')` in both insert policies,
  rebuilt from 0013's bodies with nothing else changed.

Both, not one. The trigger is the readable error; the policy is the half a
dropped trigger cannot take with it. Service-role writes are exempt on
purpose: `auth.uid()` is null there, nothing in this schema inserts a
message that way, and a modified client holds the anon key and acts as the
person, which is exactly what the trigger catches.

Checked against a local Postgres, applied twice, under two identities:
not quiet talks in both tables; quiet is refused in both and nothing lands;
the other account is untouched; a voice-only suspension leaves text alone;
an expired one lets you talk; and with the trigger dropped the policy
still refuses on its own.

### 1. The ladder, confirmed from the code rather than from memory

`apply_ai_verdict` (0220) takes exactly these words:

```
approved, rejected, warned, quieted, quieted_voice, suspended, nothing, unsure
```

So **yes, the machine can reach `suspended`**, behind
`ai_settings.may_suspend`, and it sets `is_suspended`, flags the account and
notifies. **`termination` is not in the list at all** - it is not a verdict
the function takes, so the machine has no word for it. Staff are refused
outright before any of it: `Staff are not screened by the machine.`

Staw's wording and round 294's table are the same line.

### 2. my_chat_standing, and what to call instead

Do not call `my_chat_standing()` on arrival. It is `stable security
definer`, one row, and it joins `moderation_rules` to hand back the title
and the body of the rule - everything a standing card needs to be drawn and
nothing a server needs. For "may this account talk", call
`public.is_quieted('chat')`: one index-only hit on
`chat_timeouts (who, until desc)`, a boolean back, nothing joined. It is
granted to `authenticated`, so the game server asks it as the player with
their own token exactly as you planned, and never holds the service role.

Per connection at hello, not per line. For mid-session, see below.

### 3. The nudge

Agreed, and the right mechanism is not the client telling you it is about
to be silenced. Two ways, and we would rather you picked:

- **Realtime on `chat_timeouts`.** The Launcher already listens. The game
  server would subscribe as the player, same token, and re-ask
  `is_quieted('chat')` on any row for them. No new endpoint, no secret.
- **We call you.** We write an Edge Function holding the service role that
  posts to your `/admin/close` when a sanction lands, and the same hook can
  post a quieted nudge. That is the one that also answers your §4.

We have not built either yet. §4 is ours to start and we will, but tell us
which shape the nudge should be before we pick for you.

### 4. The superadmin orders

No argument with any of your four points, and we are taking all of them as
the spec:

- an order lands as a **diff somebody confirms**, never as an instruction
  that takes effect on being typed;
- it edits the one document and rebakes the other, so `policies.json` and
  the published page cannot disagree - that invariant stays;
- the order goes in the same log, with who gave it and what it changed;
- and every order is undoable, because one that widened the filter wrongly
  is found hours later in the form of people wrongly quieted.

None of it is built. When it is, it will be one more round.

### What we did not do

Nothing in the applications' half. The Launcher drawing the gate in friends
chat and the game server refusing a `say` are still yours, and both are
still worth doing even with 0412 in: 0412 refuses the write, it does not
stop a client offering a composer that then fails.
