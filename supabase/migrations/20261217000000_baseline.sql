-- Schema completo do appDiced (baseline de 16/12/2026).
-- O banco original (DicedDb, uasxfcrkvhswkrlrbynq) ficou sem login; o schema foi
-- reconstruído a partir do OpenAPI do PostgREST dele + dos índices únicos que o
-- código usa em onConflict, e aplicado no projeto srkkfuhkavketkrmadda.
-- Migrations anteriores (apps/web/migration*.sql e supabase/migrations/2026*) são
-- histórico: num banco novo, rode só esta (e as posteriores).
-- Fora de propósito: pipeline_apps, pipeline_insights, campaign_history e
-- record_campaign_observation (features removidas, nenhum código lê).

begin;

create table public.apps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  package_name text not null,
  icon text not null default '',
  status text not null default 'draft',
  rating numeric not null default 0,
  downloads bigint not null default 0,
  -- legados: o código não lê nem escreve (receita vem do livro-razão)
  revenue numeric not null default 0,
  impressions bigint not null default 0,
  ecpm numeric not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  user_id text
);
create unique index idx_apps_package_name_user_id on public.apps (package_name, user_id);
create index idx_apps_user_id on public.apps (user_id);

create table public.api_connections (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('google_play', 'admob', 'meta_ads', 'admob_trek', 'admob_tn')),
  status text not null default 'disconnected',
  access_token text,
  refresh_token text,
  token_expiry timestamptz,
  last_sync timestamptz,
  error_message text,
  config jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  user_id text,
  constraint api_connections_provider_user_id_key unique (provider, user_id)
);
create index idx_api_connections_user_id on public.api_connections (user_id);

create table public.sync_log (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  status text not null,
  message text,
  started_at timestamptz default now(),
  ended_at timestamptz,
  user_id text
);
create index idx_sync_log_user_id on public.sync_log (user_id);

-- Livro-razão: uma linha por app por dia, só upsert
create table public.daily_revenue (
  id uuid primary key default gen_random_uuid(),
  app_id uuid references public.apps (id) on delete cascade,
  date date not null,
  revenue numeric not null default 0,
  impressions bigint not null default 0
);
create unique index idx_daily_revenue_app_date on public.daily_revenue (app_id, date);

create table public.country_revenue (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  country_code text not null,
  revenue numeric default 0,
  impressions integer default 0,
  period_start date not null,
  period_end date not null,
  created_at timestamptz default now()
);
create unique index idx_country_revenue_unique on public.country_revenue (user_id, country_code, period_start, period_end);

create table public.ad_unit_revenue (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  ad_unit_id text not null,
  ad_unit_name text not null default '',
  revenue numeric default 0,
  impressions integer default 0,
  period_start date not null,
  period_end date not null,
  created_at timestamptz default now()
);
create unique index idx_ad_unit_revenue_unique on public.ad_unit_revenue (user_id, ad_unit_id, period_start, period_end);

create table public.monthly_earnings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  month date not null,
  gross numeric not null default 0,
  status text not null default 'open',
  paid_at date,
  paid_amount numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, month)
);
create index idx_monthly_earnings_user on public.monthly_earnings (user_id, month desc);

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  amount numeric not null,
  date date not null,
  note text,
  created_at timestamptz default now(),
  month date
);
create index idx_withdrawals_user_id on public.withdrawals (user_id);

create table public.revenue_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  date text not null,
  hour integer not null,
  revenue numeric not null default 0,
  captured_at timestamptz default now()
);
create unique index idx_revenue_snapshots_unique on public.revenue_snapshots (user_id, date, hour);

create table public.notifications_sent (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  kind text not null,
  key text not null,
  sent_at timestamptz default now(),
  unique (user_id, kind, key)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz default now(),
  unique (user_id, endpoint)
);
create index idx_push_subscriptions_user_id on public.push_subscriptions (user_id);

create table public.bank_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  occurred_on date not null,
  description text not null check (char_length(description) between 1 and 200),
  category text not null check (category in ('software', 'services', 'taxes', 'other')),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('BRL', 'USD')),
  voided_at timestamptz,
  created_at timestamptz not null default now()
);
create index bank_expenses_owner_month_idx on public.bank_expenses (user_id, occurred_on desc);

create table public.bank_month_rates (
  user_id text not null,
  month date not null check (extract(day from month) = 1),
  usd_brl numeric(12,6) not null check (usd_brl > 0 and usd_brl < 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);

-- Trek / TN: ganho total por dia da conta AdMob de cada empresa
create table public.company_daily_revenue (
  user_id text not null,
  company text not null check (company in ('trek', 'tn')),
  date date not null,
  revenue_usd numeric(14,6) not null default 0,
  synced_at timestamptz not null default now(),
  primary key (user_id, company, date)
);

-- Campanhas Meta (removidas em 30/11/2026): só leitura do gasto histórico pelo Banco
create table public.marketing_integrations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  app_id uuid not null references public.apps (id) on delete cascade,
  meta_ad_account_id text not null,
  meta_ad_account_name text not null default '',
  meta_campaign_id text not null,
  meta_campaign_name text not null default '',
  ga4_property_id text not null,
  ga4_stream_id text not null,
  utm_source text not null default 'meta',
  utm_medium text not null default 'paid_social',
  utm_campaign text not null,
  currency text not null default 'BRL',
  active boolean not null default true,
  last_sync timestamptz,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.marketing_daily_metrics (
  id uuid primary key default gen_random_uuid(),
  integration_id uuid not null references public.marketing_integrations (id) on delete cascade,
  user_id text not null,
  app_id uuid not null references public.apps (id) on delete cascade,
  date date not null,
  currency text not null,
  spend numeric not null default 0,
  attributed_ad_revenue numeric not null default 0,
  attributed_purchase_revenue numeric not null default 0,
  attributed_total_revenue numeric not null default 0,
  meta_impressions bigint not null default 0,
  meta_reach bigint not null default 0,
  meta_clicks bigint not null default 0,
  meta_installs bigint not null default 0,
  ga4_installs bigint not null default 0,
  publisher_ad_impressions bigint not null default 0,
  synced_at timestamptz not null default now(),
  facebook_referral_ad_revenue numeric not null default 0,
  facebook_referral_purchase_revenue numeric not null default 0,
  facebook_referral_total_revenue numeric not null default 0,
  facebook_referral_installs bigint not null default 0,
  facebook_referral_ad_impressions bigint not null default 0,
  ga4_thresholded boolean not null default false,
  unique (integration_id, date)
);
create index marketing_daily_metrics_user_date_idx on public.marketing_daily_metrics (user_id, date);

create function public.country_revenue_totals(
  p_user_id text,
  p_from date default null,
  p_to date default null
)
returns table(country_code text, revenue numeric, impressions bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    cr.country_code::text,
    sum(cr.revenue)::numeric as revenue,
    sum(cr.impressions)::bigint as impressions
  from public.country_revenue as cr
  where cr.user_id = p_user_id
    and (p_from is null or cr.period_start::date >= p_from)
    and (p_to is null or cr.period_start::date <= p_to)
  group by cr.country_code
  order by 2 desc
$$;

-- Acesso: Clerk autentica; o Supabase só é usado no backend com a service_role.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

revoke all privileges on all tables in schema public from public, anon, authenticated;
revoke all privileges on all sequences in schema public from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke all privileges on function public.country_revenue_totals(text, date, date) from public, anon, authenticated;
grant execute on function public.country_revenue_totals(text, date, date) to service_role;

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public grant usage, select on sequences to service_role;
alter default privileges for role postgres in schema public grant execute on functions to service_role;

commit;
