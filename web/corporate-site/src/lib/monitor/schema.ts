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
alter table customers add column if not exists address text;
alter table customers add column if not exists city text;
alter table customers add column if not exists contact text;
alter table customers add column if not exists tin text;
create table if not exists invoice_settings (
  id int primary key default 1 check (id = 1),
  issuer jsonb not null,
  vat_basis_points int not null default 750 check (vat_basis_points between 0 and 10000),
  due_days int not null default 10 check (due_days between 0 and 365),
  prefix text not null default 'INV-',
  next_number int not null default 1 check (next_number > 0)
);
create table if not exists invoices (
  id bigint generated always as identity primary key,
  number text unique,
  customer_id bigint not null references customers(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft','issued','paid','void')),
  issued_on date not null,
  due_on date not null check (due_on >= issued_on),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  vat_basis_points int not null check (vat_basis_points between 0 and 10000),
  discount_minor bigint not null default 0 check (discount_minor >= 0),
  notes text not null default '',
  bill_to jsonb not null,
  issuer jsonb,
  paid_on date,
  created_at timestamptz not null default now(),
  check (status = 'draft' or (number is not null and issuer is not null)),
  check ((status = 'paid') = (paid_on is not null))
);
create table if not exists invoice_lines (
  invoice_id bigint not null references invoices(id) on delete cascade,
  position int not null,
  name text not null,
  detail text not null default '',
  quantity int not null check (quantity > 0),
  unit_minor bigint not null check (unit_minor >= 0),
  primary key (invoice_id, position)
);
create table if not exists scan_targets (
  software_id bigint not null references software(id) on delete cascade,
  check_name text not null check (check_name in ('packages','secrets','code','site','database')),
  attempted_at timestamptz not null default now(),
  succeeded_at timestamptz,
  problem text,
  primary key (software_id, check_name)
);
create table if not exists findings (
  id bigint generated always as identity primary key,
  software_id bigint not null references software(id) on delete cascade,
  check_name text not null check (check_name in ('packages','secrets','code','site','database')),
  fingerprint text not null,
  severity text not null check (severity in ('critical','high','medium','low')),
  title text not null,
  detail text not null default '',
  location text not null default '',
  fix text not null default '',
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  fixed_at timestamptz,
  dismissed_at timestamptz,
  dismissed_reason text,
  alerted_at timestamptz,
  issue_number int,
  issue_closed_at timestamptz,
  unique (software_id, check_name, fingerprint)
);
create index if not exists findings_open on findings (severity) where fixed_at is null and dismissed_at is null;
alter table scan_targets drop constraint if exists scan_targets_check_name_check;
alter table scan_targets add constraint scan_targets_check_name_check check (check_name in ('packages','secrets','code','site','database','updates'));
create table if not exists package_updates (
  software_id bigint not null references software(id) on delete cascade,
  location text not null,
  ecosystem text not null,
  name text not null,
  current text not null,
  latest text not null,
  change text not null check (change in ('major','minor','patch')),
  found_at timestamptz not null default now(),
  notified_version text,
  primary key (software_id, location, ecosystem, name)
);
create table if not exists security_summaries (
  sent_at timestamptz primary key default now()
);
`;
