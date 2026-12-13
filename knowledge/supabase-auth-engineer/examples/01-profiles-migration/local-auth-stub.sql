-- TEST HARNESS ONLY. Never run this in a Supabase project: Supabase already provides
-- the auth schema, auth.users, auth.uid() and the anon/authenticated roles.
-- It mimics the small part of Supabase that migration.sql depends on, so the
-- migration can be executed on a plain local PostgreSQL 16 server.

create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  raw_app_meta_data  jsonb not null default '{}'::jsonb
);

-- Supabase's auth.uid() reads the sub claim of the request JWT. Here the test sets it with
-- set_config('request.jwt.claim.sub', ..., true).
create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
