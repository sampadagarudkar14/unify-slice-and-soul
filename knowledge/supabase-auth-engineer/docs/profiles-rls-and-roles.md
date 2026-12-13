Source: https://supabase.com/docs/guides/auth/managing-user-data (retrieved 2026-12-13, page updated 2026-12-02)
Also: https://supabase.com/docs/guides/database/postgres/row-level-security and https://supabase.com/docs/guides/database/postgres/custom-claims-and-role-based-access-control-rbac (both retrieved 2026-12-13; the RBAC page now lives at /docs/guides/api/custom-claims-and-role-based-access-control-rbac)

# Profiles table, Row Level Security and roles

## Profiles pattern (verified, User Management page)
- The `auth` schema is not exposed by the generated API. Keep user data in a `public` table that references `auth.users` **with `on delete cascade`**, enable RLS, and grant each role only what it needs.
- Reference only **primary keys** of Supabase-managed tables (they are guaranteed not to change).
- Create the row with an `after insert on auth.users` trigger calling a `security definer set search_path = ''` function. Schema-qualify every name (`public.profiles`), or every sign-up fails with "Database error saving new user". "If the trigger fails, it could block signups."
- Don't insert the profile from the client: there is no insert policy, so it fails with an RLS error. Functions created in the dashboard or migrations are owned by `postgres`, which bypasses RLS, which is why the trigger can insert.
- Policies: select `to authenticated using ((select auth.uid()) = id)`; update with the same `using` **and** `with check`, so a user cannot re-key the row.
- **Metadata:** "Users can edit their own user metadata, so a role or tenant ID stored there lets a user grant themselves access." Do not use `user_metadata` (including the JWT claim) in RLS or authorization. `app_metadata` (`raw_app_meta_data`) cannot be changed by users; set it from a trusted server with the secret key.
- Deleting a user cascades to `auth.sessions` and invalidates refresh tokens, but an access token already issued stays valid until `exp`. Close the window for sensitive operations by checking the `session_id` claim against `auth.sessions`.

## RLS rules (verified, RLS page)
- A table in an exposed schema **without RLS is readable and writable by any role with a grant**. On projects that still grant `anon` and `authenticated` by default, revoke those grants; adding policies does not remove them.
- Grants are checked before policies. `service_role` (secret key) bypasses RLS, but only when the request carries no user access token.
- `auth.uid()` returns `null` when the JWT has no `sub` (every `anon` request). Never add an `or auth.uid() is null` branch. Always name the role (`to authenticated`).
- Wrap helper calls as `(select auth.uid())`: the optimizer then runs it once per statement (an initPlan) instead of per row. Index the filter columns.
- Views are created with `security definer` semantics by `postgres` and bypass RLS unless made safe.
- MFA: a restrictive policy can require `(select auth.jwt() ->> 'aal') = 'aal2'`.
- A JWT is not refreshed when `app_metadata` changes; claims update only after the next token refresh.

## Custom claims / RBAC (verified, RBAC page)
- A **Custom Access Token Auth Hook** runs before a token is issued and can add a claim such as `user_role`. Enable it at Authentication → Hooks (**Beta**).
- The example keeps roles in `public.user_roles` with RLS on and **no** policy for `anon`/`authenticated`; it grants execute on the hook to `supabase_auth_admin` and revokes it from `authenticated, anon, public`. Without RLS, "any signed-in user could ... insert a row that grants themselves the admin role".
- The hook changes only the access token, not the auth response: the client must decode `session.access_token` to read the claim.

## Unify design (DR-03, PROPOSED details)
- DR-03 puts `role` on `profiles` (default `'user'`, exactly one `super_admin`). Because users may update their own profile row, the role column needs a **column-level guard**: `revoke update` on the table and `grant update (display_name, avatar_url)` only. Tested in `../examples/01-profiles-migration/` (check C7).
- A partial unique index allows at most one `super_admin`.
- The owner promotes themselves manually in the SQL editor; there is no UI path.
- Server checks read `profiles.role` on every request (immediate effect). A Custom Access Token Hook claim is optional and only for showing or hiding the Agents link in the UI.
- Conflict to flag: `docs/07-architecture.md` §3.3 sketches roles `customer/staff/admin/super_admin` with default `customer`; DR-03 (owner decision) is `user/super_admin` with default `user`. The examples follow DR-03.
