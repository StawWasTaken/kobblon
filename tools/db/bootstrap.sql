-- The parts of Supabase the migrations assume exist.
create extension if not exists pgcrypto;
create extension if not exists "uuid-ossp";

create schema if not exists extensions;
create schema if not exists auth;
create schema if not exists storage;

do $$ begin
  create role anon nologin;
exception when duplicate_object then null; end $$;
do $$ begin
  create role authenticated nologin;
exception when duplicate_object then null; end $$;
do $$ begin
  create role service_role nologin bypassrls;
exception when duplicate_object then null; end $$;
do $$ begin
  create role supabase_auth_admin nologin;
exception when duplicate_object then null; end $$;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema extensions to anon, authenticated, service_role;
grant usage on schema storage to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb,
  /* `handle_new_user()` reads this, so a row without it is a trigger
     failure at the one moment an account is created. */
  is_anonymous boolean not null default false,
  created_at timestamptz not null default now()
);

/*
 * Supabase ships this publication and several migrations add tables to
 * it. Nothing here listens to it; it exists so `alter publication` finds
 * something.
 */
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime')
  then create publication supabase_realtime;
  end if;
end
$$;

/*
 * The real one reads `request.jwt.claim.sub`. Writing it any other way is
 * how a harness ends up silently anonymous: CLAUDE.md names this exact
 * trap, where `request.jwt.claims` as JSON makes every identity check pass
 * for the wrong reason.
 */
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create or replace function auth.role() returns text
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon')
$$;

create or replace function auth.email() returns text
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.email', true), '')
$$;

grant execute on function auth.uid() to anon, authenticated, service_role;
grant execute on function auth.role() to anon, authenticated, service_role;
grant execute on function auth.email() to anon, authenticated, service_role;

create table if not exists storage.buckets (
  id text primary key,
  name text,
  public boolean default false,
  /*
   * The columns the real `storage.buckets` has and the migrations set.
   * Without them 0006 onwards die on "column does not exist" and take
   * ninety files with them, which reads as the schema being broken
   * rather than the harness being thin.
   */
  file_size_limit bigint,
  allowed_mime_types text[],
  avif_autodetection boolean default false,
  owner uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets,
  name text,
  owner uuid,
  created_at timestamptz default now(),
  metadata jsonb
);

create or replace function storage.foldername(name text)
returns text[] language sql immutable as $$
  select string_to_array(regexp_replace(name, '/[^/]*$', ''), '/')
$$;

create or replace function storage.filename(name text)
returns text language sql immutable as $$
  select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)]
$$;

grant all on storage.objects to anon, authenticated, service_role;
grant all on storage.buckets to anon, authenticated, service_role;

insert into storage.buckets (id, name, public) values
  ('uploads','uploads',false), ('worlds','worlds',false),
  ('avatars','avatars',true), ('catalog','catalog',true)
on conflict do nothing;
alter table auth.users add column if not exists is_anonymous boolean default false;

/*
 * Supabase grants anon/authenticated on the public schema's tables once,
 * at project creation, so the earliest tables carry grants that no
 * migration in this repository contains. `public.assets` is one: the
 * shipped `uploads_worn_read` policy (0114) joins it from a storage
 * policy, which only works if `authenticated` may select it.
 *
 * Granted narrowly rather than with `grant select on all tables`, which
 * would also grant every NEW table and quietly hide CLAUDE.md's fourth
 * trap - a table whose own grants were forgotten. That trap has to stay
 * catchable here.
 */
do $$ begin
  if to_regclass('public.assets') is not null then
    execute 'grant select on public.assets to anon, authenticated';
  end if;
end $$;
