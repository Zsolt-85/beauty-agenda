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

-- RLS stays enabled with no new policies. 0006 already grants service_role on
-- new tables, so only server code can issue or redeem codes.

-- Existing active providers get a fresh 7 days so nobody starts locked.
update public.profiles
  set pro_access_until = now() + interval '7 days'
  where status = 'active' and pro_access_until is null;
