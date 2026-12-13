-- Worked example: public.profiles linked to auth.users, with RLS (DR-03).
-- Pattern from https://supabase.com/docs/guides/auth/managing-user-data and
-- https://supabase.com/docs/guides/database/postgres/row-level-security (retrieved 2026-12-13).
-- In a real project this file would live in supabase/migrations/ (never agent-editable).

-- 1. Table. id is the primary key AND a reference to the auth.users primary key.
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  avatar_url   text check (char_length(avatar_url) <= 500),
  role         text not null default 'user' check (role in ('user', 'super_admin')),
  created_at   timestamptz not null default now()
);

comment on column public.profiles.role is
  'Authorization role. Changed only by the owner with promote-super-admin.sql. Never read user_metadata for this.';

-- Exactly one super_admin at most: a second promotion fails with a unique violation.
create unique index profiles_single_super_admin
  on public.profiles (role)
  where role = 'super_admin';

-- 2. Row Level Security, deny by default.
alter table public.profiles enable row level security;

-- Some projects grant every privilege on new public tables to anon and authenticated.
-- Start from nothing, then grant only what is needed.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
-- Column privileges: a signed-in user may update ONLY these columns.
-- "update profiles set role = 'super_admin'" fails with "permission denied" before RLS runs.
grant update (display_name, avatar_url) on table public.profiles to authenticated;
-- No insert or delete grants: the trigger inserts, and auth.users deletion cascades.

create policy "profiles: read own row"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: update own row"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. Create the profile when a user signs up (email/password or Google).
-- security definer + empty search_path, every name schema-qualified, as the docs require.
-- user_metadata is used for a display name only (cosmetic), never for the role.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80),
    left(new.raw_user_meta_data ->> 'avatar_url', 500)
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Helper for RLS policies on other tables (agent proposals, audit log):
-- "is the caller the super admin?" Reads the database, not the token.
create function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'super_admin'
  );
$$;

revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;
