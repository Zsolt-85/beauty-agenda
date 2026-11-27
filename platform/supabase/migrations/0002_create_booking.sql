-- 0002_create_booking.sql
--
-- Booking creation and rescheduling need two writes (client upsert + booking
-- insert) to succeed or fail together. PostgREST has no client-side
-- transaction, so the server route calls this SECURITY DEFINER function with
-- the service role. The partial unique index bookings_active_slot_idx from
-- 0001_init.sql remains the double-booking guard: a conflicting insert raises
-- SQLSTATE 23505, which rolls back the whole call and which the route turns
-- into a 409 "no longer available" response.

create or replace function public.create_booking(
  p_profile_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_phone_e164 text,
  p_email text,
  p_locale text,
  p_origin_profile_id uuid default null,
  p_replace_booking_id uuid default null
)
returns table (client_id uuid, booking_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_client_id uuid;
  v_booking_id uuid;
  v_old public.bookings;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = p_profile_id and p.status = 'active'
  ) then
    raise exception 'profile is not bookable' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.services s
    where s.id = p_service_id and s.profile_id = p_profile_id and s.active
  ) then
    raise exception 'service is not bookable for this provider' using errcode = '23514';
  end if;

  if p_end_at <= p_start_at then
    raise exception 'booking end must be after its start' using errcode = '23514';
  end if;

  -- Phone is the canonical client key. A booking request may create a client,
  -- but must never edit one: email, locale and origin_profile_id of an existing
  -- client are untouched (phone ownership is not verified in v1).
  -- attribution is stamped only when a new client first arrives through a
  -- provider. creditEligibility needs it to enforce the 30-day window.
  insert into public.clients
    (phone_e164, email, locale, origin_profile_id, attributed_at)
  values
    (p_phone_e164, p_email, coalesce(p_locale, 'ro'), p_origin_profile_id,
     case when p_origin_profile_id is null then null else now() end)
  on conflict (phone_e164) do nothing
  returning id into v_client_id;

  if v_client_id is null then
    select c.id into v_client_id from public.clients c
    where c.phone_e164 = p_phone_e164;
  end if;

  if p_replace_booking_id is not null then
    select * into v_old from public.bookings b
    where b.id = p_replace_booking_id
    for update;

    if not found then
      raise exception 'booking to reschedule was not found' using errcode = '23503';
    end if;
    if v_old.status <> 'confirmed' then
      raise exception 'only confirmed bookings can be rescheduled' using errcode = '23514';
    end if;
    if v_old.client_id <> v_client_id
       or v_old.profile_id <> p_profile_id
       or v_old.service_id <> p_service_id then
      raise exception 'booking identity cannot be changed' using errcode = '42501';
    end if;

    update public.bookings b
       set status = 'cancelled'
     where b.id = p_replace_booking_id;
  end if;

  insert into public.bookings
    (client_id, profile_id, service_id, start_at, end_at, status)
  values
    (v_client_id, p_profile_id, p_service_id, p_start_at, p_end_at, 'confirmed')
  returning id into v_booking_id;

  return query select v_client_id, v_booking_id;
end;
$$;

-- Only the server-side flow may call this. An anon/authenticated caller must
-- not be able to mint bookings or read client rows through the function.
revoke all on function public.create_booking(
  uuid, uuid, timestamptz, timestamptz, text, text, text, uuid, uuid
) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.create_booking(
      uuid, uuid, timestamptz, timestamptz, text, text, text, uuid, uuid
    ) to service_role;
  end if;
end;
$$;
