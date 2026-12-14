-- Security checks for supabase/migrations (T-H1, T-H2, DR-24..DR-26). Run by tests/sql/run.sh
-- on a throwaway local PostgreSQL 16 cluster with tests/sql/supabase-stub.sql.
-- Every check raises an exception on failure, so ON_ERROR_STOP makes the run fail.
\set ON_ERROR_STOP on

-- Fixtures (as the cluster superuser, like the Supabase SQL editor).
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test', '{"full_name":"Alice","role":"super_admin"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'owner@example.test', '{}');
insert into auth.sessions (id, user_id, created_at) values
  ('10000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c', now()),
  ('20000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000c', now() - interval '2 hours');

-- Helper: run SQL as a role with JWT claims; returns the error message or null.
create function pg_temp.try_as(p_role text, p_claims jsonb, p_sql text) returns text
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', coalesce(p_claims::text, ''), true);
  execute format('set local role %I', p_role);
  begin
    execute p_sql;
  exception when others then
    reset role;
    return sqlerrm;
  end;
  reset role;
  return null;
end $$;

create function pg_temp.val_as(p_role text, p_claims jsonb, p_sql text) returns jsonb
language plpgsql as $$
declare r jsonb;
begin
  perform set_config('request.jwt.claims', coalesce(p_claims::text, ''), true);
  execute format('set local role %I', p_role);
  execute p_sql into r;
  reset role;
  return r;
end $$;

create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAILED: %', label; end if;
  raise notice 'PASS %', label;
end $$;

\set A '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aud":"authenticated"}'
\set B '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","aud":"authenticated"}'
\set S_FRESH '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","session_id":"10000000-0000-0000-0000-00000000000c"}'
\set S_OLD '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","session_id":"20000000-0000-0000-0000-00000000000c"}'
\set ANON_USER '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":true}'

begin;
-- Profiles were created by the trigger, role from metadata ignored.
select pg_temp.check((select count(*) = 3 from public.profiles), 'C01 trigger created 3 profiles');
select pg_temp.check((select role = 'user' from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'C02 user_metadata "role" is ignored');
commit;

-- Owner promotes exactly one super admin (as postgres); a second one fails.
update public.profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  begin
    update public.profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-00000000000b';
    raise exception 'FAILED: C03 second super_admin was allowed';
  exception when unique_violation then raise notice 'PASS C03 only one super_admin'; end;
end $$;

begin;
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$update public.profiles set role = 'super_admin' where id = auth.uid()$q$) like 'permission denied%',
  'C04 user cannot change own role');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$update public.profiles set display_name = 'Al' where id = auth.uid()$q$) is null,
  'C05 user can change own display_name');
select pg_temp.check(pg_temp.val_as('authenticated', :'A', $q$select to_jsonb(count(*)) from public.profiles$q$) = '1',
  'C06 user sees only own profile');
select pg_temp.check(pg_temp.val_as('anon', null, $q$select to_jsonb(count(*)) from public.menu_items$q$) = '16',
  'C07 anon can read the menu');
select pg_temp.check(pg_temp.try_as('anon', null, $q$select * from public.orders$q$) like 'permission denied%',
  'C08 anon cannot read orders');
select pg_temp.check(pg_temp.try_as('anon', null,
  $q$select public.place_order('[{"id":"margherita","qty":1}]', gen_random_uuid())$q$) like 'permission denied%',
  'C09 anon cannot execute place_order');
select pg_temp.check(pg_temp.try_as('authenticated', :'A',
  $q$insert into public.orders (user_id, subtotal_cents, total_cents, pickup_eta, idempotency_key) values (auth.uid(), 1, 1, now(), gen_random_uuid())$q$) like 'permission denied%',
  'C10 user cannot insert orders directly');
select pg_temp.check(pg_temp.try_as('authenticated', :'ANON_USER',
  $q$select public.place_order('[{"id":"margherita","qty":1}]', gen_random_uuid())$q$) like '%anonymous%',
  'C11 anonymous sessions are rejected');
commit;

begin;
-- place_order re-prices server-side: client "price" fields are ignored. 2x1400 + 1x600 = 3400.
select pg_temp.check((pg_temp.val_as('authenticated', :'A',
  $q$select public.place_order('[{"id":"margherita","qty":2,"priceCents":1},{"id":"garlic-knots","qty":1}]',
     '30000000-0000-0000-0000-000000000001', 99, 'wet')$q$) ->> 'total_cents')::int = 3400,
  'C12 place_order uses server prices');
select pg_temp.check((select eta_buffer_min = 20 from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000001'),
  'C13 ETA buffer is clamped to 20 minutes');
select pg_temp.check((pg_temp.val_as('authenticated', :'A',
  $q$select public.place_order('[{"id":"margherita","qty":2}]', '30000000-0000-0000-0000-000000000001')$q$) ->> 'reused')::boolean,
  'C14 idempotency key returns the same order');
select pg_temp.check(pg_temp.try_as('authenticated', :'A',
  $q$select public.place_order('[{"id":"margherita","qty":0}]', gen_random_uuid())$q$) is not null,
  'C15 zero quantity rejected');
select pg_temp.check(pg_temp.try_as('authenticated', :'A',
  $q$select public.place_order('[{"id":"not-on-menu","qty":1}]', gen_random_uuid())$q$) like 'item not available%',
  'C16 unknown item rejected');
select pg_temp.check(pg_temp.val_as('authenticated', :'B', $q$select to_jsonb(count(*)) from public.orders$q$) = '0',
  'C17 user B cannot see user A orders');
select pg_temp.check(pg_temp.try_as('authenticated', :'A',
  $q$select public.advance_order_status((select id from public.orders limit 1), 'preparing')$q$) like 'forbidden%',
  'C18 user cannot advance order status');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$select public.business_kpis(30)$q$) like 'forbidden%',
  'C19 user cannot read business KPIs');
select pg_temp.check(pg_temp.try_as('authenticated', :'A',
  $q$select public.place_order('[{"id":"margherita","qty":1}]', gen_random_uuid(), 0, 'normal', true)$q$) like 'not enough points%',
  'C20 reward needs enough confirmed points');
commit;

begin;
-- Super admin moves A's order to picked_up: 34 points become available.
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.advance_order_status(%L, 'preparing'))$q$,
  (select id from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000001')));
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.advance_order_status(%L, 'ready'))$q$,
  (select id from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000001')));
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.advance_order_status(%L, 'picked_up'))$q$,
  (select id from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000001')));
select pg_temp.check((pg_temp.val_as('authenticated', :'A', $q$select public.my_loyalty()$q$) ->> 'available')::int = 34,
  'C21 points available after pickup');
select pg_temp.check((pg_temp.val_as('authenticated', :'S_FRESH', $q$select public.business_kpis(30)$q$) ->> 'orders')::int = 1,
  'C22 super_admin reads KPIs');
select pg_temp.check(pg_temp.val_as('authenticated', :'A', $q$select to_jsonb(count(*)) from public.audit_log$q$) = '0',
  'C23 user cannot read the audit log');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$select public.append_audit('order.placed', 'x')$q$) like 'action not allowed%',
  'C24 append_audit accepts only fixed user-level actions');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$delete from public.audit_log$q$) like 'permission denied%',
  'C25 audit log is append-only for users');
commit;

begin;
-- AI budgets: OFF by default; reserve/record rules.
select pg_temp.check(pg_temp.val_as('authenticated', :'A', $q$select public.ai_reserve('recommend')$q$) ->> 'reason' = 'ai_disabled',
  'C26 paid AI is off by default');
update public.app_settings set ai_enabled = true;
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$select public.ai_record_cost('recommend', 100)$q$) like 'no reserved request%',
  'C27 cost cannot be recorded without a reservation');
select pg_temp.check((pg_temp.val_as('authenticated', :'A', $q$select public.ai_reserve('recommend')$q$) ->> 'allowed')::boolean,
  'C28 reserve allowed when enabled');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$select public.ai_record_cost('recommend', -5)$q$) like 'cost must be positive%',
  'C29 negative cost rejected (no reset)');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$select public.ai_record_cost('recommend', 999999999)$q$) is null,
  'C30a over-reported cost accepted but capped');
select pg_temp.check((select cost_micros = 5000 from public.usage_counters where user_id = '00000000-0000-0000-0000-00000000000a'),
  'C30b recorded cost is capped per call');
select pg_temp.check(pg_temp.try_as('authenticated', :'A', $q$select public.ai_reserve('agent_chat')$q$) is not null
  or pg_temp.val_as('authenticated', :'A', $q$select public.ai_reserve('agent_chat')$q$) ->> 'reason' = 'agents_disabled',
  'C31 agent chat not available to users');
update public.usage_counters set cost_micros = 20000 where user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check(pg_temp.val_as('authenticated', :'A', $q$select public.ai_reserve('recommend')$q$) ->> 'reason' = 'user_budget',
  'C32 per-user daily budget enforced');
update public.app_settings set global_daily_ai_micros = 20000;
select pg_temp.check(pg_temp.val_as('authenticated', :'B', $q$select public.ai_reserve('recommend')$q$) ->> 'reason' = 'global_budget',
  'C33 global daily budget enforced');
rollback;

begin;
-- Agent proposals.
select pg_temp.check(pg_temp.try_as('authenticated', :'A',
  $q$select public.create_proposal('ui-designer-apple-liquid-glass', 't', 'r', '[{"path":"src/content/home.json","operation":"update","new_content":"{}"}]', repeat('a', 40))$q$) like 'forbidden%',
  'C34 user cannot create proposals');
select pg_temp.check(pg_temp.try_as('authenticated', :'S_FRESH',
  $q$select public.create_proposal('x', 't', 'r', '[{"path":"src/content/home.json","operation":"update","new_content":"{}"}]', repeat('a', 40))$q$) like 'agents are disabled%',
  'C35 proposals blocked while agents_enabled is off');
update public.app_settings set agents_enabled = true;
select pg_temp.check(pg_temp.try_as('authenticated', :'S_FRESH',
  $q$select public.create_proposal('x', 't', 'r', '[{"path":"netlify/functions/agent-approve.mts","operation":"update","new_content":"x"}]', repeat('a', 40))$q$) like 'path not allowed%',
  'C36 SQL layer refuses non-content paths');
select pg_temp.check(pg_temp.try_as('authenticated', :'S_FRESH',
  $q$select public.create_proposal('x', 't', 'r', '[{"path":"src/content/../sw.js","operation":"update","new_content":"x"}]', repeat('a', 40))$q$) like 'path not allowed%',
  'C37 SQL layer refuses traversal');
create temp table ids (n int, id uuid);
grant all on ids to authenticated;
insert into ids select i, (pg_temp.val_as('authenticated', :'S_FRESH',
  $q$select to_jsonb(public.create_proposal('ui-designer-apple-liquid-glass', 'Tagline', 'r', '[{"path":"src/content/home.json","operation":"update","new_content":"{}"}]', repeat('a', 40)))$q$) #>> '{}')::uuid
  from generate_series(1, 3) i;
select pg_temp.check(pg_temp.val_as('authenticated', :'S_FRESH', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 1))) ->> 'reason' = 'approve_disabled',
  'C38 approve is off by default');
update public.app_settings set approve_enabled = true;
select pg_temp.check(pg_temp.val_as('authenticated', :'S_OLD', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 1))) ->> 'reason' = 'reauth_required',
  'C39 T-H1: a 2-hour-old session (even if just refreshed) must re-authenticate');
select pg_temp.check(pg_temp.val_as('authenticated', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 1))) ->> 'reason' = 'reauth_required',
  'C40 T-H1: token without session_id must re-authenticate');
select pg_temp.check((pg_temp.val_as('authenticated', :'S_FRESH', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 1))) ->> 'ok')::boolean,
  'C41 fresh session can claim');
select pg_temp.check(pg_temp.val_as('authenticated', :'S_FRESH', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 2))) ->> 'reason' = 'another_commit_in_progress',
  'C42 only one commit in flight');
select pg_temp.check(pg_temp.try_as('authenticated', :'S_FRESH', format($q$select public.transition_proposal(%L, 'committed')$q$, (select id from ids where n = 1))) like 'committed requires a commit SHA%',
  'C43 committed requires a commit SHA');
select pg_temp.check(pg_temp.try_as('authenticated', :'S_FRESH', format($q$select public.transition_proposal(%L, 'committed', %L)$q$, (select id from ids where n = 1), repeat('b', 40))) is null,
  'C44 committing -> committed with SHA');
select pg_temp.check(pg_temp.try_as('authenticated', :'S_FRESH', format($q$select public.transition_proposal(%L, 'proposed')$q$, (select id from ids where n = 1))) like 'transition%not allowed%',
  'C45 no backwards transitions');
select pg_temp.check((pg_temp.val_as('authenticated', :'S_FRESH', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 2))) ->> 'ok')::boolean,
  'C46 second approval of the day allowed');
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.transition_proposal(%L, 'commit_failed', null, 'test'))$q$, (select id from ids where n = 2)));
select pg_temp.check(pg_temp.val_as('authenticated', :'S_FRESH', format($q$select public.claim_proposal_for_commit(%L)$q$, (select id from ids where n = 3))) ->> 'reason' = 'daily_cap_reached',
  'C47 third approval of the day blocked (max two)');
select pg_temp.check(pg_temp.try_as('authenticated', :'B', format($q$select public.transition_proposal(%L, 'rejected')$q$, (select id from ids where n = 3))) like 'forbidden%',
  'C48 user cannot transition proposals');
select pg_temp.check(pg_temp.val_as('authenticated', :'B', $q$select to_jsonb(count(*)) from public.agent_proposals$q$) = '0',
  'C49 user cannot read proposals');
select pg_temp.check(pg_temp.try_as('authenticated', :'B',
  $q$insert into public.agent_messages (conversation_id, agent, role, content) values (gen_random_uuid(), 'x', 'user', 'hi')$q$) is not null,
  'C50 user cannot write agent messages');
rollback;

-- Function grants: no SECURITY DEFINER function in public is executable by anon.
do $$
declare bad text;
begin
  select string_agg(p.proname, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute');
  if bad is not null then raise exception 'FAILED: C51 anon can execute security definer functions: %', bad; end if;
  raise notice 'PASS C51 no security definer function is executable by anon';
  select string_agg(p.proname, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""');
  if bad is not null then raise exception 'FAILED: C52 security definer without empty search_path: %', bad; end if;
  raise notice 'PASS C52 every security definer function pins search_path';
  select string_agg(c.relname, ', ') into bad
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
  if bad is not null then raise exception 'FAILED: C53 tables without RLS: %', bad; end if;
  raise notice 'PASS C53 RLS enabled on every public table';
end $$;

begin;
-- The super_admin is also a customer: a $14 pickup order, history, pickup and points (2026-12-14).
select pg_temp.check((pg_temp.val_as('authenticated', :'S_FRESH',
  $q$select public.place_order('[{"id":"margherita","qty":1}]', '30000000-0000-0000-0000-000000000099')$q$) ->> 'total_cents')::int = 1400,
  'C60 super_admin can place a $14 pickup order');
select pg_temp.check(pg_temp.val_as('authenticated', :'S_FRESH',
  $q$select to_jsonb(count(*)) from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000099'$q$) = '1',
  'C61 super_admin sees the order in history');
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.advance_order_status(%L, 'preparing'))$q$,
  (select id from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000099')));
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.advance_order_status(%L, 'ready'))$q$,
  (select id from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000099')));
select pg_temp.val_as('authenticated', :'S_FRESH', format($q$select to_jsonb(public.advance_order_status(%L, 'picked_up'))$q$,
  (select id from public.orders where idempotency_key = '30000000-0000-0000-0000-000000000099')));
select pg_temp.check((pg_temp.val_as('authenticated', :'S_FRESH', $q$select public.my_loyalty()$q$) ->> 'available')::int = 14,
  'C62 super_admin earns 14 points after pickup');
commit;

\echo 'ALL SQL SECURITY CHECKS PASSED'
