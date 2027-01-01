/*
 * The Plunk Hat becomes a new version of itself.
 *
 * Staw, asked whether to retire the old one (1444) or keep both
 * alongside the new one (1683):
 *
 *   "keep only the new one but its like a new version of it but we
 *    want people to keep the item as theirs and if theyre wearing them
 *    then theyre wearing the new one while the old one is bye bye"
 *
 * So this is not a retirement and it is not two items. 1444 stays the
 * item and gets 1683's model. Everybody who paid 95 Brix still owns
 * the same row, under the same id, in the same place in their
 * inventory, and the next time they are drawn they are wearing the new
 * hat. Point people at a different id instead and either they lose
 * what they bought or every owner has to be carried across by hand.
 *
 * Three things this is careful about:
 *
 * 1. **The fit travels with the mesh.** 1444's fit is tuned for 1444's
 *    model - `p.y` -0.85 and `s` 0.9 - and 1683's wants [0,0,0] at
 *    0.8. Moving the mesh and keeping the old numbers would put the
 *    new hat through somebody's face. The fit belongs to the model,
 *    not to the id.
 *
 * 2. **Nobody who bought 1683 loses it.** It sold at 50 for six days.
 *    Anybody holding one is given 1444 before 1683 goes, and anybody
 *    wearing one is moved onto 1444, so the hat on their head does not
 *    vanish. Their ownership of 1683 is left in place rather than
 *    deleted: it costs nothing and it is the undo.
 *
 * 3. **1683 is hidden, not deleted.** `is_public = false` takes it off
 *    the shelf, which is all that "bye bye" needs. Deleting the row
 *    would cascade into everything that references it and could not be
 *    undone if the new model turns out wrong.
 *
 * And the thing worth saying out loud before this is run: **the new
 * model is the worse one.** Rendered side by side in December, 1444 is
 * clean and crisp and 1683 is lumpy with blotchy grey-blue mottling,
 * and the renderer always draws at high detail so it is the asset and
 * not the drawing. This pushes that model onto everybody who already
 * owns the hat. It is reversible while 1683's row survives, which is
 * the other reason it survives.
 *
 * The price is left at 95, 1444's own. 1683 sold at 50, but what an
 * item costs new is Staw's call and not a side effect of a model swap.
 */
begin;

do $$
declare
  old_item uuid;
  new_item uuid;
  new_mesh uuid;
  new_texture uuid;
  new_fit jsonb;
  moved integer;
begin
  /* Only the id is wanted from the old one: everything else about it
     is being replaced, and loading its mesh into the variables that
     are about to hold the new one reads as though it mattered. */
  select id into old_item
    from public.avatar_items where content_id = 1444;
  if old_item is null then
    raise exception 'There is no item 1444 to keep.';
  end if;

  select id, mesh_id, texture_id, fit into new_item, new_mesh, new_texture, new_fit
    from public.avatar_items where content_id = 1683;
  if new_item is null then
    raise exception 'There is no item 1683 to take the model from.';
  end if;
  if new_mesh is null then
    raise exception '1683 has no mesh, so there is nothing to move.';
  end if;

  /* Anybody who bought the new one keeps a hat. Given 1444 first, so
     there is never a moment where they hold neither. */
  insert into public.avatar_owned (user_id, item_id, paid)
  select o.user_id, old_item, o.paid
    from public.avatar_owned o
   where o.item_id = new_item
     and not exists (select 1 from public.avatar_owned h
                      where h.user_id = o.user_id and h.item_id = old_item);
  get diagnostics moved = row_count;
  raise notice '% people who bought 1683 were given 1444 as well', moved;

  /* And anybody wearing it is moved across, so nothing disappears off
     a head. The slot is the same, so the old row goes first: the
     unique index is on (user_id, slot), which is the thing that broke
     0437. */
  perform set_config('kobbleston.dressing', 'on', true);

  delete from public.avatar_worn w
   where w.item_id = new_item
     and exists (select 1 from public.avatar_worn h
                  where h.user_id = w.user_id and h.item_id = old_item);

  update public.avatar_worn set item_id = old_item where item_id = new_item;
  get diagnostics moved = row_count;
  raise notice '% people wearing 1683 are now wearing 1444', moved;

  /* The model, its texture and the numbers that place it, together. */
  update public.avatar_items
     set mesh_id = new_mesh,
         texture_id = new_texture,
         fit = new_fit,
         updated_at = now()
   where id = old_item;
  raise notice '1444 now draws 1683 model, with 1683 fit: %', new_fit;

  /* Off the shelf. avatar_shelf wants status approved and is_public. */
  update public.avatar_items
     set is_public = false, updated_at = now()
   where id = new_item;
  raise notice '1683 is off the shelf, and its row is kept as the undo';
end $$;

do $$
declare
  shown integer;
  same boolean;
begin
  select count(*) into shown
    from public.avatar_items
   where content_id = 1683 and status = 'approved' and is_public and not is_removed;
  if shown > 0 then
    raise exception '1683 is still on the shelf';
  end if;

  select a.mesh_id = b.mesh_id and a.fit = b.fit into same
    from public.avatar_items a, public.avatar_items b
   where a.content_id = 1444 and b.content_id = 1683;
  if not same then
    raise exception '1444 did not take 1683 model and fit';
  end if;

  if not public.sane_fit((select fit from public.avatar_items where content_id = 1444)) then
    raise exception '1444 fit no longer passes sane_fit';
  end if;

  raise notice '1444 wears the new model, 1683 is hidden, and the fit is valid';
end $$;

commit;
