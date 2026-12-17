-- Lucro por empresa (Diced 100%, Trek 40%, TN 50%).
-- Trek e TN conectam a própria conta Google/AdMob (providers novos) e guardam
-- só o ganho total por dia da conta. A Diced continua no livro-razão (daily_revenue).

alter table public.api_connections
  drop constraint if exists api_connections_provider_check;

alter table public.api_connections
  add constraint api_connections_provider_check
  check (provider in ('google_play', 'admob', 'meta_ads', 'admob_trek', 'admob_tn'));

create table if not exists public.company_daily_revenue (
  user_id text not null,
  company text not null check (company in ('trek', 'tn')),
  date date not null,
  revenue_usd numeric(14, 6) not null default 0,
  synced_at timestamptz not null default now(),
  primary key (user_id, company, date)
);

alter table public.company_daily_revenue enable row level security;
revoke all on public.company_daily_revenue from public, anon, authenticated;
grant select, insert, update on public.company_daily_revenue to service_role;
