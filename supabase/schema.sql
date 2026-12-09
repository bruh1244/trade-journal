-- Flow trading journal schema. Every row belongs to one user and is protected by row level security.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  broker text,
  platform text,               -- MT5, cTrader, NinjaTrader, ...
  kind text not null default 'live',  -- live | prop | demo
  currency text not null default 'SGD',
  rate_to_base numeric not null default 1, -- multiply account P&L by this to get SGD
  starting_balance numeric not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.setups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  description text,
  rules text[] not null default '{}',
  color text not null default '#7c5cff',
  created_at timestamptz not null default now()
);

create table public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  setup_id uuid references public.setups(id) on delete set null,
  symbol text not null,
  asset_class text not null default 'forex', -- forex | futures | index | commodity | crypto | stock
  side text not null check (side in ('long','short')),
  open_time timestamptz not null,
  close_time timestamptz,
  entry_price numeric,
  exit_price numeric,
  size numeric,               -- lots or contracts
  stop_loss numeric,
  take_profit numeric,
  gross_pnl numeric not null default 0,
  commission numeric not null default 0,
  swap numeric not null default 0,
  net_pnl numeric generated always as (gross_pnl - commission + swap) stored,
  risk_amount numeric,        -- money at risk; used for R-multiple
  pips numeric,
  session text,               -- Asia | London | New York | Overlap
  timeframe text,
  rating smallint check (rating between 0 and 5),
  emotions_before text[] not null default '{}',
  emotions_after text[] not null default '{}',
  mistakes text[] not null default '{}',
  tags text[] not null default '{}',
  rules_followed text[] not null default '{}',
  notes text,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);
create index trades_user_open_idx on public.trades (user_id, open_time desc);
create index trades_account_idx on public.trades (account_id);
create index trades_setup_idx on public.trades (setup_id);

create table public.trade_screenshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trade_id uuid not null references public.trades(id) on delete cascade,
  path text not null,
  caption text,
  created_at timestamptz not null default now()
);
create index trade_screenshots_trade_idx on public.trade_screenshots (trade_id);

create table public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  mood smallint check (mood between 1 and 5),
  plan text,
  review text,
  lessons text,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create index accounts_user_idx on public.accounts (user_id);
create index setups_user_idx on public.setups (user_id);
create index trade_screenshots_user_idx on public.trade_screenshots (user_id);

do $$
declare t text;
begin
  foreach t in array array['accounts','setups','trades','trade_screenshots','daily_journals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Private bucket for screenshots. Files live under <user_id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('screenshots', 'screenshots', false, 10485760, array['image/png','image/jpeg','image/webp','image/gif']);

create policy "own screenshots read" on storage.objects for select to authenticated
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own screenshots insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own screenshots delete" on storage.objects for delete to authenticated
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- New Supabase projects do not expose tables to the API automatically.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.accounts, public.setups, public.trades, public.trade_screenshots, public.daily_journals to authenticated;
revoke all on public.accounts, public.setups, public.trades, public.trade_screenshots, public.daily_journals from anon;

-- v2: screenshot slots (HTF / MTF / LTF / result) and a richer playbook
alter table public.trade_screenshots
  add column kind text not null default 'other' check (kind in ('htf','mtf','ltf','result','other')),
  add column timeframe text;
alter table public.setups
  add column category text,
  add column timeframes text[] not null default '{}',
  add column sessions text[] not null default '{}',
  add column pairs text[] not null default '{}',
  add column entry_rules text[] not null default '{}',
  add column exit_rules text[] not null default '{}',
  add column risk_rules text[] not null default '{}',
  add column image_path text;
update public.setups set entry_rules = rules where cardinality(rules) > 0 and cardinality(entry_rules) = 0;

-- v3: fixed timeframe screenshot boxes (4H, 1H, 15m, 5m); htf/mtf/ltf kept for older screenshots
alter table public.trade_screenshots drop constraint if exists trade_screenshots_kind_check;
alter table public.trade_screenshots add constraint trade_screenshots_kind_check
  check (kind in ('h4','h1','m15','m5','htf','mtf','ltf','result','other'));
