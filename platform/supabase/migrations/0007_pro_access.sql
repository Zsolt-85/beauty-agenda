-- 0007_pro_access.sql
--
-- Metered Pro access: every provider gets 7 days at approval, then buys 30-day
-- blocks with a one-time code issued by admin after offline payment.
-- No payment data is stored here.

alter table public.profiles
  add column if not exists pro_access_until timestamptz,
  add column if not exists contact jsonb not null default '{}'::jsonb;

create table if not exists public.provider_access_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  duration_days int not null default 30 check (duration_days > 0),
  created_at timestamptz not null default now(),
  redeemed_at timestamptz
);

create index provider_access_codes_profile_idx
  on public.provider_access_codes (profile_id);

-- Issued codes are credentials. 0006 grants reads to anon/authenticated for all
-- tables, so RLS MUST be on here: with no policies it is default-deny for them
-- and only the service-role server can issue or redeem codes.
alter table public.provider_access_codes enable row level security;

-- Existing active providers get a fresh 7 days so nobody starts locked.
update public.profiles
  set pro_access_until = now() + interval '7 days'
  where status = 'active' and pro_access_until is null;
