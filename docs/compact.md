# What makes the vibe Staw keeps pointing at

Staw has sent the same reference six times and said the same sentence
three ways: *"its compact, its perfect"*, *"theirs truly feel unique,
original & compact"*, *"feels more like a roblox copy"*. This file is the
answer to "what is it, actually", so nobody has to guess again.

It is not the colours and it is not the corners. It is five things.

## 1. Every section is a box with its name on it

Ours was a page of **sections**: a heading floating in the gap above some
things, then the things. Theirs is a page of **named boxes** - the title
lives inside the border, small, in caps, on its own strip.

A floating heading needs air around it to read as a heading, so every one
costs a block of nothing. A header strip costs twenty-eight pixels and
reads harder. Twelve sections down a page, that is the whole difference.

`Slab` is that box. It is the default container for anything with a name.

## 2. The page starts at the top

No band announcing which page you are on. Somebody pressed the link to
get here; they know. The name, the line about it and the buttons share
one row, and the content begins underneath it.

`PageHeader tone="line"` and `BrowseHero` are that row.

## 3. Columns, not one long scroll

A narrow rail holds who or what this is and the numbers about it, and
never scrolls away. The wide column holds what is happening. One
full-width stack of cards is the Roblox shape.

## 4. Rows beat tiles for anything that is a list

A list of people, items, posts or sales is rows: small thumbnail, name,
the one number that matters, tight line height. Tiles are for things
whose picture is the point - Worlds, catalog items, outfits.

## 5. Nothing decorative

No gradient blooms behind titles, no blurred colour blobs in corners, no
hand-drawn underlines, no tilted pills. Those read as a brand trying to
be liked. A control panel is confident: a border, a strip, a number.

**Blue is for things you press.** Not for title icons, not for borders
of boxes that merely exist. Grey is fine, and mostly correct.

## The rhythm, which is the part that makes it look deliberate

Compact without a rhythm is a mess, and Staw caught exactly that: *"i like
compact stuff but this is too much and it just feels like nothing has
sense"*. Density is not one spacing for everything. Four steps, and only
four:

| Where | What |
| --- | --- |
| Page edges | `px-4 py-6 sm:px-6` |
| Between boxes on a page | `gap-4` / `space-y-4` |
| Inside a box | `p-3.5` (`p-3` for a box full of tiles) |
| Between rows inside a box | a `border-b-2`, not a gap |

And two heading sizes, which are not interchangeable:

- **A box's title** is `text-tiny` small caps, muted. It sits inside a
  border, so it reads as the label on a box.
- **A heading standing in the page** is `text-lg font-extrabold` in white.
  At small-caps size it reads as a caption for whatever is above it, which
  is how a page stops having a shape.

If something looks cramped, it is almost always one of these four being a
fifth value somebody invented.

## The pieces, and what each is for

A design system is only one if nobody writes a second version of a thing
that exists. These are the ones that keep getting rewritten by hand:

| Piece | For |
| --- | --- |
| `Slab` | A section that has a name. The default container. |
| `Folder` | Tabs with a card attached under them. |
| `Pages` | Which page of how many. |
| `By` | Who made the thing. |
| `BuyButton` | The only button that takes something. Catalog row, item page, a World's Store, anywhere. Never a hand-written one. |
| `BuyDialog` | **Every purchase asks on this card first.** Staw's rule: "for everything you buy around the platform there should always be a 'buy [item]?' card, like for the catalog items". The thing with its picture, the price, what it leaves, one button. No Brix move anywhere without it. |
| `Pen` | Anywhere somebody writes: a chat message, a wall post, a comment. The pickers are tabs tucked behind the box's top edge and the send arrow lives inside it, bottom right. Never a row of buttons beside the field. |
| `PageHeader tone="line"` | The one row a page opens with. |

**`By` is the byline, everywhere.** It draws `by @handle` and their
marks, and nothing else: no face, no crown, no tile. The handle is the
part that lights up and underlines on hover, because "by" is grammar and
the handle is the person. The whole row is still pressable.

```tsx
<By person={owner} />                               // by @handle ✓
<By community={{ name, slug }} />                   // by The Build Team
<By person={maker} marks={false} className="…" />   // dense shelf
```

`Byline` (catalog items, which can be by a Community) and `WorldBy` are
thin wrappers over it, so there is one look and three names for the
three things that know their own data.

## What this is not

It is not smaller for its own sake. Buttons stay big enough to hit, text
stays big enough to read, and tiles whose picture is the point stay the
size that shows the picture. Density comes from removing air and
decoration, never from shrinking the thing a person came for.
