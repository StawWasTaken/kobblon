# For the applications (draft)

### Pickers inside a dialog were painted behind it

`DateTimeField` was `z-[80]`, `Select` `z-[90]`, `Menu` `z-[85]`, and
`Dialog` is `z-[92]`. All three are portalled to the body, so they are
siblings of the dialog, not children of it, and inside a dialog they
were painted behind the panel. Staw photographed the limited dialog
with the calendar sliced in half: the top showing above the dialog,
the TIME row and the buttons gone.

All three are now `z-[95]`, which is the ladder `Dialog`'s own comment
already documented: pickers inside a dialog 95, tooltips 96, toasts
97. `ColourPicker` and `Composer` were already there. The ladder was
written when `Dialog` went to 92 and the other three were never moved
up to meet it, so the convention has been correct and unimplemented
ever since.

**If you have copies of any of these, check their z-index.** This is a
meaning change, not an appearance one: a picker at 80 looks perfect
until somebody opens it inside a dialog.

### The hat placements, and the trap underneath them

Six K6 hats were worn far too large. The cause is worth knowing
because it is not a bug in anything: `update_avatar_item` does
`fit = coalesce(new_fit, fit)`, so replacing a mesh keeps the old
placement. That is deliberate, and nobody wants a re-upload to throw
away a placement somebody tuned. The cost is that a new model of a
different size inherits the old one's scaling. Every one of the six
still carried the `s` that had enlarged the OLD model to cover the
head, so hats that already fitted came out half again too big.
Nothing failed. The items kept working and simply looked wrong.

`MeshEdit` now reads the Catalog items built on a mesh after a
replace and names them with their scale, rather than warning in the
abstract. New in `@/lib/api`: `itemsUsingMesh(assetId)`.

**If you have a mesh-replace path, send a `new_fit` with it, or say
what is being left behind.**
