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
