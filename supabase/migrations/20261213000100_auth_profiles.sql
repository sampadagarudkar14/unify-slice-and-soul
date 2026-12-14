-- Unify migration 1 of 3: profiles, roles and the single super_admin (DR-03, DR-24).
-- Owner: supabase-auth-engineer (Dax). Reviewed against security-engineer findings T-H2.
-- Run order: 100 -> 200 -> 300, then supabase/seed.sql. Never agent-editable (deny-list).
--
-- Rules encoded here:
--  * Roles are only 'user' (default) and 'super_admin'.
--  * Users can never change their own role (no column grant on role).
--  * At most one super_admin (partial unique index). The owner promotes it by hand
--    with supabase/scripts/promote-super-admin.sql.
--  * Authorization never reads user_metadata.

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text check (char_length(display_name) <= 80),
  role          text not null default 'user' check (role in ('user', 'super_admin')),
  personalize   boolean not null default false,  -- consent: use my order history for picks
  created_at    timestamptz not null default now()
);

comment on column public.profiles.role is
  'Authorization role. Changed only by the owner in the SQL editor. Never read user_metadata for this.';
comment on column public.profiles.personalize is
  'Opt-in consent for personalized recommendations from the user''s own order history.';

create unique index profiles_single_super_admin
  on public.profiles (role)
  where role = 'super_admin';

alter table public.profiles enable row level security;

-- Supabase grants broad table privileges to anon/authenticated by default: start from nothing.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, personalize) on table public.profiles to authenticated;

create policy "profiles: read own row"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: update own row"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Profile row on sign-up (email/password or Google). Display name only from metadata.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80)
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Is the caller a real (non-anonymous) signed-in user? Used by every RPC (T-H2).
create function public.caller_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'anonymous sessions are not allowed' using errcode = '28000';
  end if;
  return uid;
end;
$$;

revoke execute on function public.caller_id() from public, anon;
grant execute on function public.caller_id() to authenticated;

-- "Is the caller the super admin?" Reads the database, never the token.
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
