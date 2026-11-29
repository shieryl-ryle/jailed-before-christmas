/**
 * Database schema. Idempotent: safe to run on every boot (CREATE ... IF NOT EXISTS).
 * Additive changes only — append new statements, never edit shipped ones.
 */
export const SCHEMA_SQL = `
create sequence if not exists case_no_seq start 101;

create table if not exists cases (
  id text primary key,
  owner_token_hash text not null,
  is_demo boolean not null default false,
  is_example boolean not null default false,
  dog_name text not null default '',
  clue text not null default '',
  answers jsonb not null default '{}'::jsonb,
  portrait_media_id text,
  clip_media_id text,
  current_verdict_id text,
  public_no text unique,
  country text,
  petitions_enabled boolean not null default false,
  published_at timestamptz,
  unpublished_at timestamptz,
  taken_down_at timestamptz,
  takedown_reason text,
  owner_email text,
  example_votes jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cases_public_idx on cases (published_at) where public_no is not null;

create table if not exists media (
  id text primary key,
  case_id text not null references cases(id) on delete cascade,
  kind text not null check (kind in ('portrait','clip')),
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  original_key text,
  normalized_key text,
  thumb_key text,
  width int, height int,
  duration_ms int,
  has_audio boolean,
  source_mime text,
  error text,
  created_at timestamptz not null default now()
);

create table if not exists verdicts (
  id text primary key,
  case_id text not null references cases(id) on delete cascade,
  version int not null,
  catalog_version text not null,
  premise_id text not null,
  family text not null,
  inputs jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique (case_id, version)
);

create table if not exists renders (
  id text primary key,
  case_id text not null references cases(id) on delete cascade,
  verdict_id text not null references verdicts(id),
  portrait_media_id text not null,
  clip_media_id text not null,
  status text not null default 'queued' check (status in ('queued','running','ready','failed')),
  progress int not null default 0,
  attempts int not null default 0,
  preview_key text,
  final_key text,
  poster_key text,
  error text,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (verdict_id, portrait_media_id, clip_media_id)
);

create table if not exists orders (
  id text primary key,
  kind text not null check (kind in ('film','petition')),
  case_id text not null references cases(id),
  render_id text,
  petition_id text,
  amount_cents int not null,
  currency text not null default 'usd',
  status text not null default 'created'
    check (status in ('created','pending','paid','fulfilled','cancelled','failed','refund_required','refunded')),
  provider text not null,
  provider_session_id text unique,
  provider_payment_id text,
  customer_email text,
  download_token_hash text,
  note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  fulfilled_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists orders_case_idx on orders (case_id, kind, status);

create table if not exists webhook_events (
  provider text not null,
  event_id text not null,
  event_type text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table if not exists votes (
  case_id text not null references cases(id) on delete cascade,
  voter_id text not null,
  choice text not null check (choice in ('clemency','uphold')),
  created_at timestamptz not null default now(),
  primary key (case_id, voter_id)
);

create table if not exists petitions (
  id text primary key,
  case_id text not null references cases(id) on delete cascade,
  draft_token_hash text not null,
  argument_id text not null,
  display_name text not null,
  document jsonb not null,
  status text not null default 'draft'
    check (status in ('draft','pending_payment','published','refund_required','refunded','removed')),
  order_id text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists petitions_one_filing_per_order on petitions (order_id) where order_id is not null;

create table if not exists reports (
  id text primary key,
  case_id text not null references cases(id) on delete cascade,
  petition_id text,
  reason text not null,
  details text,
  reporter_id text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text
);

-- Local sandbox checkout (PAYMENT_PROVIDER=simulator). Unused with Stripe.
create table if not exists sim_sessions (
  id text primary key,
  order_id text not null,
  amount_cents int not null,
  product_name text not null,
  status text not null default 'open' check (status in ('open','paid','cancelled','expired','refunded')),
  success_url text not null,
  cancel_url text not null,
  payment_id text,
  customer_email text,
  created_at timestamptz not null default now()
);

-- Social share kit (story/post images, share video, link-preview image), built after publishing.
alter table cases add column if not exists share_status text;
alter table cases add column if not exists share_source text;
alter table cases add column if not exists share_key text;
alter table cases add column if not exists share_attempts int not null default 0;
alter table cases add column if not exists share_error text;

-- Paid appeals ("Appeal to Santa"): a third order kind.
alter table orders drop constraint if exists orders_kind_check;
alter table orders add constraint orders_kind_check check (kind in ('film','petition','appeal'));
`;
