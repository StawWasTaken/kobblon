# The round in progress

Staw: "for the message to the other session i want it to be of the FULL
batch - when everything of this batch will be done."

So this file, not `docs/for-the-apps.md`, is where a change goes while a
batch is still being built. Nothing here has been sent. When the batch is
finished, all of it becomes **one** numbered round in
`docs/for-the-apps.md`, this file is emptied back to this header, and that
round is the thing Staw pastes across.

What that means in practice: no round per fix, no "part one of". The other
session gets one message describing a finished thing, which is also the
only kind of message it can usefully build against.

---

## The batch being built now

Answering round 116. Waiting on Staw's decision about profanity before it
goes out as a round.

**A voice row says so in the console.** `ai_work` already returns
`chat_to_read.kind`; `aiWork()` was dropping it. The machine panel's "In
front of it right now" now badges a `voice` row as **voice** and marks it
"heard, not typed". No migration.

**What cannot be marked yet:** `ai_reviews` has no kind column, so once
Kobby has decided a line, "What it has been deciding" cannot tell a spoken
line from a typed one. That needs a migration and is not written.

**The finding for their §4** (see the reply): a `nothing` outcome writes an
`ai_reviews` row and no `violation`, and nothing reads `ai_reviews` back
into the ladder. So a gravity 1 rule never moves the band by itself and can
never escalate. Their option 2 does not work as described without this
being changed first.
