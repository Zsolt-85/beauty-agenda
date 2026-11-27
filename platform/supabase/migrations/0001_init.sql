-- 0001_init.sql
-- Marketplace v1 schema: ten tables, integrity constraints and row level security.
--
-- Money never moves through this database. `services.price_display` is free text
-- shown to clients; the only money-like object is the referral credit ledger,
-- which is a discount on the provider's operating fee, not a payment.

-- ---------------------------------------------------------------------------
-- JWT helpers
--
-- Claims are read through current_setting() instead of auth.jwt() so the same
-- migration also applies to a plain Postgres instance used for validation.
-- PostgREST/Supabase populates `request.jwt.claims` on every request.
-- ---------------------------------------------------------------------------

create or replace function public.jwt_claims()
returns jsonb
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), ''),
    '{}'
  )::jsonb;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(public.jwt_claims() -> 'app_metadata' ->> 'role', '') = 'admin'
      or coalesce(public.jwt_claims() ->> 'role', '') = 'admin';
$$;

create or replace function public.is_service_role()
returns boolean
language sql
stable
as $$
  select coalesce(public.jwt_claims() ->> 'role', '') = 'service_role';
$$;

-- Effective privileged caller: admin claim, service-role claim, or a direct
-- database/admin session. Integrity triggers use this; RLS still applies to
-- every query.
create or replace function public.is_privileged()
returns boolean
language sql
stable
as $$
  select public.is_admin()
      or public.is_service_role()
      or current_user in ('postgres', 'supabase_admin', 'service_role');
$$;

-- Provider identity: a provider's JWT carries `profile_id` (set as a custom
-- claim on their Supabase Auth user).
create or replace function public.current_profile_id()
returns uuid
language sql
stable
as $$
  select nullif(public.jwt_claims() ->> 'profile_id', '')::uuid;
$$;

-- Client identity: clients do not hold accounts in v1; the signed-link flow
-- exchanges a token for a short-lived JWT carrying `client_id`.
create or replace function public.current_client_id()
returns uuid
language sql
stable
as $$
  select nullif(public.jwt_claims() ->> 'client_id', '')::uuid;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  owner_name text not null,
  business_name text not null,
  phone_e164 text not null,
  category text not null,
  city text not null,
  description text,
  proof_url text,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'paused')),
  trial_ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  duration_min int not null check (duration_min > 0),
  -- Display only. The client pays the provider in person; nothing is charged.
  price_display text not null,
  active boolean not null default true,
  -- Composite FK target: a booking proves its service belongs to its provider.
  unique (profile_id, id)
);

create table public.availability_rules (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- 0 = Sunday ... 6 = Saturday (JavaScript Date.getDay()).
  weekday int not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_minutes int not null check (slot_minutes > 0),
  check (start_time < end_time)
);

create table public.availability_exceptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  -- Both null = the whole day is blocked; otherwise a blocked window.
  start_time time,
  end_time time,
  reason text,
  check (
    (start_time is null and end_time is null)
    or (start_time is not null and end_time is not null and start_time < end_time)
  )
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  phone_e164 text not null unique,
  email text,
  locale text not null default 'ro',
  -- Set once, on first registration; drives the referral credit. Immutable.
  origin_profile_id uuid references public.profiles (id),
  attributed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id),
  profile_id uuid not null references public.profiles (id),
  service_id uuid not null references public.services (id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'confirmed'
    check (status in ('confirmed', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_at > start_at),
  -- A booking can only use a service that belongs to the booked provider.
  constraint bookings_service_belongs_to_profile_fkey
    foreign key (profile_id, service_id)
    references public.services (profile_id, id)
);

-- Race-safe double-booking guard: at most one non-cancelled booking per slot.
create unique index bookings_active_slot_idx
  on public.bookings (profile_id, start_at)
  where status <> 'cancelled';

create index bookings_client_id_idx on public.bookings (client_id);
create index bookings_profile_id_start_at_idx on public.bookings (profile_id, start_at);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  client_id uuid not null references public.clients (id),
  profile_id uuid not null references public.profiles (id),
  rating int not null check (rating between 1 and 5),
  text text,
  created_at timestamptz not null default now()
);

-- One verified review per booking.
create unique index reviews_booking_id_key on public.reviews (booking_id);
create index reviews_profile_id_idx on public.reviews (profile_id);

create table public.referral_credits (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id),
  origin_profile_id uuid not null references public.profiles (id),
  booked_profile_id uuid not null references public.profiles (id),
  booking_id uuid not null references public.bookings (id),
  amount_usd numeric(10, 2) not null check (amount_usd >= 0),
  created_at timestamptz not null default now(),
  voided boolean not null default false,
  -- A credit is only ever earned by a cross-booking.
  check (origin_profile_id <> booked_profile_id)
);

-- One credit per booking; cancellation voids the row instead of re-inserting.
create unique index referral_credits_booking_id_key
  on public.referral_credits (booking_id);

create index referral_credits_origin_profile_id_idx
  on public.referral_credits (origin_profile_id);

create table public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null,
  target text not null,
  created_at timestamptz not null default now()
);

create table public.complementary_services (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  suggested_category text not null,
  unique (category, suggested_category),
  check (category <> suggested_category)
);

-- ---------------------------------------------------------------------------
-- Integrity triggers (rules RLS cannot express)
-- ---------------------------------------------------------------------------

-- Providers may edit their own profile but may never change billing/approval
-- fields (status, trial end); only an admin (or the service role) can.
create or replace function public.enforce_profile_admin_fields()
returns trigger
language plpgsql
as $$
begin
  if (new.status is distinct from old.status
      or new.trial_ends_at is distinct from old.trial_ends_at)
     and not public.is_privileged() then
    raise exception 'profile status and trial changes require an admin'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_admin_fields_guard
  before update on public.profiles
  for each row execute function public.enforce_profile_admin_fields();

-- The originator relationship is fixed at first registration (spec decision).
create or replace function public.enforce_client_origin_immutable()
returns trigger
language plpgsql
as $$
begin
  if old.origin_profile_id is not null
     and new.origin_profile_id is distinct from old.origin_profile_id then
    raise exception 'clients.origin_profile_id is immutable once set'
      using errcode = '23514';
  end if;
  if old.attributed_at is not null
     and new.attributed_at is distinct from old.attributed_at then
    raise exception 'clients.attributed_at is immutable once set'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger clients_origin_immutable
  before update on public.clients
  for each row execute function public.enforce_client_origin_immutable();

-- A review must belong to a completed booking, for the same client and provider.
-- SECURITY DEFINER: the inserting client cannot read the booking under RLS, but
-- the integrity check must still see it.
create or replace function public.enforce_review_integrity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  booking public.bookings;
begin
  select * into booking from public.bookings where id = new.booking_id;

  if not found then
    raise exception 'review must reference an existing booking'
      using errcode = '23503';
  end if;
  if booking.status <> 'completed' then
    raise exception 'review requires a completed booking'
      using errcode = '23514';
  end if;
  if booking.client_id <> new.client_id then
    raise exception 'review client must match the booking client'
      using errcode = '23514';
  end if;
  if booking.profile_id <> new.profile_id then
    raise exception 'review profile must match the booking profile'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger reviews_integrity_guard
  before insert or update on public.reviews
  for each row execute function public.enforce_review_integrity();

-- Completion is the provider's signal (or the 24h auto-complete job). A client
-- holding a signed link may cancel/reschedule, but must not mark their own
-- booking completed — that would let them mint a "verified" review.
create or replace function public.enforce_booking_completion_authority()
returns trigger
language plpgsql
as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'completed'
       and not (
         coalesce(new.profile_id = public.current_profile_id(), false)
         or public.is_privileged()
       ) then
      raise exception 'only the provider or an admin can complete a booking'
        using errcode = '42501';
    end if;

    if old.status = 'completed'
       and not public.is_privileged() then
      raise exception 'completed bookings cannot be reopened'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger bookings_completion_guard
  before update on public.bookings
  for each row execute function public.enforce_booking_completion_authority();

-- Tenant isolation for booking identity. A signed-link client may cancel or
-- reschedule their own booking, but must not move it to another provider or
-- service, or reassign it to another client. Public inserts are not a v1 path:
-- booking creation runs server-side with the service role. This trigger is
-- defence in depth; route-level authorization remains the primary control.
create or replace function public.enforce_booking_identity()
returns trigger
language plpgsql
as $$
declare
  privileged boolean;
begin
  privileged := public.is_privileged();

  if privileged then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if public.current_client_id() is null
       and public.current_profile_id() is null then
      raise exception 'booking inserts require an authenticated client, provider or the service role'
        using errcode = '42501';
    end if;

    if public.current_client_id() is not null
       and new.client_id is distinct from public.current_client_id() then
      raise exception 'bookings.client_id must match the authenticated client'
        using errcode = '42501';
    end if;

    if public.current_profile_id() is not null
       and new.profile_id is distinct from public.current_profile_id() then
      raise exception 'bookings.profile_id must match the authenticated provider'
        using errcode = '42501';
    end if;

    return new;
  end if;

  if new.client_id is distinct from old.client_id
     or new.profile_id is distinct from old.profile_id
     or new.service_id is distinct from old.service_id then
    raise exception 'booking client, provider and service cannot be changed'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger bookings_identity_guard
  before insert or update on public.bookings
  for each row execute function public.enforce_booking_identity();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.availability_rules enable row level security;
alter table public.availability_exceptions enable row level security;
alter table public.clients enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;
alter table public.referral_credits enable row level security;
alter table public.admin_actions enable row level security;
alter table public.complementary_services enable row level security;

-- profiles ------------------------------------------------------------------
-- Public catalog shows active profiles only; owners and admins see everything.
create policy profiles_read on public.profiles
  for select
  using (
    status = 'active'
    or id = public.current_profile_id()
    or public.is_admin()
  );

-- Public registration always lands as `pending`; admins may insert any status.
create policy profiles_register on public.profiles
  for insert
  with check (status = 'pending' or public.is_admin());

create policy profiles_owner_update on public.profiles
  for update
  using (id = public.current_profile_id() or public.is_admin())
  with check (id = public.current_profile_id() or public.is_admin());

-- No delete policy: providers are paused, never silently deleted.

-- services ------------------------------------------------------------------
create policy services_read on public.services
  for select
  using (
    active = true
    or profile_id = public.current_profile_id()
    or public.is_admin()
  );

create policy services_owner_insert on public.services
  for insert
  with check (profile_id = public.current_profile_id() or public.is_admin());

create policy services_owner_update on public.services
  for update
  using (profile_id = public.current_profile_id() or public.is_admin())
  with check (profile_id = public.current_profile_id() or public.is_admin());

create policy services_owner_delete on public.services
  for delete
  using (profile_id = public.current_profile_id() or public.is_admin());

-- availability --------------------------------------------------------------
create policy availability_rules_read on public.availability_rules
  for select
  using (
    profile_id = public.current_profile_id()
    or public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = availability_rules.profile_id and p.status = 'active'
    )
  );

create policy availability_rules_owner_insert on public.availability_rules
  for insert
  with check (profile_id = public.current_profile_id() or public.is_admin());

create policy availability_rules_owner_update on public.availability_rules
  for update
  using (profile_id = public.current_profile_id() or public.is_admin())
  with check (profile_id = public.current_profile_id() or public.is_admin());

create policy availability_rules_owner_delete on public.availability_rules
  for delete
  using (profile_id = public.current_profile_id() or public.is_admin());

create policy availability_exceptions_read on public.availability_exceptions
  for select
  using (
    profile_id = public.current_profile_id()
    or public.is_admin()
    or exists (
      select 1 from public.profiles p
      where p.id = availability_exceptions.profile_id and p.status = 'active'
    )
  );

create policy availability_exceptions_owner_insert on public.availability_exceptions
  for insert
  with check (profile_id = public.current_profile_id() or public.is_admin());

create policy availability_exceptions_owner_update on public.availability_exceptions
  for update
  using (profile_id = public.current_profile_id() or public.is_admin())
  with check (profile_id = public.current_profile_id() or public.is_admin());

create policy availability_exceptions_owner_delete on public.availability_exceptions
  for delete
  using (profile_id = public.current_profile_id() or public.is_admin());

-- clients -------------------------------------------------------------------
-- A client sees only their own record. A provider sees only clients who have
-- booked them (needed to serve the appointment). Nobody else gets phone/email.
create policy clients_read on public.clients
  for select
  using (
    id = public.current_client_id()
    or public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.client_id = clients.id
        and b.profile_id = public.current_profile_id()
    )
  );

-- No INSERT policy for anon: clients are created only by the service-role
-- create_booking function (0002). An anon-key insert could otherwise pre-own a
-- victim's phone with a chosen origin_profile_id/attributed_at and redirect
-- credits. With RLS enabled, the absence of a policy is a default-deny.
-- Databases that already applied an earlier version of this migration must run
-- 0005_lock_client_writes.sql to drop the old `clients_register` policy.

create policy clients_self_update on public.clients
  for update
  using (id = public.current_client_id() or public.is_admin())
  with check (id = public.current_client_id() or public.is_admin());

-- bookings ------------------------------------------------------------------
create policy bookings_read on public.bookings
  for select
  using (
    client_id = public.current_client_id()
    or profile_id = public.current_profile_id()
    or public.is_admin()
  );

-- Booking creation is a server-side flow (service role) in v1. The identity
-- trigger rejects anonymous inserts; any non-privileged path that does carry a
-- client claim can only create `confirmed` rows. Slot/availability validation
-- lives in the booking API; the unique index is the double-booking guard.
create policy bookings_create on public.bookings
  for insert
  with check (status = 'confirmed' or public.is_admin());

create policy bookings_update on public.bookings
  for update
  using (
    client_id = public.current_client_id()
    or profile_id = public.current_profile_id()
    or public.is_admin()
  )
  with check (
    client_id = public.current_client_id()
    or profile_id = public.current_profile_id()
    or public.is_admin()
  );

-- No delete policy: cancellations keep the row for audit.

-- reviews -------------------------------------------------------------------
create policy reviews_read on public.reviews
  for select
  using (true);

-- Only the reviewing client (via signed-link JWT) or an admin may write.
create policy reviews_create on public.reviews
  for insert
  with check (client_id = public.current_client_id() or public.is_admin());

-- referral_credits ----------------------------------------------------------
create policy referral_credits_read on public.referral_credits
  for select
  using (origin_profile_id = public.current_profile_id() or public.is_admin());

create policy referral_credits_admin_insert on public.referral_credits
  for insert
  with check (public.is_admin());

create policy referral_credits_admin_update on public.referral_credits
  for update
  using (public.is_admin())
  with check (public.is_admin());

-- admin_actions -------------------------------------------------------------
-- Append-only audit log: admins read and insert, nobody updates or deletes.
create policy admin_actions_read on public.admin_actions
  for select
  using (public.is_admin());

create policy admin_actions_insert on public.admin_actions
  for insert
  with check (public.is_admin());

-- complementary_services ----------------------------------------------------
create policy complementary_services_read on public.complementary_services
  for select
  using (true);

create policy complementary_services_admin_insert on public.complementary_services
  for insert
  with check (public.is_admin());

create policy complementary_services_admin_update on public.complementary_services
  for update
  using (public.is_admin())
  with check (public.is_admin());

create policy complementary_services_admin_delete on public.complementary_services
  for delete
  using (public.is_admin());
