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

Staw's list, in the order I am taking it. Shipped items are marked; they
are shipped to the website, not yet sent to the other session.

1. **The composer and the pickers.** SHIPPED to the website.
   - `src/components/ui/Pen.tsx`: one shape for everything anybody writes
     in. The lid and the card are one fill with a step in it, the picker
     tabs are chips on the lid, the field is inside the card and the send
     button is inside the field.
   - `PenTab` presses on mousedown with the default prevented, because the
     box must keep the caret.
   - New icon `sticker` in `public/icons/ui`: Staw's peeling square with a
     face. The sticker button used to wear the first sticker in the table.
   - `send` in `public/icons/ui` is a new drawing: the sharp arrowhead from
     Staw's sketch, replacing the older one. Same name, so every
     `<Glyph icon={faPaperPlane}>` on both sides picks it up.
   - The emoji card lost its horizontal strip of category words. Vertical
     rail of nine category emoji, sticky section headings, pressing one
     jumps the list rather than filtering, scrolling lights the rail.
   - `tools/site/pen-preview.html` mounts it bare.
   - Not done yet: the sticker card, and moving the wall, announcement,
     media wall and forum boxes onto `Pen`.

2. **Badges and gamepasses.** NOT STARTED. An emblem upload, required.
   Their own item page like a Catalog item or an event. Gamepasses
   buyable. A badge or pass you own can be taken off your profile from its
   own page.

3. **The buy page** for Brix and Klub, in the shape of Staw's reference.
   NOT STARTED.

4. **Klub Kobblon's cards**: design kept, tiles like the reference, sitting
   slightly over the banner. NOT STARTED.

5. **The wall.** NOT STARTED. Posts on your profile, a feed on the
   homepage from people you follow and your friends. Mentions, with a
   privacy setting for who may mention you. Screenshots and clips from
   your Kobblon library, always saying which World they came from. Pinning.
   GIFs, stickers, emoji. Replies. Kobblon reactions instead of likes.

6. **Emoji and stickers shared with the launcher.** BLOCKED: I need the
   launcher's custom emoji set and its categories. Favourites (emoji, GIFs,
   stickers) stored on the account, not on one device.

7. **Stickers, TikTok-style.** NOT STARTED. Anyone can make one, from a
   library image, an upload, something of theirs in the Creator Hub, or the
   creator marketplace. Anyone can save one they see. Favourites per
   account. Plunk's lot stay as a category. Two weeks of beta for half the
   accounts first.

8. **Real moderation**: text and image, and Kobby in real time. BLOCKED on
   `supabase functions deploy moderate`, still not run.
