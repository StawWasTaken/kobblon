begin;

/*
 * A thing switched on for some of the accounts, for a fortnight.
 *
 * Staw asked for stickers "with a 2 week beta for half the accounts", and
 * the half has to be the same half in all three windows. If the website
 * picks its own half and the Launcher picks its own, a person has stickers
 * on one screen and not the other, which reads as a broken build rather
 * than a beta.
 *
 * So the half is decided here, once, by the database, and everybody asks.
 *
 * Why a table and not a constant: the fortnight ends, and when it does
 * Staw wants to extend it or open it to everybody without either session
 * shipping a build. One `update` does both.
 */

set search_path = public, extensions;

create table if not exists public.betas (
  name text primary key
    check (name ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(name) between 2 and 40),

  /** What it is called where somebody reads it. */
  label text not null check (length(btrim(label)) between 1 and 60),

  opened_at timestamptz not null default now(),

  /** How long it runs from `opened_at`. A fortnight, here. */
  days int not null default 14 check (days between 1 and 3650),

  /** Out of a hundred. 50 is half; 100 is everybody. */
  share int not null default 50 check (share between 0 and 100)
);

/*
 * Grants in the same file as the table, which is the fourth trap in
 * CLAUDE.md: a policy says which rows a role may see and a grant says
 * whether the role may touch the table at all, and a new table has none.
 * A page shows "ends Tuesday", so it reads this.
 */
grant select on public.betas to anon, authenticated;

alter table public.betas enable row level security;

drop policy if exists betas_read on public.betas;
create policy betas_read on public.betas for select using (true);

/* Nothing writes it from a client. Opening or extending one is a hand on
   the service role, same as adding a sticker pack. */

comment on table public.betas is
  'A feature switched on for a share of the accounts, for a stretch of days.';

/*
 * Which side of the line this account is on.
 *
 * Hashed rather than counted, because counted needs a list and a list
 * needs to be maintained: 40 000 accounts in and a half is still one
 * `md5`. Seeded with the beta's own name, so the second beta does not pick
 * the same half as the first and leave the same people testing everything.
 *
 * Seven hex characters rather than eight, on purpose: 28 bits is always
 * positive, and `::bit(32)::int` is signed, so an eighth character turns
 * half the accounts into a negative modulo and `< share` reads true for
 * all of them. That is the whole bug, and it looks like nothing.
 */
create or replace function public.in_beta(which text)
returns boolean
language sql stable security definer
set search_path = public, extensions as $$
  select case
    when auth.uid() is null then false
    /* Staff see everything. A beta nobody minding the shop can see is a
       beta nobody can be asked about. */
    when public.is_moderator() then true
    else exists (
      select 1 from public.betas b
       where b.name = which
         and now() < b.opened_at + (b.days || ' days')::interval
         and (('x' || substr(md5(auth.uid()::text || ':' || b.name), 1, 7))::bit(28)::int % 100)
             < b.share
    )
  end
$$;

grant execute on function public.in_beta(text) to anon, authenticated;

/*
 * The same answer with its dates, for a page that says so out loud.
 *
 * `in_it` is the line above. `running` is whether the fortnight is still
 * on at all, which is a different question: a page wants to say "the beta
 * is over" rather than show nothing and look broken.
 */
create or replace function public.beta_state(which text)
returns table (name text, label text, running boolean, in_it boolean, ends_at timestamptz, share int)
language sql stable security definer
set search_path = public, extensions as $$
  select b.name, b.label,
         now() < b.opened_at + (b.days || ' days')::interval,
         public.in_beta(b.name),
         b.opened_at + (b.days || ' days')::interval,
         b.share
    from public.betas b
   where b.name = which
$$;

grant execute on function public.beta_state(text) to anon, authenticated;

/* ------------------------------------------------------------ the first one */

insert into public.betas (name, label, days, share)
values ('stickers', 'Stickers', 14, 50)
on conflict (name) do nothing;

commit;
