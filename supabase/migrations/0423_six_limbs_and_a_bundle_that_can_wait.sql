begin;

/*
 * The six limb slots, and a bundle that can be held back.
 *
 * The new rig is the website's default now, and it broke a promise the
 * schema was still making. On the blocky rig a body part is a *shape*: a
 * name the engine knows how to build, one slot, `torso`, because the
 * torso was the only part with a shape. On the new rig a body part is a
 * *bundle* - Kobbert, Kobella, and one with no name yet - and a bundle is
 * six limbs that can be mixed: somebody can wear Kobella's torso over
 * Kobbert's arms, which is the whole point of equipping per limb.
 *
 * So two things are missing and both are refusals. The slot checks know
 * one limb slot out of six, so five of them cannot be made, owned or
 * worn. And nothing in the database knows a bundle exists, which means
 * nothing can be held back: the unnamed athlete bundle has no name and no
 * release date, and it is sitting in the same list as the two that are
 * out.
 *
 * `avatar_items` carries all of this rather than a parallel set of
 * tables. A bundle limb is bought, owned, worn, shown in a shop and
 * screened exactly like a hat, and every one of those paths already
 * exists and already works. A second set of tables would be a second
 * copy of buying, owning and wearing, and this project has been bitten
 * by two copies of one idea more than by anything else.
 */

-- ------------------------------------------------------------ the bundles

/**
 * A bundle: a named set of limbs, and whether anybody may have it yet.
 *
 * Not user-made and deliberately not uploadable. A limb has to agree with
 * the skeleton, the clothing wrap, every accessory socket and the camera,
 * which is a pipeline and not a form field - the same reason a shape is
 * named rather than uploaded.
 */
create table if not exists public.avatar_bundles (
  /* Matches the key in the engine's `bundles.json` exactly. The engine
     looks a bundle up by this, so the two have to agree. */
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  name text not null check (length(btrim(name)) between 1 and 40),
  /*
   * Out, or not out. Everything about holding a bundle back hangs off
   * this one column, and three different doors honour it below, because
   * one door is how the unreleased one gets seen anyway.
   */
  is_released boolean not null default false,
  /* Free bundles are given rather than sold. Kobella is one. */
  is_free boolean not null default false,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

/*
 * The grants, in this file, because a policy decides WHICH ROWS a role
 * may see and a grant decides whether it may touch the table at all - and
 * a new table has no grants. This schema has shipped that mistake twice
 * and both times the table read as carefully protected and was simply
 * unreachable.
 */
alter table public.avatar_bundles enable row level security;

drop policy if exists avatar_bundles_read on public.avatar_bundles;
create policy avatar_bundles_read on public.avatar_bundles for select
  using (is_released or public.is_moderator());

grant select on public.avatar_bundles to anon, authenticated;
revoke insert, update, delete on public.avatar_bundles from anon, authenticated;

comment on table public.avatar_bundles is
  'The named limb sets the new rig can build. Not uploadable: a limb has '
  'to agree with the skeleton, the clothing wrap and every socket.';

-- --------------------------------------------------------- the six slots

/*
 * All six, where there was one.
 *
 * The names are the engine's `EQUIP_SLOTS`, spelled identically, because
 * a slot that is `left_arm` here and `leftArm` there is a row that saves
 * and never draws. The hand slots next to them are `leftHand` because
 * that is what they have been since 0112 and renaming them would be a
 * migration of its own for no gain.
 */
alter table public.avatar_items drop constraint if exists avatar_items_slot_check;
alter table public.avatar_items add constraint avatar_items_slot_check
  check (slot in (
    'shirt', 'trousers', 'tdecal', 'face', 'hair',
    'hat', 'front', 'back', 'neck', 'waist', 'leftHand', 'rightHand',
    'torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'
  ));

/*
 * And the same list on what is worn, for 0247's reason: widening only the
 * items table leaves a limb that can be made, bought and owned and
 * refused the moment somebody puts it on, which is a constraint failing
 * inside `wear_avatar_item` with nothing on the page to explain it.
 */
alter table public.avatar_worn drop constraint if exists avatar_worn_slot_check;
alter table public.avatar_worn add constraint avatar_worn_slot_check
  check (slot in (
    'shirt', 'trousers', 'tdecal', 'face', 'hair',
    'hat', 'front', 'back', 'neck', 'waist', 'leftHand', 'rightHand',
    'torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'
  ));

/*
 * One per limb. Two torsos is undefined and so is two heads.
 */
create or replace function public.one_at_a_time(slot text)
returns boolean
language sql immutable
set search_path = public, extensions as $$
  select slot in (
    'shirt', 'trousers', 'tdecal', 'face', 'hair',
    'torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'
  );
$$;

grant execute on function public.one_at_a_time to anon, authenticated;

/*
 * The index that actually enforces it, carrying its own copy of the list
 * because a partial index cannot call a function that is only `immutable`
 * by promise. Dropped and rebuilt rather than `if not exists`, which
 * would leave 0247's six-name list in place and enforce the rule for the
 * torso and for none of the five limbs added here.
 */
drop index if exists public.avatar_worn_one_per_slot;
create unique index avatar_worn_one_per_slot
  on public.avatar_worn (user_id, slot)
  where slot in (
    'shirt', 'trousers', 'tdecal', 'face', 'hair',
    'torso', 'head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'
  );

-- ------------------------------------------------ which bundle a limb is

/** Which bundle this limb belongs to. Null for everything that is not one. */
alter table public.avatar_items add column if not exists bundle_key text
  references public.avatar_bundles(key) on delete restrict;

create index if not exists avatar_items_bundle_idx
  on public.avatar_items (bundle_key) where bundle_key is not null;

comment on column public.avatar_items.bundle_key is
  'The bundle this limb belongs to, for a bodypart on the new rig. Null '
  'for a blocky shape and for everything that is not a body part.';

/*
 * And what a body part counts as having. 0247 said a `bodypart` needs a
 * `shape`, which was true when the only body part was a blocky shape. A
 * bundle limb has no shape and no file: it has a bundle, and the engine
 * looks the model up from that. Without this, not one limb can be
 * inserted - the same `else` that made a body part impossible in 0112.
 */
alter table public.avatar_items drop constraint if exists avatar_item_has_its_thing;
alter table public.avatar_items add constraint avatar_item_has_its_thing check (
  case kind
    when 'bodypart' then shape is not null or bundle_key is not null
    else case when kind in ('shirt', 'trousers', 'tdecal', 'face')
              then image_path is not null
              else mesh_id is not null end
  end
);

-- --------------------------------------------- three doors, one decision

/*
 * **Why this is three checks and not one.**
 *
 * Holding a bundle back has to survive the ways an item is read, and they
 * do not go through the same door:
 *
 *   1. A page reading `avatar_items` straight. Row-level security
 *      decides that one.
 *   2. Every listing function - the Catalog, a shop shelf, an inventory.
 *      Those are `security definer` and RLS does not apply to them at
 *      all, which is exactly the trap this schema keeps falling into: the
 *      policy looks like the security work and the function walks past
 *      it.
 *   3. `wear_avatar_item`, also `security definer`.
 *
 * One flag that all three happen to honour already exists: `is_public`.
 * Every listing in this schema filters on `status = 'approved' and
 * is_public and not is_removed`, and has since 0112. So an unreleased
 * bundle's limbs are **not public**, and the whole existing machinery
 * hides them without learning anything new. The trigger below is what
 * makes that true rather than hoped for.
 *
 * Then the policy and the wear function get their own check anyway,
 * because `is_public` is one boolean on a row somebody might one day
 * flip from a different direction.
 */

create or replace function public.bundle_is_out(which text)
returns boolean
language sql stable
set search_path = public, extensions as $$
  select which is null
      or exists (select 1 from public.avatar_bundles b
                  where b.key = which and b.is_released);
$$;

grant execute on function public.bundle_is_out to anon, authenticated;

/*
 * Door one. The creator and a moderator still see it, which is what makes
 * an unreleased bundle workable: Kobblon owns these rows and has to be
 * able to look at them.
 *
 * `avatar_items.bundle_key` is written out in full on purpose. An
 * unqualified column inside a subquery resolves against the inner query
 * first, and this schema has lost a year of uploads to exactly that.
 */
drop policy if exists avatar_items_read on public.avatar_items;
create policy avatar_items_read on public.avatar_items for select
  using (
    (status = 'approved' and is_public and not is_removed
      and public.bundle_is_out(avatar_items.bundle_key))
    or creator_id = auth.uid()
    or public.is_moderator()
  );

/*
 * Door two, and the one that does the work: a limb of an unreleased
 * bundle cannot be public. Every listing already filters on `is_public`,
 * so this hides it from the Catalog, every shop, every inventory and
 * every public API response without any of them being touched.
 */
create or replace function public.hold_back_unreleased_bundles()
returns trigger
language plpgsql
set search_path = public, extensions as $$
begin
  if new.is_public and not public.bundle_is_out(new.bundle_key) then
    new.is_public := false;
  end if;
  return new;
end;
$$;

drop trigger if exists avatar_items_hold_back on public.avatar_items;
create trigger avatar_items_hold_back
  before insert or update on public.avatar_items
  for each row execute function public.hold_back_unreleased_bundles();

comment on trigger avatar_items_hold_back on public.avatar_items is
  'A limb of a bundle that is not out cannot be public. Quietly, not by '
  'refusing: this fires on every edit of a held-back item and a refusal '
  'would make an unreleased bundle unworkable for the people building it.';

-- -------------------------------------------------- releasing one, later

/**
 * Out it goes. Admin only.
 *
 * The flag and the limbs in one statement each, because a bundle that is
 * released with its limbs still private is a bundle nobody can see and
 * nothing says why. It only makes public what was already approved.
 */
create or replace function public.release_bundle(which text)
returns integer
language plpgsql security definer
set search_path = public, extensions as $$
declare
  touched integer;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can release a bundle.';
  end if;
  if not exists (select 1 from public.avatar_bundles b where b.key = which) then
    raise exception 'There is no bundle called %.', which;
  end if;

  update public.avatar_bundles b set is_released = true where b.key = which;

  update public.avatar_items i
     set is_public = true
   where i.bundle_key = which
     and i.status = 'approved'
     and not i.is_removed
     and not i.is_public;
  get diagnostics touched = row_count;
  return touched;
end;
$$;

revoke all on function public.release_bundle(text) from public;
grant execute on function public.release_bundle(text) to authenticated;

-- ------------------------------------------------------- wearing a limb

/*
 * Door three. Same function as 0244 with one paragraph added, rewritten
 * whole because that is how this schema has always replaced one.
 */
create or replace function public.wear_avatar_item(target uuid)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  item record;
begin
  if me is null then raise exception 'Sign in first.'; end if;

  select * into item from public.avatar_items where id = target;
  if item.id is null then raise exception 'There is no such item.'; end if;
  if item.is_removed then raise exception 'That has been taken down.'; end if;

  if item.status = 'pending' then
    raise exception 'That is still being looked at. You can wear it once it is approved.';
  elsif item.status = 'rejected' then
    raise exception 'That was turned down, so it cannot be worn.';
  end if;

  /*
   * The release check, said here as well as in the policy because this
   * function is `security definer` and row-level security does not apply
   * to it. A moderator is let through so the people building a bundle
   * can see it on a body.
   */
  if not public.bundle_is_out(item.bundle_key) and not public.is_moderator() then
    raise exception 'That one is not out yet!';
  end if;

  if not exists (select 1 from public.avatar_owned o
                  where o.item_id = target and o.user_id = me) then
    raise exception 'You do not have that.';
  end if;

  if public.one_at_a_time(item.slot) then
    delete from public.avatar_worn w
     where w.user_id = me and w.slot = item.slot and w.item_id <> target;
  elsif (select count(*) from public.avatar_worn w
          where w.user_id = me and w.slot = item.slot and w.item_id <> target) >= 8 then
    raise exception 'Eight in one place is as many as this draws. Take one off first.';
  end if;

  insert into public.avatar_worn (user_id, slot, item_id)
  values (me, item.slot, target)
  on conflict (user_id, item_id) do nothing;
end;
$$;

revoke all on function public.wear_avatar_item(uuid) from public;
grant execute on function public.wear_avatar_item(uuid) to authenticated;

-- ------------------------------------------------- what body to actually draw

/**
 * The six limbs to build somebody out of, decided here.
 *
 * **Why the server answers this and not the client.** What somebody is
 * wearing is public, so anybody can read `avatar_worn`; what they are
 * *allowed* to be wearing is a different question, and it is the one the
 * renderer needs. A limb can be worn and then taken down, or sold off, or
 * belong to a bundle that was pulled back in. Every one of those leaves a
 * stale row that draws fine and should not.
 *
 * So: every slot gets an answer, the answer is Kobbert unless a released
 * bundle the person actually owns says otherwise, and nothing here can
 * return a bundle that is not out.
 */
create or replace function public.body_of(who uuid)
returns table (slot text, bundle_key text)
language sql stable security definer
set search_path = public, extensions as $$
  select s.slot,
         coalesce(
           (select i.bundle_key
              from public.avatar_worn w
              join public.avatar_items i on i.id = w.item_id
              join public.avatar_bundles b on b.key = i.bundle_key
             where w.user_id = who
               and w.slot = s.slot
               and i.status = 'approved'
               and not i.is_removed
               and b.is_released
               and exists (select 1 from public.avatar_owned o
                            where o.item_id = i.id and o.user_id = who)
             limit 1),
           'kobbert') as bundle_key
    from unnest(array[
      'head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg'
    ]) as s(slot);
$$;

revoke all on function public.body_of(uuid) from public;
grant execute on function public.body_of(uuid) to anon, authenticated;

comment on function public.body_of(uuid) is
  'The six limbs to draw somebody with. Kobbert wherever they own nothing '
  'released for that slot, so this always returns six rows.';

-- -------------------------------------------------------- the two that are out

/*
 * Kobbert and Kobella, matching `public/k6/bundles.json`. The third one
 * in that file is deliberately absent: it has no name yet, so there is
 * nothing to call it here, and a bundle nobody can name is not one
 * anybody can be given.
 *
 * `on conflict do nothing` so this file can be applied twice, which it
 * will be.
 */
insert into public.avatar_bundles (key, name, is_released, is_free, sort_order)
values
  ('kobbert', 'Kobbert', true, true, 10),
  ('kobella', 'Kobella', true, true, 20)
on conflict (key) do nothing;

commit;
