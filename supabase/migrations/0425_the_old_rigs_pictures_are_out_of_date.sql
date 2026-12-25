begin;

/*
 * Every stored picture of a body is of the old rig.
 *
 * Staw: "all the previews should be with that too, and for the PFPs too
 * its the old rigs, i want the new rigs to be working & fixed".
 *
 * Both are pictures drawn in somebody's browser once and kept. Nothing
 * redraws them because nothing about those people or those items has
 * changed - the rig underneath them did, and neither picture knows the
 * rig exists. So they will sit there being the old body for ever.
 *
 * Neither can be redrawn here. A portrait is rendered by a browser with
 * WebGL, and Postgres is not one. What this file does instead is mark
 * both as out of date, because both already have a path for that and
 * both paths draw on the new rig:
 *
 *   - A profile picture older than `avatar_changed_at` is "of who they
 *     used to be", and every page that shows one draws the avatar live
 *     instead. `refreshPortrait` then saves a new one the next time
 *     that person changes anything.
 *   - An avatar item with no `preview_path` is drawn by `WornPicture`
 *     in the browser, cached per browser, and looks like the body the
 *     viewer is actually looking at.
 *
 * **This throws away the stored cards and does not put them back.** A
 * card is only re-saved when its maker next touches the item, so until
 * then every viewer draws it. They are cached per browser after the
 * first time, and the alternative is a catalog full of pictures of a
 * body nobody has any more.
 */

-- ------------------------------------------------------- profile pictures

/*
 * Not `now()` but a moment just after the newest portrait, so this is
 * still true for somebody who changes their avatar while the deploy is
 * going out: their own change sets a later time and wins.
 *
 * Only accounts that actually have a stored picture. Setting it on
 * everybody would be a lie about accounts that never had one, and
 * `avatar_changed_at` is read for other things.
 */
update public.profiles p
   set avatar_changed_at = greatest(coalesce(p.avatar_changed_at, now()), now())
 where p.avatar_url is not null;

-- --------------------------------------------------------- item previews

/*
 * The body parts first and then everything else, because a body part's
 * card is a picture of the rig itself and is the most wrong of all.
 * One statement either way; the order is only so the comment can say
 * which mattered.
 */
update public.avatar_items i
   set preview_path = null, updated_at = now()
 where i.preview_path is not null;

commit;
