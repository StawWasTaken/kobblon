# For the applications (draft)

### ACCS-1224 changed model underneath its id

Same swap as the seven in Round 578, one pair this time. Deal With
It Shades keeps its page, number, price of 40 and owners, and now
carries the model, texture and placement that came in as ACCS-1614.
1614 is retired.

**If you cache anything keyed on an item id, 1224 changed shape
without changing id.** The card was redrawn; a cache of yours was
not.

### Two contexts of the same name hid every superadmin control

Worth the lines for the shape, not the fix.

`Staff.tsx` made a `RankContext` and provided it. `Admin.tsx` made its
OWN `RankContext`, same name, same default, and the panels living
there read that one. Two `createContext` calls are two different
contexts however alike they look, so the provider fed a context
nobody read and every `useStaffRank()` fell through to its default of
`'moderator'`. Verifying an account, taking the tick back and
appointing a moderator or admin vanished from the console for
everybody, superadmins included, and stayed gone for weeks.

Nothing threw. The rank was read, it was a real rank, and it was the
wrong one.

What kept it alive: `Admin.tsx` did have a provider, inside the old
console page that nothing routes any more. The code read as handled.

**If you share a context between two files, declare it in a third.**
And the check is never "is the value right" - that passes before the
fix. It is "put a real provider above the real component and see the
control on the screen".
