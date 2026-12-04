begin;

/*
 * "Reacting is a Klub thing" - said to somebody who is in the Klub.
 *
 * `in_the_klub` was written as
 *
 *     target uuid default auth.uid()
 *
 * which reads as "whoever is asking, unless they name somebody else", and
 * is not that. A default in Postgres fills in an argument that was
 * **omitted**. An argument that was passed as null was not omitted: it was
 * passed, and it is null. So `in_the_klub(null, 'lite')` asks whether
 * nobody is in the Klub, which they are not.
 *
 * The website sends exactly that. `inTheKlub()` takes an optional person
 * and posts `{ target: target ?? null }`, because PostgREST needs the
 * argument named - so every Klub check made by the site about the person
 * making it answered no. Reacting to a World was the visible one; it is
 * the same for anything else that asks.
 *
 * This is the first trap in CLAUDE.md wearing a fourth disguise: a value
 * decided before the thing that decides it. `auth.uid()` here is not read
 * at the moment of use, it is read only in the case where nothing was
 * handed in - and the broken call passes the first question, because the
 * function exists, is granted, returns a boolean and never errors.
 *
 * The fix is to ask at the moment of use. `coalesce(target, auth.uid())`
 * means null and omitted are the same question, which is what every
 * caller already believed. The client is being corrected as well, to omit
 * the argument rather than send a null, but the function is the fix: a
 * caller cannot get this wrong any more, and there are three other places
 * on the site that ask this.
 *
 * Note what this does NOT do: `in_the_klub(someone_else)` still asks
 * about that person, and a null tier still answers no. Only the "who is
 * asking" case changes, and it changes from wrong to right.
 */
create or replace function public.in_the_klub(
  target uuid default auth.uid(), at_least text default 'lite'
)
returns boolean
language sql stable security definer
set search_path = public, extensions as $$
  select case public.klub_of(coalesce(target, auth.uid()))
           when 'life' then 3 when 'klub' then 2 when 'lite' then 1 else 0
         end
       >= case at_least
            when 'life' then 3 when 'klub' then 2 else 1
          end
$$;

grant execute on function public.in_the_klub(uuid, text) to anon, authenticated;

commit;
