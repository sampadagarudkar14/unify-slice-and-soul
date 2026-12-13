-- Run MANUALLY by the owner in the Supabase SQL editor (it runs as postgres).
-- There is no UI, API or agent path that grants super_admin (DR-03).
-- 1. The owner first signs up in the app, so a profiles row exists.
-- 2. Replace the e-mail address on the marked line with the owner's sign-in e-mail.
-- 3. Run the whole block. It changes exactly one row or changes nothing.

do $$
declare
  target_email constant text := 'owner@example.com'; -- replace with the owner's sign-in e-mail
  promoted integer;
begin
  update public.profiles as p
     set role = 'super_admin'
    from auth.users as u
   where u.id = p.id
     and lower(u.email) = lower(target_email)
     and p.role = 'user';

  get diagnostics promoted = row_count;
  if promoted <> 1 then
    raise exception 'Expected to promote exactly 1 user, matched %. Nothing was changed.', promoted;
  end if;
  raise notice 'Promoted % to super_admin.', target_email;
end;
$$;

-- The partial unique index profiles_single_super_admin makes a second super_admin
-- fail with a unique violation. To hand the role to someone else, demote first:
--   update public.profiles set role = 'user' where role = 'super_admin';
-- Server checks read public.profiles on every request, so a change applies at once;
-- a UI that reads a token claim only updates after the next token refresh.
