-- Unify migration 3 of 3: AI budgets, recent-auth check, Agents page proposals (DR-23..DR-27).
-- Owners: security-engineer (Ingrid: T-H1, T-H2, T-M1), agent-console-engineer (Atlas: proposal lifecycle),
-- supabase-auth-engineer (Dax: auth.sessions check).

-- ---------------------------------------------------------------------------
-- 1. Per-user daily AI usage (requests + estimated cost in micro-dollars).
-- ---------------------------------------------------------------------------
create table public.usage_counters (
  user_id        uuid not null references auth.users (id) on delete cascade,
  day            date not null default (now() at time zone 'utc')::date,
  feature        text not null check (feature in ('recommend', 'agent_chat')),
  requests       integer not null default 0 check (requests >= 0),
  costs_recorded integer not null default 0 check (costs_recorded >= 0),
  cost_micros    bigint not null default 0 check (cost_micros >= 0),
  primary key (user_id, day, feature)
);
alter table public.usage_counters enable row level security;
revoke all on table public.usage_counters from anon, authenticated;
grant select on table public.usage_counters to authenticated;
create policy "usage: read own"
  on public.usage_counters for select to authenticated
  using ((select auth.uid()) = user_id);

-- Request caps and the most one call may cost, per feature (PROPOSED, DR-27).
create function public.ai_feature_limits(p_feature text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case p_feature
    when 'recommend'  then jsonb_build_object('max_requests', 20, 'max_call_micros', 5000)
    when 'agent_chat' then jsonb_build_object('max_requests', 40, 'max_call_micros', 100000)
  end;
$$;

-- ai_reserve: call BEFORE every Claude request. Checks kill switches, role, request cap,
-- per-user and GLOBAL daily budgets, then counts the request. Fails closed.
create function public.ai_reserve(p_feature text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid       uuid := public.caller_id();
  s         public.app_settings;
  limits    jsonb := public.ai_feature_limits(p_feature);
  today     date := (now() at time zone 'utc')::date;
  row_      public.usage_counters;
  user_cap  integer;
  global_used bigint;
begin
  if limits is null then
    return jsonb_build_object('allowed', false, 'reason', 'unknown_feature');
  end if;
  select * into s from public.app_settings where id;
  if not s.ai_enabled then
    return jsonb_build_object('allowed', false, 'reason', 'ai_disabled');
  end if;
  if p_feature = 'agent_chat' then
    if not s.agents_enabled then
      return jsonb_build_object('allowed', false, 'reason', 'agents_disabled');
    end if;
    if not public.is_super_admin() then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    user_cap := s.admin_daily_ai_micros;
  else
    user_cap := s.user_daily_ai_micros;
  end if;

  -- Serialize budget checks so parallel requests cannot overshoot the global cap.
  perform pg_advisory_xact_lock(hashtextextended('ai_budget', 7));

  insert into public.usage_counters (user_id, day, feature) values (uid, today, p_feature)
  on conflict (user_id, day, feature) do nothing;
  select * into row_ from public.usage_counters
   where user_id = uid and day = today and feature = p_feature for update;

  if row_.requests >= (limits ->> 'max_requests')::integer then
    return jsonb_build_object('allowed', false, 'reason', 'request_cap');
  end if;
  if row_.cost_micros + (limits ->> 'max_call_micros')::integer > user_cap then
    return jsonb_build_object('allowed', false, 'reason', 'user_budget');
  end if;
  select coalesce(sum(cost_micros), 0) into global_used from public.usage_counters where day = today;
  if global_used + (limits ->> 'max_call_micros')::integer > s.global_daily_ai_micros then
    return jsonb_build_object('allowed', false, 'reason', 'global_budget');
  end if;

  update public.usage_counters set requests = requests + 1
   where user_id = uid and day = today and feature = p_feature;
  return jsonb_build_object('allowed', true, 'max_call_micros', (limits ->> 'max_call_micros')::integer);
end;
$$;

-- ai_record_cost: call AFTER the Claude response with its estimated cost.
-- Positive only, never resets, capped per call, and only for a request that was reserved (T-H2).
create function public.ai_record_cost(p_feature text, p_cost_micros integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid    uuid := public.caller_id();
  limits jsonb := public.ai_feature_limits(p_feature);
  today  date := (now() at time zone 'utc')::date;
  cost   integer;
begin
  if limits is null then raise exception 'unknown feature' using errcode = '22023'; end if;
  if p_cost_micros is null or p_cost_micros < 0 then
    raise exception 'cost must be positive' using errcode = '22023';
  end if;
  -- Under-reporting is impossible to exploit: reserve already charged the cap headroom check;
  -- over-reporting is capped so one user cannot exhaust the global budget in one call.
  cost := greatest(least(p_cost_micros, (limits ->> 'max_call_micros')::integer), 1);
  update public.usage_counters
     set cost_micros = cost_micros + cost, costs_recorded = costs_recorded + 1
   where user_id = uid and day = today and feature = p_feature and costs_recorded < requests;
  if not found then
    raise exception 'no reserved request to record' using errcode = 'P0001';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Recent verified authentication (T-H1). Never uses JWT iat (a silent refresh resets it).
--    The session's created_at in auth.sessions is the sign-in time and does not change on refresh.
-- ---------------------------------------------------------------------------
create function public.session_age_seconds()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := public.caller_id();
  sid uuid;
  created timestamptz;
begin
  begin
    sid := (auth.jwt() ->> 'session_id')::uuid;
  exception when others then
    return null;
  end;
  if sid is null then return null; end if;
  select s.created_at into created from auth.sessions s where s.id = sid and s.user_id = uid;
  if not found then return null; end if;   -- signed out / revoked session
  return extract(epoch from (now() - created))::integer;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Agents page: conversation messages and change proposals.
-- ---------------------------------------------------------------------------
create table public.agent_messages (
  id               bigint generated always as identity primary key,
  conversation_id  uuid not null,
  agent            text not null check (agent ~ '^[a-z0-9-]{1,64}$'),
  role             text not null check (role in ('user', 'assistant')),
  content          text not null check (char_length(content) <= 20000),
  created_by       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at       timestamptz not null default now()
);
create index agent_messages_conv on public.agent_messages (conversation_id, id);
alter table public.agent_messages enable row level security;
revoke all on table public.agent_messages from anon, authenticated;
grant select, insert on table public.agent_messages to authenticated;
create policy "agent_messages: super_admin reads own"
  on public.agent_messages for select to authenticated
  using ((select public.is_super_admin()) and created_by = (select auth.uid()));
create policy "agent_messages: super_admin writes own"
  on public.agent_messages for insert to authenticated
  with check ((select public.is_super_admin()) and created_by = (select auth.uid()));

create table public.agent_proposals (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  created_by       uuid not null references auth.users (id) on delete cascade,
  conversation_id  uuid,
  agent            text not null check (agent ~ '^[a-z0-9-]{1,64}$'),
  title            text not null check (char_length(title) between 1 and 120),
  rationale        text not null default '' check (char_length(rationale) <= 4000),
  -- [{path, operation: create|update|delete, old_content, new_content}]
  changes          jsonb not null check (jsonb_typeof(changes) = 'array'
                                         and jsonb_array_length(changes) between 1 and 10
                                         and pg_column_size(changes) <= 1200000),
  flags            jsonb not null default '[]'::jsonb,
  base_sha         text not null check (base_sha ~ '^[0-9a-f]{40}$'),
  status           text not null default 'proposed' check (status in (
                     'proposed', 'committing', 'committed', 'deployed',
                     'rejected', 'commit_failed', 'deploy_failed', 'superseded')),
  claimed_at       timestamptz,
  commit_sha       text check (commit_sha ~ '^[0-9a-f]{40}$'),
  committed_at     timestamptz,
  deployed_at      timestamptz,
  error            text check (char_length(error) <= 500),
  -- committed and later states must carry the commit SHA (T-H2)
  check (status not in ('committed', 'deployed', 'deploy_failed') or commit_sha is not null)
);
create index agent_proposals_status on public.agent_proposals (status, created_at desc);
alter table public.agent_proposals enable row level security;
revoke all on table public.agent_proposals from anon, authenticated;
grant select on table public.agent_proposals to authenticated;
create policy "agent_proposals: super_admin reads"
  on public.agent_proposals for select to authenticated
  using ((select public.is_super_admin()));
-- Writes only through the functions below.

-- Defence in depth: the SQL layer also refuses anything outside presentation content (DR-26).
-- The Netlify Function runs the full path policy (netlify/lib/pathPolicy.ts) before this.
create function public.proposal_path_ok(p_path text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_path ~ '^src/content/[a-z0-9][a-z0-9_-]*(/[a-z0-9][a-z0-9_-]*)*\.(md|json)$'
     and char_length(p_path) <= 200
     and p_path !~ '\.\.';
$$;

create function public.create_proposal(
  p_agent text, p_title text, p_rationale text, p_changes jsonb,
  p_base_sha text, p_flags jsonb default '[]'::jsonb, p_conversation_id uuid default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := public.caller_id();
  c jsonb;
  new_id uuid;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not (select s.agents_enabled from public.app_settings s where s.id) then
    raise exception 'agents are disabled' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) not between 1 and 10 then
    raise exception 'a proposal has 1 to 10 changes' using errcode = '22023';
  end if;
  for c in select * from jsonb_array_elements(p_changes) loop
    if not public.proposal_path_ok(c ->> 'path') then
      raise exception 'path not allowed: %', left(c ->> 'path', 200) using errcode = '42501';
    end if;
    if coalesce(c ->> 'operation', '') not in ('create', 'update', 'delete') then
      raise exception 'bad operation' using errcode = '22023';
    end if;
    if octet_length(coalesce(c ->> 'new_content', '')) > 204800 then
      raise exception 'file too large' using errcode = '22023';
    end if;
  end loop;
  insert into public.agent_proposals (created_by, conversation_id, agent, title, rationale, changes, flags, base_sha)
  values (uid, p_conversation_id, p_agent, left(p_title, 120), left(coalesce(p_rationale, ''), 4000),
          p_changes, coalesce(p_flags, '[]'::jsonb), p_base_sha)
  returning id into new_id;
  insert into public.audit_log (actor, action, target, detail)
  values (uid, 'agent.proposed', new_id::text,
          jsonb_build_object('agent', p_agent, 'files', jsonb_array_length(p_changes), 'base_sha', p_base_sha));
  return new_id;
end;
$$;

-- Stuck-row recovery (T-M1): a claim older than 10 minutes without a result becomes commit_failed.
create function public.recover_stuck_proposals()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare n integer;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.agent_proposals
     set status = 'commit_failed', error = 'claim expired without a result; check GitHub before retrying'
   where status = 'committing' and claimed_at < now() - interval '10 minutes';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- claim_proposal_for_commit: the Approve gate. Short transaction, no lock held across GitHub calls (T-M1).
-- Checks: super_admin, approve kill switch, recent sign-in (<= p_max_age_seconds, max 900),
-- daily cap (<= 2, owner decision), proposal still 'proposed', only one claim in flight.
create function public.claim_proposal_for_commit(p_id uuid, p_max_age_seconds integer default 600)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := public.caller_id();
  s public.app_settings;
  age integer;
  claims_today integer;
  p public.agent_proposals;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.app_settings where id;
  if not s.approve_enabled then
    return jsonb_build_object('ok', false, 'reason', 'approve_disabled');
  end if;
  age := public.session_age_seconds();
  if age is null or age > least(greatest(coalesce(p_max_age_seconds, 600), 60), 900) then
    return jsonb_build_object('ok', false, 'reason', 'reauth_required');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('agent_approve', 11));
  if exists (select 1 from public.agent_proposals where status = 'committing') then
    return jsonb_build_object('ok', false, 'reason', 'another_commit_in_progress');
  end if;
  select count(*) into claims_today from public.agent_proposals
   where claimed_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  if claims_today >= s.approve_daily_cap then
    return jsonb_build_object('ok', false, 'reason', 'daily_cap_reached');
  end if;

  update public.agent_proposals set status = 'committing', claimed_at = now()
   where id = p_id and status = 'proposed'
  returning * into p;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_claimable');
  end if;
  insert into public.audit_log (actor, action, target, detail)
  values (uid, 'agent.approved', p_id::text, jsonb_build_object('base_sha', p.base_sha, 'session_age_s', age));
  return jsonb_build_object('ok', true, 'proposal', to_jsonb(p));
end;
$$;

-- transition_proposal: every other state change, with an allow-list of transitions (T-H2).
create function public.transition_proposal(
  p_id uuid, p_to text, p_commit_sha text default null, p_error text default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := public.caller_id();
  cur text;
begin
  if not public.is_super_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select status into cur from public.agent_proposals where id = p_id for update;
  if not found then raise exception 'proposal not found' using errcode = 'P0002'; end if;
  if not (
       (cur = 'proposed'   and p_to in ('rejected', 'superseded'))
    or (cur = 'committing' and p_to in ('committed', 'commit_failed'))
    or (cur = 'committed'  and p_to in ('deployed', 'deploy_failed'))
    or (cur = 'deploy_failed' and p_to = 'deployed')
  ) then
    raise exception 'transition % -> % not allowed', cur, left(p_to, 20) using errcode = '22023';
  end if;
  if p_to = 'committed' and (p_commit_sha is null or p_commit_sha !~ '^[0-9a-f]{40}$') then
    raise exception 'committed requires a commit SHA' using errcode = '22023';
  end if;
  update public.agent_proposals
     set status = p_to,
         commit_sha = case when p_to = 'committed' then p_commit_sha else commit_sha end,
         committed_at = case when p_to = 'committed' then now() else committed_at end,
         deployed_at = case when p_to = 'deployed' then now() else deployed_at end,
         error = case when p_error is not null then left(p_error, 500) else error end
   where id = p_id;
  insert into public.audit_log (actor, action, target, detail)
  values (uid, 'agent.' || p_to, p_id::text,
          jsonb_build_object('from', cur, 'commit_sha', p_commit_sha, 'error', left(p_error, 200)));
  return p_to;
end;
$$;

-- append_audit: only fixed, user-level actions; actor is always the caller (T-H2).
create function public.append_audit(p_action text, p_target text default null, p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare uid uuid := public.caller_id();
begin
  if p_action not in ('auth.sign_in', 'auth.sign_out', 'agent.chat_turn', 'agent.blocked') then
    raise exception 'action not allowed' using errcode = '42501';
  end if;
  if p_action like 'agent.%' and not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.audit_log (actor, action, target, detail)
  values (uid, p_action, left(p_target, 200), coalesce(p_detail, '{}'::jsonb));
end;
$$;

-- Grants (T-H2): revoke from public/anon, grant only to authenticated.
revoke execute on function public.ai_feature_limits(text) from public, anon;
revoke execute on function public.ai_reserve(text) from public, anon;
revoke execute on function public.ai_record_cost(text, integer) from public, anon;
revoke execute on function public.session_age_seconds() from public, anon;
revoke execute on function public.proposal_path_ok(text) from public, anon;
revoke execute on function public.create_proposal(text, text, text, jsonb, text, jsonb, uuid) from public, anon;
revoke execute on function public.recover_stuck_proposals() from public, anon;
revoke execute on function public.claim_proposal_for_commit(uuid, integer) from public, anon;
revoke execute on function public.transition_proposal(uuid, text, text, text) from public, anon;
revoke execute on function public.append_audit(text, text, jsonb) from public, anon;

grant execute on function public.ai_feature_limits(text) to authenticated;
grant execute on function public.ai_reserve(text) to authenticated;
grant execute on function public.ai_record_cost(text, integer) to authenticated;
grant execute on function public.session_age_seconds() to authenticated;
grant execute on function public.proposal_path_ok(text) to authenticated;
grant execute on function public.create_proposal(text, text, text, jsonb, text, jsonb, uuid) to authenticated;
grant execute on function public.recover_stuck_proposals() to authenticated;
grant execute on function public.claim_proposal_for_commit(uuid, integer) to authenticated;
grant execute on function public.transition_proposal(uuid, text, text, text) to authenticated;
grant execute on function public.append_audit(text, text, jsonb) to authenticated;
