-- Downshift storage schema (Supabase / any Postgres).
-- Reports and leads live in SEPARATE tables: the public report page can only
-- ever read `reports`, which contains no email, company, role or spend band.

create table if not exists public.reports (
  id text primary key,
  created_at timestamptz not null default now(),
  lines jsonb not null,
  source text not null default 'manual' check (source in ('manual', 'ai'))
);

create table if not exists public.leads (
  id bigint generated always as identity primary key,
  report_id text references public.reports (id) on delete set null,
  email text not null,
  company text,
  role text,
  spend_band text,
  created_at timestamptz not null default now()
);

create index if not exists leads_report_id_idx on public.leads (report_id);
create index if not exists leads_email_idx on public.leads (email);

-- Lock both tables down: only the service-role key (server-side) may read/write.
alter table public.reports enable row level security;
alter table public.leads enable row level security;
-- No policies are created on purpose: anon/public keys get nothing.

-- One global daily reservation limits total spend and therefore every visitor's
-- spend. Atomic UPSERT serializes concurrent requests across all instances.
-- Reserved amounts are intentionally never refunded, even after a timeout.
create table if not exists public.llm_daily_budget (
  budget_day date primary key,
  reserved_usd numeric(20, 10) not null check (reserved_usd >= 0)
);
alter table public.llm_daily_budget enable row level security;

create or replace function public.reserve_llm_budget(p_amount numeric, p_cap numeric)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare reserved numeric;
begin
  if p_amount is null or p_cap is null or p_amount <= 0 or p_cap <= 0 or p_cap > 5 or p_amount > p_cap then
    return false;
  end if;
  insert into public.llm_daily_budget as budget (budget_day, reserved_usd)
  values ((now() at time zone 'UTC')::date, p_amount)
  on conflict (budget_day) do update
    set reserved_usd = budget.reserved_usd + excluded.reserved_usd
    where budget.reserved_usd + excluded.reserved_usd <= p_cap
  returning reserved_usd into reserved;
  return reserved is not null;
end;
$$;
revoke all on function public.reserve_llm_budget(numeric, numeric) from public, anon, authenticated;
grant execute on function public.reserve_llm_budget(numeric, numeric) to service_role;

-- Shared fixed-hour rate limiting. A trusted edge must strip spoofed IP headers.
create table if not exists public.api_rate_limits (
  subject text not null,
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (subject, window_start)
);
alter table public.api_rate_limits enable row level security;
create or replace function public.consume_rate_limit(p_subject text, p_limit integer)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare consumed integer;
begin
  if p_subject !~ '^[0-9a-f]{64}$' or p_limit < 1 or p_limit > 100 then return false; end if;
  insert into public.api_rate_limits as limits (subject, window_start, hits)
  values (p_subject, date_trunc('hour', now()), 1)
  on conflict (subject, window_start) do update set hits = limits.hits + 1
    where limits.hits < p_limit
  returning hits into consumed;
  return consumed is not null;
end;
$$;
revoke all on function public.consume_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer) to service_role;
