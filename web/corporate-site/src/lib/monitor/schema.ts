/**
 * The monitoring database. Every statement can run again safely, and /admin/setup applies it.
 * Nothing about customers, client systems or revenue belongs in this repository: it is public.
 */
export const SCHEMA = `
create table if not exists admins (
  id bigint generated always as identity primary key,
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  admin_id bigint not null references admins(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists sign_in_failures (
  source_hash text not null,
  at timestamptz not null default now()
);
create index if not exists sign_in_failures_at on sign_in_failures (at);
create table if not exists software (
  id bigint generated always as identity primary key,
  name text not null,
  kind text not null check (kind in ('product','client','school','internal')),
  url text,
  vercel_project text unique,
  github_repo text,
  usage_key_hash text unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists checks (
  software_id bigint not null references software(id) on delete cascade,
  at timestamptz not null default now(),
  ok boolean not null,
  status_code int,
  response_ms int,
  problem text,
  primary key (software_id, at)
);
create table if not exists customers (
  id bigint generated always as identity primary key,
  name text not null,
  country text,
  created_at timestamptz not null default now()
);
create table if not exists subscriptions (
  id bigint generated always as identity primary key,
  customer_id bigint not null references customers(id) on delete restrict,
  software_id bigint references software(id) on delete set null,
  plan text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  billing text not null check (billing in ('month','year','once')),
  status text not null check (status in ('trial','active','past_due','cancelled')),
  started_on date not null,
  renews_on date,
  created_at timestamptz not null default now()
);
create table if not exists downloads (
  file text not null,
  version text not null,
  day date not null,
  count int not null default 0,
  primary key (file, version, day)
);
create table if not exists download_settings (
  file text primary key,
  enabled boolean not null,
  changed_at timestamptz not null default now()
);
create table if not exists usage_daily (
  software_id bigint not null references software(id) on delete cascade,
  day date not null,
  active_users int not null check (active_users >= 0),
  sign_ups int not null check (sign_ups >= 0),
  primary key (software_id, day)
);
`;
