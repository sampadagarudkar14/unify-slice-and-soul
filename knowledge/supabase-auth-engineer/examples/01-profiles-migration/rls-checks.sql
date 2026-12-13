-- TEST HARNESS ONLY (psql script). Run after local-auth-stub.sql and migration.sql
-- on a throwaway local PostgreSQL database. Every check raises an error if it fails;
-- run with ON_ERROR_STOP so the first failure stops the script.
\set ON_ERROR_STOP 1

-- Sign-ups (as the Auth server would insert them).
insert into auth.users (email, raw_user_meta_data) values
  ('alice@example.com', '{"full_name":"Alice"}'),
  ('bob@example.com',   '{"name":"Bob"}'),
  ('owner@example.com', '{"full_name":"Owner"}'),
  ('mallory@example.com', '{"full_name":"Mallory","role":"super_admin"}'),
  ('long@example.com', jsonb_build_object('full_name', repeat('x', 200)));
select id as alice from auth.users where email = 'alice@example.com' \gset
select id as bob from auth.users where email = 'bob@example.com' \gset

do $$ begin
  assert (select count(*) from public.profiles) = 5, 'C1 trigger must create one profile per sign-up';
  assert (select display_name from public.profiles p join auth.users u using (id) where u.email = 'bob@example.com') = 'Bob', 'C2 display name from metadata';
  assert (select role from public.profiles p join auth.users u using (id) where u.email = 'mallory@example.com') = 'user', 'C3 role in user_metadata must be ignored';
  assert (select char_length(display_name) from public.profiles p join auth.users u using (id) where u.email = 'long@example.com') = 80, 'C4 long names truncated, sign-up not blocked';
  raise notice 'PASS C1-C4 trigger, defaults, metadata ignored for role, truncation';
end $$;

-- Alice, signed in.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'alice', true);
do $$ declare n int; begin
  assert (select count(*) from public.profiles) = 1, 'C5 user sees only own row';
  update public.profiles set display_name = 'Alice B' where true;
  get diagnostics n = row_count;
  assert n = 1, 'C6 user can update own display_name (and only own row)';
  begin
    update public.profiles set role = 'super_admin' where id = (select auth.uid());
    raise exception 'C7 FAILED: role update was allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.profiles (id) values (gen_random_uuid());
    raise exception 'C8 FAILED: insert was allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set id = gen_random_uuid();
    raise exception 'C9 FAILED: id update was allowed';
  exception when insufficient_privilege then null; end;
  assert public.is_super_admin() = false, 'C10 alice is not super admin';
  raise notice 'PASS C5-C10 own-row read/update, role/id/insert refused';
end $$;
commit;

-- Alice tries to edit Bob's row by id: RLS hides it, 0 rows change.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'alice', true);
update public.profiles set display_name = 'hacked' where id = :'bob';
commit;
do $$ begin
  assert (select display_name from public.profiles p join auth.users u using (id) where u.email = 'bob@example.com') = 'Bob', 'C11 other user row unchanged';
  raise notice 'PASS C11 cannot update another user''s row';
end $$;

-- Anonymous visitor.
begin;
set local role anon;
do $$ begin
  begin
    perform 1 from public.profiles;
    raise exception 'C12 FAILED: anon could read profiles';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS C12 anon has no access';
end $$;
commit;

-- Owner promotion (runs as the database owner, like the SQL editor).
\i promote-super-admin.sql
do $$ begin
  assert (select count(*) from public.profiles where role = 'super_admin') = 1, 'C13 exactly one super admin';
  begin
    update public.profiles set role = 'super_admin'
      where id = (select id from auth.users where email = 'bob@example.com');
    raise exception 'C14 FAILED: second super_admin allowed';
  exception when unique_violation then null; end;
  raise notice 'PASS C13-C14 promotion works, second super_admin refused';
end $$;

select id as owner from auth.users where email = 'owner@example.com' \gset
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true);
do $$ begin
  assert public.is_super_admin() = true, 'C15 owner is super admin';
  raise notice 'PASS C15 is_super_admin() true for the owner';
end $$;
commit;

-- Re-running the promotion must fail and change nothing (owner is no longer role 'user').
do $$ begin
  begin
    execute $q$
      do $inner$ declare n int; begin
        update public.profiles p set role = 'super_admin' from auth.users u
         where u.id = p.id and lower(u.email) = 'owner@example.com' and p.role = 'user';
        get diagnostics n = row_count;
        if n <> 1 then raise exception 'matched %', n; end if;
      end $inner$ $q$;
    raise exception 'C16 FAILED: re-run did not raise';
  exception when raise_exception then
    if sqlerrm like 'C16 FAILED%' then raise; end if;
  end;
  raise notice 'PASS C16 re-running the promotion raises and changes nothing';
end $$;

-- Deleting the auth user removes the profile.
delete from auth.users where email = 'bob@example.com';
do $$ begin
  assert (select count(*) from public.profiles) = 4, 'C17 profile removed with the auth user';
  raise notice 'PASS C17 on delete cascade';
end $$;

\echo ALL RLS CHECKS PASSED
