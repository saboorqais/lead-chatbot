create extension if not exists vector;

create table if not exists sales_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text,
  email text,
  company text,
  business_type text,
  score integer not null check (score >= 0 and score <= 100),
  status text not null,
  summary text not null,
  transcript jsonb not null,
  embedding vector(1536)
);

create index if not exists sales_leads_created_at_idx on sales_leads (created_at desc);
create index if not exists sales_leads_score_idx on sales_leads (score desc);

alter table sales_leads add column if not exists business_type text;

alter table sales_leads enable row level security;

drop policy if exists "Allow anonymous lead inserts" on sales_leads;

create policy "Allow anonymous lead inserts"
on sales_leads
for insert
to anon
with check (true);
