-- Unify migration 2 of 3: menu, pickup orders, loyalty, business analytics (DR-17, DR-11 PROPOSED rules).
-- Owners: software-architect (Theo, data model), personalization-analytics-engineer (Remy, loyalty/KPIs),
-- security-engineer (Ingrid, T-H2 RPC rules).
--
-- Every security definer function below:
--  * derives the actor from auth.uid() only (via public.caller_id()), never from an argument;
--  * has set search_path = '' and schema-qualified names;
--  * is revoked from public/anon and granted to authenticated only.

-- Feature flags and kill switches (owner flips them in the SQL editor). One row only.
create table public.app_settings (
  id                         boolean primary key default true check (id),
  ordering_enabled           boolean not null default true,
  ai_enabled                 boolean not null default false,  -- paid AI OFF until the owner approves a budget
  agents_enabled             boolean not null default false,  -- Agents-page chat (paid AI) OFF by default
  approve_enabled            boolean not null default false,  -- Approve -> GitHub commit OFF by default
  approve_daily_cap          integer not null default 2 check (approve_daily_cap between 0 and 2),
  global_daily_ai_micros     integer not null default 600000 check (global_daily_ai_micros between 0 and 5000000),
  user_daily_ai_micros       integer not null default 20000  check (user_daily_ai_micros between 0 and 1000000),
  admin_daily_ai_micros      integer not null default 500000 check (admin_daily_ai_micros between 0 and 5000000),
  updated_at                 timestamptz not null default now()
);
insert into public.app_settings (id) values (true);

alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;
grant select on table public.app_settings to anon, authenticated;
create policy "app_settings: readable by everyone"
  on public.app_settings for select to anon, authenticated using (true);
-- No insert/update/delete grants: only the owner (postgres, SQL editor) changes flags.

-- Append-only audit log (named audit_log; supersedes "audit_events" in docs/08, DR-31).
-- Rows are written only by security definer functions. super_admin can read; nobody can update/delete.
create table public.audit_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  actor   uuid references auth.users (id) on delete set null,
  action  text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target  text check (char_length(target) <= 200),
  detail  jsonb not null default '{}'::jsonb check (pg_column_size(detail) <= 4096)
);
alter table public.audit_log enable row level security;
revoke all on table public.audit_log from anon, authenticated;
grant select on table public.audit_log to authenticated;
create policy "audit_log: super_admin reads"
  on public.audit_log for select to authenticated
  using ((select public.is_super_admin()));

-- Menu: public read. Prices here are the ONLY prices orders are charged at.
create table public.menu_items (
  id           text primary key check (id ~ '^[a-z0-9-]{2,64}$'),
  name         text not null check (char_length(name) <= 80),
  description  text not null default '' check (char_length(description) <= 400),
  category     text not null check (category in ('pizza', 'sides', 'salads', 'desserts', 'drinks')),
  price_cents  integer not null check (price_cents between 1 and 100000),
  tags         text[] not null default '{}',
  allergens    text[] not null default '{}',
  available    boolean not null default true,
  sort         integer not null default 0
);
alter table public.menu_items enable row level security;
revoke all on table public.menu_items from anon, authenticated;
grant select on table public.menu_items to anon, authenticated;
create policy "menu_items: public read"
  on public.menu_items for select to anon, authenticated using (true);

-- Orders (pickup only, no payment: DR-17).
create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  created_at         timestamptz not null default now(),
  status             text not null default 'placed'
                     check (status in ('placed', 'preparing', 'ready', 'picked_up', 'cancelled')),
  subtotal_cents     integer not null check (subtotal_cents >= 0),
  discount_cents     integer not null default 0 check (discount_cents >= 0),
  total_cents        integer not null check (total_cents >= 0),
  pickup_eta         timestamptz not null,
  eta_buffer_min     integer not null default 0 check (eta_buffer_min between 0 and 20),
  weather_condition  text not null default 'unknown'
                     check (weather_condition in ('normal', 'wet', 'severe', 'hazard', 'unknown')),
  notes              text check (char_length(notes) <= 200),
  idempotency_key    uuid not null,
  unique (user_id, idempotency_key)
);
create index orders_user_created on public.orders (user_id, created_at desc);

create table public.order_items (
  order_id          uuid not null references public.orders (id) on delete cascade,
  menu_item_id      text not null references public.menu_items (id),
  name_snapshot     text not null,
  unit_price_cents  integer not null check (unit_price_cents > 0),
  quantity          integer not null check (quantity between 1 and 20),
  primary key (order_id, menu_item_id)
);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
revoke all on table public.orders, public.order_items from anon, authenticated;
grant select on table public.orders, public.order_items to authenticated;

create policy "orders: read own, super_admin reads all"
  on public.orders for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_super_admin()));
create policy "order_items: read via own order"
  on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or (select public.is_super_admin()))
  ));
-- No insert/update/delete grants: orders change only through the RPCs below.

-- Loyalty: append-only ledger. Earn rows count once the order is picked up (PROPOSED rules, DR-11).
create table public.loyalty_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  order_id    uuid references public.orders (id) on delete cascade,
  kind        text not null check (kind in ('earn', 'redeem')),
  points      integer not null check ((kind = 'earn' and points >= 0) or (kind = 'redeem' and points < 0)),
  created_at  timestamptz not null default now()
);
create index loyalty_user on public.loyalty_ledger (user_id);
alter table public.loyalty_ledger enable row level security;
revoke all on table public.loyalty_ledger from anon, authenticated;
grant select on table public.loyalty_ledger to authenticated;
create policy "loyalty: read own"
  on public.loyalty_ledger for select to authenticated
  using ((select auth.uid()) = user_id);

-- Loyalty rules in one place (PROPOSED: 1 point per whole dollar; 50 points = $5 off).
create function public.loyalty_rules()
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('points_per_dollar', 1, 'reward_points', 50, 'reward_cents', 500);
$$;
grant execute on function public.loyalty_rules() to anon, authenticated;

-- Balance for the caller only (security invoker view would expose nothing extra; this is explicit).
create function public.my_loyalty()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := public.caller_id();
  available integer;
  pending integer;
begin
  select coalesce(sum(l.points), 0) into available
    from public.loyalty_ledger l
    left join public.orders o on o.id = l.order_id
   where l.user_id = uid
     and (l.kind = 'redeem' and coalesce(o.status, 'placed') <> 'cancelled'
          or l.kind = 'earn' and o.status = 'picked_up');
  select coalesce(sum(l.points), 0) into pending
    from public.loyalty_ledger l
    join public.orders o on o.id = l.order_id
   where l.user_id = uid and l.kind = 'earn' and o.status in ('placed', 'preparing', 'ready');
  return jsonb_build_object('available', available, 'pending', pending, 'rules', public.loyalty_rules());
end;
$$;
revoke execute on function public.my_loyalty() from public, anon;
grant execute on function public.my_loyalty() to authenticated;

-- place_order: the only way to create an order. Re-prices server-side, ignores client prices.
-- p_lines: [{"id": "margherita", "qty": 2}, ...]
create function public.place_order(
  p_lines            jsonb,
  p_idempotency_key  uuid,
  p_eta_buffer_min   integer default 0,
  p_weather_condition text default 'unknown',
  p_redeem           boolean default false,
  p_notes            text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid          uuid := public.caller_id();
  existing     public.orders;
  line         jsonb;
  item         public.menu_items;
  qty          integer;
  subtotal     integer := 0;
  discount     integer := 0;
  buffer       integer := least(greatest(coalesce(p_eta_buffer_min, 0), 0), 20);
  cond         text := coalesce(p_weather_condition, 'unknown');
  rules        jsonb := public.loyalty_rules();
  available    integer;
  new_order    public.orders;
  earned       integer;
  seen         text[] := '{}';
begin
  if not (select s.ordering_enabled from public.app_settings s where s.id) then
    raise exception 'ordering is paused' using errcode = 'P0001';
  end if;
  if p_idempotency_key is null then
    raise exception 'idempotency key required' using errcode = '22023';
  end if;

  -- Serialize per user: protects loyalty redemption and idempotency against races.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 42));

  select * into existing from public.orders o where o.user_id = uid and o.idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('order_id', existing.id, 'total_cents', existing.total_cents,
      'pickup_eta', existing.pickup_eta, 'reused', true);
  end if;

  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'order must have 1 to 20 lines' using errcode = '22023';
  end if;
  if cond not in ('normal', 'wet', 'severe', 'hazard', 'unknown') then cond := 'unknown'; end if;
  if p_notes is not null and char_length(p_notes) > 200 then
    raise exception 'notes too long' using errcode = '22023';
  end if;

  for line in select * from jsonb_array_elements(p_lines) loop
    if jsonb_typeof(line -> 'id') <> 'string' or jsonb_typeof(line -> 'qty') <> 'number' then
      raise exception 'invalid line' using errcode = '22023';
    end if;
    qty := (line ->> 'qty')::numeric;
    if qty <> (line ->> 'qty')::numeric or qty not between 1 and 20 then
      raise exception 'invalid quantity' using errcode = '22023';
    end if;
    if (line ->> 'id') = any (seen) then
      raise exception 'duplicate line' using errcode = '22023';
    end if;
    seen := seen || (line ->> 'id');
    select * into item from public.menu_items m where m.id = line ->> 'id' and m.available;
    if not found then
      raise exception 'item not available: %', left(line ->> 'id', 64) using errcode = '22023';
    end if;
    subtotal := subtotal + item.price_cents * qty;
  end loop;

  if coalesce(p_redeem, false) then
    select coalesce((public.my_loyalty() ->> 'available')::integer, 0) into available;
    if available < (rules ->> 'reward_points')::integer then
      raise exception 'not enough points for a reward' using errcode = 'P0001';
    end if;
    discount := least((rules ->> 'reward_cents')::integer, subtotal);
  end if;

  insert into public.orders (user_id, subtotal_cents, discount_cents, total_cents, pickup_eta,
                             eta_buffer_min, weather_condition, notes, idempotency_key)
  values (uid, subtotal, discount, subtotal - discount, now() + make_interval(mins => 15 + buffer),
          buffer, cond, nullif(trim(p_notes), ''), p_idempotency_key)
  returning * into new_order;

  insert into public.order_items (order_id, menu_item_id, name_snapshot, unit_price_cents, quantity)
  select new_order.id, m.id, m.name, m.price_cents, (l ->> 'qty')::integer
    from jsonb_array_elements(p_lines) l
    join public.menu_items m on m.id = l ->> 'id';

  earned := floor(new_order.total_cents / 100) * (rules ->> 'points_per_dollar')::integer;
  insert into public.loyalty_ledger (user_id, order_id, kind, points) values (uid, new_order.id, 'earn', earned);
  if discount > 0 then
    insert into public.loyalty_ledger (user_id, order_id, kind, points)
    values (uid, new_order.id, 'redeem', -(rules ->> 'reward_points')::integer);
  end if;

  insert into public.audit_log (actor, action, target, detail)
  values (uid, 'order.placed', new_order.id::text,
          jsonb_build_object('total_cents', new_order.total_cents, 'buffer', buffer));

  return jsonb_build_object('order_id', new_order.id, 'total_cents', new_order.total_cents,
    'subtotal_cents', subtotal, 'discount_cents', discount, 'pickup_eta', new_order.pickup_eta,
    'eta_buffer_min', buffer, 'points_pending', earned, 'reused', false);
end;
$$;

-- advance_order_status: super_admin only, forward-only transitions (owner runs the counter).
create function public.advance_order_status(p_order_id uuid, p_status text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := public.caller_id();
  current_status text;
begin
  if not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select o.status into current_status from public.orders o where o.id = p_order_id for update;
  if not found then raise exception 'order not found' using errcode = 'P0002'; end if;
  if not (
       (current_status = 'placed'    and p_status in ('preparing', 'cancelled'))
    or (current_status = 'preparing' and p_status in ('ready', 'cancelled'))
    or (current_status = 'ready'     and p_status in ('picked_up', 'cancelled'))
  ) then
    raise exception 'transition % -> % not allowed', current_status, left(p_status, 20) using errcode = '22023';
  end if;
  update public.orders set status = p_status where id = p_order_id;
  insert into public.audit_log (actor, action, target, detail)
  values (uid, 'order.status', p_order_id::text, jsonb_build_object('from', current_status, 'to', p_status));
  return p_status;
end;
$$;

-- business_kpis: aggregates for the owner dashboard (retention-analytics formulas). super_admin only.
create function public.business_kpis(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  since timestamptz := now() - make_interval(days => days);
  result jsonb;
begin
  perform public.caller_id();
  if not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with o as (
    select * from public.orders where created_at >= since and status <> 'cancelled'
  ), per_customer as (
    select user_id, count(*) as n from o group by user_id
  )
  select jsonb_build_object(
    'days', days,
    'orders', (select count(*) from o),
    'revenue_cents', (select coalesce(sum(total_cents), 0) from o),
    'aov_cents', (select coalesce(round(avg(total_cents)), 0) from o),
    'customers', (select count(*) from per_customer),
    'repeat_customers', (select count(*) from per_customer where n >= 2),
    'repeat_purchase_rate', (select case when count(*) = 0 then 0
                               else round(count(*) filter (where n >= 2)::numeric / count(*), 4) end
                             from per_customer),
    'rewards_redeemed', (select count(*) from public.loyalty_ledger l
                          where l.kind = 'redeem' and l.created_at >= since),
    'weather_delayed_orders', (select count(*) from o where eta_buffer_min > 0),
    'top_items', (select coalesce(jsonb_agg(t order by t.qty desc), '[]'::jsonb) from (
                    select oi.menu_item_id as id, oi.name_snapshot as name, sum(oi.quantity) as qty
                      from public.order_items oi join o on o.id = oi.order_id
                     group by oi.menu_item_id, oi.name_snapshot
                     order by sum(oi.quantity) desc limit 5) t),
    'by_day', (select coalesce(jsonb_agg(d order by d.day), '[]'::jsonb) from (
                 select (created_at at time zone 'America/New_York')::date as day,
                        count(*) as orders, sum(total_cents) as revenue_cents
                   from o group by 1) d)
  ) into result;
  return result;
end;
$$;

-- Popular items (non-personal, for recommendation fallback). Safe aggregate, any signed-in user.
create function public.popular_items(p_limit integer default 5)
returns table (id text, qty bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select oi.menu_item_id, sum(oi.quantity)
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
   where o.created_at >= now() - interval '30 days' and o.status <> 'cancelled'
   group by oi.menu_item_id
   order by 2 desc
   limit least(greatest(coalesce(p_limit, 5), 1), 10);
$$;

-- Grants (T-H2): nothing callable by anon; only authenticated users.
revoke execute on function public.place_order(jsonb, uuid, integer, text, boolean, text) from public, anon;
revoke execute on function public.advance_order_status(uuid, text) from public, anon;
revoke execute on function public.business_kpis(integer) from public, anon;
revoke execute on function public.popular_items(integer) from public, anon;
grant execute on function public.place_order(jsonb, uuid, integer, text, boolean, text) to authenticated;
grant execute on function public.advance_order_status(uuid, text) to authenticated;
grant execute on function public.business_kpis(integer) to authenticated;
grant execute on function public.popular_items(integer) to authenticated;
