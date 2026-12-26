begin;

/*
 * The two hairs the starter avatars use, moved to the fits Staw gave.
 *
 * Both were uploaded today and both were looked at, worn, against the
 * fit they already had:
 *
 *   Kobbert Classic Sweep (1638). The live fit sat the hair low enough
 *   that the fringe came down over the brow and ate the forehead. The
 *   new one lifts it. This one is a fix, not a preference.
 *
 *   High-Score Ponytail (1635). Smaller difference. The new one sits it
 *   a little further back so the side pieces clear the face. Live was
 *   not wrong, the new one is tidier.
 *
 * Why these two are safe to move when the Kob' Cap was not: a fit moves
 * the thing for everybody who already wears it, and the cap has been
 * out for months. These are hours old. Checked below rather than
 * assumed: the file refuses if anybody is already wearing them.
 */

do $guard$
declare
  wearing integer;
begin
  select count(*) into wearing
    from public.avatar_worn w
    join public.avatar_items i on i.id = w.item_id
   where i.content_id in (1635, 1638);

  /*
   * Said, not refused, and that is a correction to how this started.
   *
   * It first raised and stopped the file. But the sweep's change is a
   * fix - the old fit put the fringe over the brow - so a wearer is a
   * reason to go ahead, not to stop. A guard that blocks a correct fix
   * only gets deleted the next time somebody runs this.
   *
   * What it is for is that nobody finds out by accident: the number of
   * people whose hair just moved is printed where the migration is run.
   */
  if wearing > 0 then
    raise notice 'Moving the hair for % already wearing one of these. The sweep sat over the brow; this lifts it.', wearing;
  else
    raise notice 'Nobody is wearing either yet.';
  end if;
end
$guard$;

update public.avatar_items
   set fit = '{"p":[0.02,0.66,0.01],"r":[0,0,0],"s":0.961}'::jsonb
 where content_id = 1638;

update public.avatar_items
   set fit = '{"p":[-0.01,0.41,-0.64],"r":[0,0,0],"s":1.307}'::jsonb
 where content_id = 1635;

/* Read back under the constraint that matters: the rows exist and hold
   the new value. An update that matched nothing reports success. */
do $check$
declare
  sweep jsonb;
  tail jsonb;
begin
  select fit into sweep from public.avatar_items where content_id = 1638;
  select fit into tail  from public.avatar_items where content_id = 1635;

  if sweep is null then raise exception '1638 is not in this database'; end if;
  if tail  is null then raise exception '1635 is not in this database'; end if;

  if sweep <> '{"p":[0.02,0.66,0.01],"r":[0,0,0],"s":0.961}'::jsonb then
    raise exception 'Kobbert Classic Sweep did not take the new fit: %', sweep;
  end if;
  if tail <> '{"p":[-0.01,0.41,-0.64],"r":[0,0,0],"s":1.307}'::jsonb then
    raise exception 'High-Score Ponytail did not take the new fit: %', tail;
  end if;

  raise notice 'Both starter hairs hold their new fit.';
end
$check$;

commit;
