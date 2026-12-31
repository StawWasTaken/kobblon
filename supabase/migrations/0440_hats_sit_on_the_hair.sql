/*
 * Every hat that sits on top of the head now says so.
 *
 * Staw, asked which hats should rest on hair: "every on head
 * accessories and accessories that are set onto the head (not infront
 * of the head but ontop)".
 *
 * So the rule is where the thing actually sits, and the hat slot holds
 * three different answers to that:
 *
 *   sits      - on top of the head, so hair underneath pushes it up.
 *   swallows  - the head goes inside it. Hair never moves it.
 *   (absent)  - in front of the face. Lifting those is nonsense: a
 *               pair of shades does not rise because somebody has big
 *               hair, it sits on a nose that has not moved.
 *
 * `sits` is the forgiving one. settleHats only moves a hat when hair
 * actually comes through the top of it, so marking something `sits`
 * that never meets hair changes nothing at all. The items left out
 * below are left out because lifting them would be *wrong*, not
 * because it would be pointless.
 *
 * Run 0439 first. Not because this breaks without it: sane_fit as it
 * stands checks p, r and s and ignores every other key, so the check at
 * the foot of this file passes either way and the rows are written
 *fine. It is that until 0439 lands nothing is *checking* the word,
 * so the column would hold values the server has no opinion about.
 *
 * Only the `meets` key is touched. `jsonb_set` keeps p, r and s exactly
 * as their makers left them, and a fit of null stays null rather than
 * becoming an object that sane_fit would then refuse for having no p.
 */
begin;

do $$
declare
  /* On top of the head. Caps, hats, crowns, antlers, helmets that
     perch rather than enclose. */
  on_top integer[] := array[
    1206,  -- Pirate Bicorne
    1212,  -- Kobblon Cap
    1215,  -- Pumpkin' Jackie
    1231,  -- Traffic Wizard
    1246,  -- Kobblonian Ushanka
    1268,  -- Hard Hat
    1271,  -- Engineer Hard Hat
    1276,  -- Night Shift Hard Hat
    1319,  -- Cyberwave Fedora
    1323,  -- Coquette Ribbon
    1423,  -- Golden Kobblonian Antlers
    1426,  -- Kobtronian Alien Antennae
    1437,  -- Brixino Crown
    1444,  -- Plunk Hat
    1563,  -- Santa Hat
    1566,  -- Ol' Saint Kob Hat
    1577,  -- Silverfrost Antlers
    1584,  -- Kobblon Employee Cap
    1608,  -- Brixback26 Topper
    1621,  -- Kobtronian Officer Cap
    1680,  -- Kobblonian Empire Shako
    1683,  -- Plunk Hat (the new one)
    1689   -- Plunk Tower
  ];
  /* The head goes inside these, so hair never lifts them. Said out
     loud rather than left absent, because absent means "nobody has
     looked at this one yet" and these have been looked at. */
  enclosing integer[] := array[
    1305,  -- Aethelvire Helm
    1392,  -- Kobkob Bobhat
    1440,  -- Guardian Helmet of Kobblonia
    1686,  -- Plunk Head
    1698   -- Kobdoge Head
  ];
  /* Left alone on purpose: 1224 Deal With It Shades, 1389 Halloween
     Mask, 1617 Kobblue Cyber Shades. All in front of the face. */
  touched integer;
begin
  update public.avatar_items
     set fit = jsonb_set(coalesce(fit, '{"p":[0,0,0],"r":[0,0,0],"s":1}'::jsonb),
                         '{meets}', '"sits"'::jsonb, true)
   where content_id = any(on_top)
     and slot = 'hat';
  get diagnostics touched = row_count;
  raise notice 'on top of the head: % items set to sits', touched;

  update public.avatar_items
     set fit = jsonb_set(coalesce(fit, '{"p":[0,0,0],"r":[0,0,0],"s":1}'::jsonb),
                         '{meets}', '"swallows"'::jsonb, true)
   where content_id = any(enclosing)
     and slot = 'hat';
  get diagnostics touched = row_count;
  raise notice 'the head goes inside: % items set to swallows', touched;
end $$;

/*
 * Every fit this touched must still pass the server's own guard, or the
 * engine would be reading values that saving the item would refuse.
 */
do $$
declare bad integer;
begin
  select count(*) into bad
    from public.avatar_items
   where slot = 'hat' and not public.sane_fit(fit);
  if bad > 0 then
    raise exception '% hat fits no longer pass sane_fit', bad;
  end if;
  raise notice 'every hat fit still passes sane_fit';
end $$;

commit;
