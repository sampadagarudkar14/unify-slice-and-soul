# supabase-auth-engineer worked examples

| Example | What it shows | How it was checked |
|---|---|---|
| `01-profiles-migration/migration.sql` | `public.profiles` linked to `auth.users` (`id uuid primary key references auth.users on delete cascade`), `role text not null default 'user' check (role in ('user','super_admin'))` (DR-03), RLS on, select-own-row and update-own-row policies with `(select auth.uid())`, column privileges so users can update only `display_name` and `avatar_url` (never `role` or `id`), a partial unique index allowing one `super_admin`, a `security definer set search_path = ''` sign-up trigger, and an `is_super_admin()` helper. | Executed on local PostgreSQL 16 (see run record) |
| `01-profiles-migration/promote-super-admin.sql` | The script the owner runs by hand in the SQL editor to promote exactly one account; it raises and changes nothing unless exactly one `user` row matches. | Executed as part of `rls-checks.sql` |
| `01-profiles-migration/local-auth-stub.sql`, `rls-checks.sql` | Test harness only: a minimal stand-in for Supabase's `auth` schema, `auth.uid()` and the `anon`/`authenticated` roles, and 17 assertions (C1–C17). Never run the stub in a Supabase project. | — |
| `02-jwt-verification/verify-supabase-jwt.mjs` + `.test.mjs` | Verifying a Supabase-style ES256 access token against a JWKS with `node:crypto` (alg allow-list, `kid` lookup, signature, `exp`/`nbf`, `iss`, `aud = authenticated`, `role = authenticated`), then authorizing `super_admin` from a database lookup, never from `user_metadata`, failing closed. | `node --test` (see run record) |

## Run record (2026-12-13)

### SQL (example 01)
- Environment: throwaway local cluster, PostgreSQL 16.15 (Ubuntu), started with `initdb` + `pg_ctl` in a temporary directory and deleted afterwards. Nothing was installed.
- Commands (run in the example folder, as the `postgres` OS user):
  - `createdb unify_test`
  - `psql -d unify_test -v ON_ERROR_STOP=1 -q -f local-auth-stub.sql -f migration.sql`
  - `psql -d unify_test -v ON_ERROR_STOP=1 -q -f rls-checks.sql`
- Result: all 17 checks passed (`NOTICE: PASS C1-C4 ... PASS C17`, then `ALL RLS CHECKS PASSED`).
- Mutation check: replacing the column grant with `grant update on table public.profiles to authenticated` made the script stop at `ERROR: C7 FAILED: role update was allowed`, so the harness really detects a role-escalation bug.
- Limits: this is plain PostgreSQL with a stub, not Supabase. It does not exercise PostgREST, the real `auth.uid()` implementation, Supabase default grants, or the security advisors. Run the migration on a Supabase branch or local Supabase CLI stack before relying on it.

### Node (example 02)
- Command (from the repository root): `node --test knowledge/supabase-auth-engineer/examples/02-jwt-verification/*.test.mjs`
- Node v22.23.5. Result: **11 tests, 11 pass, 0 fail**.
- A fresh P-256 key pair is generated in each run; no key material is stored.

## Why the teaching verifier is not the production code
Supabase recommends `supabase.auth.getClaims()` or a maintained library such as `jose` rather than your own verification. The example uses only `node:crypto` so it runs with no install and makes every check visible for review. Production functions should use `getClaims()` or `jose` and keep the same tests (signed tokens from a generated key) as a contract.
