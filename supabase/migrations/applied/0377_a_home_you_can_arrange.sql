begin;

-- A Home somebody has arranged for themselves.
--
-- Staw, with Polytoria's "Customize Homepage" beside ours: "we'd like to have
-- a homepage customization too". Home is eight shelves, and not everybody
-- wants all eight - somebody who does not build has no use for "Yours to
-- tinker with", and somebody who is not in a Community has no use for their
-- crowds.
--
-- **What is stored is what is switched OFF**, not what is on. The list grows:
-- a shelf added next month is on for everybody who has never opened this
-- dialog, and on for everybody who has, because nobody has turned off a
-- thing that did not exist. Storing what is on would have every one of those
-- people miss it.
--
-- One row per person, theirs alone. It is a display preference and nobody
-- else has any business reading which shelves somebody hides.
create table if not exists public.home_shelves (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  hidden text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.home_shelves enable row level security;

-- Yours and only yours, to read and to write.
drop policy if exists home_shelves_are_mine on public.home_shelves;
create policy home_shelves_are_mine on public.home_shelves
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- The grants, in the same file as the table - a policy without them is a
-- table nobody can reach, which this project has built twice.
grant select, insert, update, delete on public.home_shelves to authenticated;

/**
 * Putting your Home back the way you want it.
 *
 * Deliberately *not* `security definer`: the row being written is the
 * caller's own, so the policy above is the check, and a definer here would
 * be a function that can write anybody's row guarded only by its own
 * arithmetic.
 *
 * The cap is on the number of names rather than on which names: the page
 * decides what a shelf is called and this should not have to be changed
 * every time one is added. Thirty-two is far more shelves than Home will
 * ever have and far fewer than somebody could use to make a row worth
 * storing megabytes for.
 */
create or replace function public.set_home_shelves(hide text[])
returns void
language plpgsql
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  want text[] := coalesce(hide, '{}');
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if array_length(want, 1) > 32 then
    raise exception 'That is more shelves than Home has.';
  end if;

  insert into public.home_shelves (user_id, hidden, updated_at)
  values (me, want, now())
  on conflict (user_id) do update
    set hidden = excluded.hidden, updated_at = now();
end;
$$;

grant execute on function public.set_home_shelves to authenticated;

commit;
