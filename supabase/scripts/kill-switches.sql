-- Kill switches and AI budget (DR-27). Run in the Supabase SQL editor; pick ONE block.
-- Paid AI is OFF by default. Turn it on only after you approve the budget in docs/decisions.md.

-- See the current settings:
select * from public.app_settings;

-- Turn customer AI recommendations ON (Claude Haiku; falls back to rules when off):
-- update public.app_settings set ai_enabled = true, updated_at = now();

-- Turn the Agents page chat ON (needs ai_enabled = true too):
-- update public.app_settings set agents_enabled = true, updated_at = now();

-- Allow Approve -> GitHub commit (max 2 per day, enforced in the database):
-- update public.app_settings set approve_enabled = true, updated_at = now();

-- EMERGENCY: everything AI and agent-related OFF at once:
-- update public.app_settings set ai_enabled = false, agents_enabled = false, approve_enabled = false, updated_at = now();

-- Pause ordering (for example, store closed):
-- update public.app_settings set ordering_enabled = false, updated_at = now();

-- Today's AI spend estimate (micro-dollars; 1,000,000 = $1.00):
-- select feature, sum(requests) as requests, sum(cost_micros) as cost_micros
--   from public.usage_counters where day = (now() at time zone 'utc')::date group by feature;
