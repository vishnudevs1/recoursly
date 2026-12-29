-- Recoursly: initial schema.
-- Creates the tables, the allowed values (enums) and the security rules.

create type public.institution_type as enum ('bank', 'card_network', 'card', 'wallet', 'bnpl');
create type public.coverage_level as enum ('yes', 'partial', 'no', 'unclear');
create type public.dispute_reason as enum (
  'wrong_item',
  'overpaid',
  'duplicate',
  'scam_merchant',
  'unauthorized_by_me',
  'subscription_trap',
  'other'
);
create type public.submission_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- institutions: one row per bank, card network, card, wallet or BNPL provider
-- ---------------------------------------------------------------------------
create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  type public.institution_type not null,
  country text not null check (country ~ '^[A-Z]{2}$'),
  logo_url text,
  website text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- policies: what an institution's published terms say (one per institution)
-- ---------------------------------------------------------------------------
create table public.policies (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null unique references public.institutions (id) on delete cascade,
  covers_agent_errors public.coverage_level not null default 'unclear',
  covers_unauthorized_agent public.coverage_level not null default 'unclear',
  covers_merchant_disputes_for_agent_buys public.coverage_level not null default 'unclear',
  dispute_window_days integer check (dispute_window_days between 0 and 3650),
  requires_agent_registration boolean,
  key_quotes text[] not null default '{}',
  source_url text check (source_url is null or source_url ~* '^https?://'),
  source_title text,
  last_verified_at timestamptz,
  verified boolean not null default false,
  notes text,
  summary text,
  summary_generated_at timestamptz,
  updated_at timestamptz not null default now(),
  -- A policy can only be public ("verified") when it has a source, a date and a quote.
  constraint policies_verified_needs_evidence check (
    not verified
    or (
      source_url is not null
      and source_title is not null
      and last_verified_at is not null
      and cardinality(key_quotes) > 0
    )
  )
);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger policies_set_updated_at
before update on public.policies
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- disputes: a user's dispute pack (used from Phase 3)
-- ---------------------------------------------------------------------------
create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  institution_id uuid references public.institutions (id) on delete set null,
  agent_used text,
  merchant text,
  amount numeric(12, 2) check (amount is null or amount >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  purchase_date date,
  what_went_wrong public.dispute_reason not null,
  description text,
  evidence_files jsonb not null default '[]'::jsonb,
  generated_letter text,
  attestation_uid text,
  created_at timestamptz not null default now()
);

create index disputes_user_id_idx on public.disputes (user_id);

-- ---------------------------------------------------------------------------
-- submissions: "Report an error" suggestions waiting in the moderation queue
-- ---------------------------------------------------------------------------
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  field text check (field is null or char_length(field) <= 60),
  message text not null check (char_length(message) between 10 and 2000),
  source_url text not null check (source_url ~* '^https?://' and char_length(source_url) <= 500),
  contact_email text check (contact_email is null or char_length(contact_email) <= 254),
  status public.submission_status not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index submissions_status_created_idx on public.submissions (status, created_at desc);

-- ---------------------------------------------------------------------------
-- rate_limits: small counters used to throttle forms and LLM calls
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 1,
  primary key (key, window_start)
);

-- Adds one hit for "key" in the current time window and says whether the
-- caller is still within the limit. Only the server (secret key) may call it.
create function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = r.count + 1
  returning r.count into v_count;

  delete from public.rate_limits where window_start < now() - interval '1 day';

  return v_count <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- Security: Row Level Security on every table.
--   * Anyone may read institutions.
--   * Anyone may read a policy only once it is verified.
--   * Signed-in users may manage only their own disputes.
--   * submissions and rate_limits are reachable only by the server (secret key).
-- All admin writes go through the server with the secret key, after the app
-- has checked that the signed-in user is an admin.
-- ---------------------------------------------------------------------------
alter table public.institutions enable row level security;
alter table public.policies enable row level security;
alter table public.disputes enable row level security;
alter table public.submissions enable row level security;
alter table public.rate_limits enable row level security;

create policy "Anyone can read institutions"
on public.institutions for select
to anon, authenticated
using (true);

create policy "Anyone can read verified policies"
on public.policies for select
to anon, authenticated
using (verified);

create policy "Users can read their own disputes"
on public.disputes for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create their own disputes"
on public.disputes for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own disputes"
on public.disputes for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own disputes"
on public.disputes for delete
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.institutions, public.policies, public.disputes, public.submissions, public.rate_limits
from anon, authenticated;

grant select on public.institutions, public.policies to anon, authenticated;
grant select, insert, update, delete on public.disputes to authenticated;
grant all on public.institutions, public.policies, public.disputes, public.submissions, public.rate_limits
to service_role;

revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
