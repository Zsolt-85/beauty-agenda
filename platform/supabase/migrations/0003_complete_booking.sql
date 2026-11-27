-- 0003_complete_booking.sql
--
-- Completion and credit posting must be one transaction. Doing the status
-- claim first in TypeScript and the credit insert afterwards can permanently
-- lose a $5 discount when the second step fails: the row is already completed,
-- so a retry is a no-op. It also makes the 12-month (client, origin) cap
-- racy when two cross-bookings complete at the same time.
--
-- This function is the AUTHORITY for the cap and for posting a credit. The
-- pure TypeScript `creditEligibility` in src/lib/credit.ts remains the source
-- of the business reasons and window constants (and is unit-tested); the
-- literals below mirror it and schema.test.ts guards against drift. Any error
-- here rolls the whole call back, including the status claim, so callers can
-- safely retry.

create or replace function public.complete_booking(
  p_booking_id uuid,
  p_completed_at timestamptz
)
returns table (
  booking_id uuid,
  status text,
  completed_at timestamptz,
  credit_posted boolean,
  completed_now boolean,
  reason text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings;
  v_client public.clients;
  v_already_credited boolean;
  v_credit_posted boolean := false;
begin
  -- Row lock: a concurrent completion of the same booking waits, then sees the
  -- already-completed status and becomes a no-op instead of posting a second.
  select * into v_booking
    from public.bookings b
   where b.id = p_booking_id
     for update;

  if not found then
    return query
      select p_booking_id, 'missing'::text, null::timestamptz,
             false, false, 'booking not found'::text;
    return;
  end if;

  if v_booking.status <> 'confirmed' then
    return query
      select v_booking.id, v_booking.status, v_booking.completed_at,
             false, false, 'not confirmed'::text;
    return;
  end if;

  update public.bookings b
     set status = 'completed',
         completed_at = p_completed_at
   where b.id = v_booking.id;
  v_booking.status := 'completed';
  v_booking.completed_at := p_completed_at;

  select * into v_client from public.clients c where c.id = v_booking.client_id;
  if not found then
    return query
      select v_booking.id, v_booking.status, v_booking.completed_at,
             false, true, 'client not found'::text;
    return;
  end if;

  -- Mirrors creditEligibility: different provider, a stamped attribution
  -- inside BUSINESS.attributionDays (30), and a completed cross-booking.
  if v_client.origin_profile_id is not null
     and v_booking.profile_id <> v_client.origin_profile_id
     and v_client.attributed_at is not null
     and v_client.attributed_at <= p_completed_at
     and p_completed_at <= v_client.attributed_at + interval '30 days'
  then
    -- Serialise the check-and-insert per (client, origin) pair. Two different
    -- bookings for the same pair cannot both pass the BUSINESS.creditPairMonths
    -- (12) cap: the second waits here and then sees the first committed row.
    perform pg_advisory_xact_lock(
      hashtext(v_booking.client_id::text || ':' || v_client.origin_profile_id::text)
    );

    select exists (
      select 1 from public.referral_credits c
       where c.client_id = v_booking.client_id
         and c.origin_profile_id = v_client.origin_profile_id
         and not c.voided
         and c.created_at >= p_completed_at - interval '12 months'
         and c.created_at <= p_completed_at
    ) into v_already_credited;

    if not v_already_credited then
      -- Stamp the ledger row with p_completed_at, NOT now(): autoCompleteExpired
      -- passes one `now` to every booking in a sweep, and the cap check above
      -- only sees rows with created_at <= p_completed_at. A default now() would
      -- land just after that instant, so a second cross-booking in the same
      -- sweep could not see the first credit and would post a second $5 one.
      insert into public.referral_credits
        (client_id, origin_profile_id, booked_profile_id, booking_id, amount_usd,
         voided, created_at)
      values
        (v_booking.client_id, v_client.origin_profile_id, v_booking.profile_id,
         v_booking.id, 5.00, false, p_completed_at);
      v_credit_posted := true;
    end if;
  end if;

  return query
    select v_booking.id, v_booking.status, v_booking.completed_at,
           v_credit_posted, true,
           case when v_credit_posted
             then 'credit posted'::text
             else 'no credit'::text
           end;
end;
$$;

-- Only the server-side completion path (service role) may call this. Public
-- RLS is not widened; the function itself is SECURITY DEFINER.
revoke all on function public.complete_booking(uuid, timestamptz) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.complete_booking(uuid, timestamptz)
      to service_role;
  end if;
end;
$$;
