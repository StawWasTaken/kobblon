begin;

/*
 * A private nickname for a friend.
 *
 * Staw: "make it so we can give a friend nickname to ur friends and its
 * like it calls ur friend like that everywhere you are with them instead
 * of their displayname but only you sees this cuz yeah you can write
 * anything while u cant when u have ur own username or displayname like
 * spaces, special characters, unique, etc".
 *
 * So this is the one name on Kobblon with almost no rules: it is not a
 * handle, it is not unique, nobody is addressed by it and nobody else can
 * read it. It is a note you wrote on your own phone about somebody in your
 * contacts.
 *
 * **Which means the privacy is the feature, not a nicety.** One policy,
 * `owner_id = auth.uid()`, on every operation. A nickname that leaks is
 * worse than no nickname: it is a private opinion about somebody,
 * published, under your name. Nothing joins this table into a list
 * anybody else reads, and no function returns somebody else's rows.
 *
 * Because of that there is no censor on it either. A censor exists to
 * protect the person who would read the words, and the only person who
 * can read these is the one who typed them.
 */

set search_path = public, extensions;

create table if not exists public.friend_nicknames (
  /** Whose note this is. The only person who will ever read it. */
  owner_id uuid not null references public.profiles on delete cascade,
  /** Who it is about. */
  about_id uuid not null references public.profiles on delete cascade,
  /*
   * Anything at all, within reason: spaces, punctuation, emoji, repeats of
   * somebody else's name. The cap is what a name can be drawn in, not a
   * rule about what it may say. Control characters are out because they
   * are not characters anybody typed on purpose.
   */
  name text not null check (
    char_length(btrim(name)) between 1 and 32
    and name !~ '[\u0000-\u001F\u007F]'
  ),
  updated_at timestamptz not null default now(),
  primary key (owner_id, about_id),
  /** Naming yourself is not a thing this is for. */
  constraint friend_nicknames_not_yourself check (owner_id <> about_id)
);

create index if not exists friend_nicknames_by_owner
  on public.friend_nicknames (owner_id);

alter table public.friend_nicknames enable row level security;

/*
 * The grant in the same file as the table and the policy. A policy says
 * which rows a role may see; a grant says whether the role may touch the
 * table at all, and a new table has no grants.
 */
grant select, insert, update, delete on public.friend_nicknames to authenticated;
revoke all on public.friend_nicknames from anon;

drop policy if exists friend_nicknames_are_mine on public.friend_nicknames;
create policy friend_nicknames_are_mine
  on public.friend_nicknames
  for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- ------------------------------------------------------------- writing

/**
 * Set a nickname, or clear it by passing null.
 *
 * A function as well as the policy, because the trimming and the length
 * belong in one place rather than in every client - and because "clear
 * it" written as a delete in the browser is one typo away from clearing
 * all of them.
 */
create or replace function public.set_friend_nickname(about uuid, name text)
returns void
language plpgsql security definer
set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  said text := nullif(btrim(coalesce(name, '')), '');
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if about is null or about = me then
    raise exception 'Pick somebody else.';
  end if;

  if said is null then
    delete from public.friend_nicknames where owner_id = me and about_id = about;
    return;
  end if;

  if char_length(said) > 32 then
    raise exception 'Thirty-two characters at most.';
  end if;

  insert into public.friend_nicknames (owner_id, about_id, name, updated_at)
  values (me, about, said, now())
  on conflict (owner_id, about_id)
    do update set name = excluded.name, updated_at = now();
end $$;

grant execute on function public.set_friend_nickname(uuid, text) to authenticated;

/**
 * Every nickname you have given, for the tab you have open.
 *
 * One call rather than one per name: a friends list is forty rows and a
 * chat dock is another twenty, and all of them want the same small map.
 * `security invoker` deliberately - the policy above is the whole of the
 * access decision, and a definer here would be a second place to get it
 * wrong.
 */
create or replace function public.my_friend_nicknames()
returns table (about_id uuid, name text)
language sql stable
set search_path = public, extensions as $$
  select n.about_id, n.name
    from public.friend_nicknames n
   where n.owner_id = auth.uid();
$$;

grant execute on function public.my_friend_nicknames() to authenticated;

commit;
