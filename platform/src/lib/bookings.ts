/**
 * Server-only booking domain logic.
 *
 * All reads and writes here use the service-role client: browsers never talk to
 * Supabase for booking writes, and RLS stays strict for every public request.
 * Creation and rescheduling call the `create_booking` Postgres function so the
 * client upsert and the booking insert share one transaction; the partial
 * unique index from 0001_init.sql is the race-safe double-booking guard.
 */

import { RouteError } from "@/lib/admin";
import { voidCreditsForBooking } from "@/lib/completion";
import {
  BUSINESS_TIME_ZONE,
  generateSlots,
  isSlotBookable,
  type Slot,
} from "@/lib/availability";
import type {
  AvailabilityException,
  AvailabilityRule,
  Booking,
  Client,
  Profile,
  Service,
} from "@/lib/db/types";
import {
  DEFAULT_LOCALE,
  interpolate,
  isLocale,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import { normalizePhone } from "@/lib/phone";
import { signClientToken, verifyClientToken } from "@/lib/signed-links";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

const LINK_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const UNAVAILABLE = "That time is no longer available.";

export interface BookingResult {
  bookingId: string;
  clientId: string;
  signedLink: string;
  whatsappText: string;
  whatsappUrl: string;
  delivery: "email" | "whatsapp";
}

function requiredText(value: unknown, label: string, status = 400): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new RouteError(`${label} is required`, status);
  }
  return value.trim();
}

function optionalEmail(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new RouteError("Email must be text", 422);
  const email = value.trim();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RouteError("Email must be a valid address", 422);
  }
  return email;
}

function localeOf(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

function siteOriginOf(siteOrigin: string): string {
  try {
    return new URL(siteOrigin).origin;
  } catch {
    throw new RouteError("Invalid site origin", 500);
  }
}

/**
 * Next's route Request.url can report an internal host (localhost:3000), so
 * use the forwarded/public host when building a link the client can open.
 */
export function siteOriginFromRequest(request: Request): string {
  const fallback = new URL(request.url);
  const host = (
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    fallback.host
  )
    .split(",")[0]
    .trim();
  const protocol = (
    request.headers.get("x-forwarded-proto") ??
    fallback.protocol.replace(/:$/, "")
  )
    .split(",")[0]
    .trim();
  return siteOriginOf(`${protocol}://${host}`);
}

async function activeProfile(profileId: string): Promise<Profile> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .select("*")
    .eq("id", profileId)
    .single();
  if (error || !data) throw new RouteError("Profile not found", 404);
  const profile = data as Profile;
  if (profile.status !== "active") {
    throw new RouteError("This provider is not accepting bookings", 409);
  }
  return profile;
}

async function activeService(serviceId: string, profileId: string): Promise<Service> {
  const { data, error } = await getSupabaseAdminClient()
    .from("services")
    .select("*")
    .eq("id", serviceId)
    .eq("profile_id", profileId)
    .single();
  if (error || !data) throw new RouteError("Service not found", 404);
  const service = data as Service;
  if (!service.active) {
    throw new RouteError("This service is not bookable", 409);
  }
  return service;
}

async function slotContext(profileId: string): Promise<{
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
  bookings: Booking[];
}> {
  const supabase = getSupabaseAdminClient();
  const [rules, exceptions, bookings] = await Promise.all([
    supabase.from("availability_rules").select("*").eq("profile_id", profileId),
    supabase
      .from("availability_exceptions")
      .select("*")
      .eq("profile_id", profileId),
    supabase.from("bookings").select("*").eq("profile_id", profileId),
  ]);
  for (const result of [rules, exceptions, bookings]) {
    if (result.error) throw new RouteError(result.error.message, 502);
  }
  return {
    rules: (rules.data ?? []) as AvailabilityRule[],
    exceptions: (exceptions.data ?? []) as AvailabilityException[],
    bookings: (bookings.data ?? []) as Booking[],
  };
}

/** Slots a client may actually see, with already-booked intervals removed. */
export async function loadBookingPreview(
  profileId: string,
  days = 14,
): Promise<Slot[]> {
  const { rules, exceptions, bookings } = await slotContext(profileId);
  const now = new Date();
  return generateSlots(rules, exceptions, now, days, now).filter((slot) =>
    isSlotBookable(slot, bookings),
  );
}

/**
 * Resolve a requested start to exactly one generated slot.
 *
 * The slot's own end (from `availability_rules.slot_minutes`) is the booking
 * interval. `services.duration_min` is display-only metadata in v1: a longer
 * service does not merge several grid slots and a shorter one does not shrink
 * the held interval. Task 8 enforces equality at admin write time, but booking
 * must not depend on that invariant being true for legacy rows.
 */
async function requireBookableSlot(
  profileId: string,
  startAt: string,
  replaceBookingId?: string,
): Promise<Slot> {
  const parsed = Date.parse(startAt);
  if (Number.isNaN(parsed)) throw new RouteError("Invalid start time", 422);
  const slotStart = new Date(parsed).toISOString();

  const { rules, exceptions, bookings } = await slotContext(profileId);
  const candidates = generateSlots(rules, exceptions, new Date(slotStart), 1, new Date());
  const generated = candidates.find((candidate) => candidate.start === slotStart);
  if (!generated) throw new RouteError(UNAVAILABLE, 409);

  const others = replaceBookingId
    ? bookings.filter((booking) => booking.id !== replaceBookingId)
    : bookings;
  if (!isSlotBookable(generated, others)) throw new RouteError(UNAVAILABLE, 409);

  return generated;
}

function resultFor(
  clientId: string,
  bookingId: string,
  providerName: string,
  slot: Slot,
  email: string | null,
  locale: Locale,
  siteOrigin: string,
): BookingResult {
  // 30 days, unchanged. The token identifies a phone-derived client, not a
  // verified person — see the accepted v1 impersonation risk on createBooking.
  const expiresAt = new Date(Date.now() + LINK_TTL_MS);
  const token = signClientToken(clientId, "bookings", expiresAt);
  const signedLink = `${siteOriginOf(siteOrigin)}/my?token=${encodeURIComponent(token)}`;
  const time = new Date(slot.start).toLocaleString("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  // There is no email sender in v1: the signed link is put in the WhatsApp
  // text whenever the client gave no email (and remains available otherwise).
  const whatsappText = interpolate(t(locale, "booking.whatsapp.text"), {
    provider: providerName,
    time,
    link: signedLink,
  });

  return {
    bookingId,
    clientId,
    signedLink,
    whatsappText,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
    delivery: email ? "email" : "whatsapp",
  };
}

function rowIds(data: unknown): { client_id: string; booking_id: string } {
  const row = Array.isArray(data) ? data[0] : data;
  if (
    !row ||
    typeof (row as Record<string, unknown>).client_id !== "string" ||
    typeof (row as Record<string, unknown>).booking_id !== "string"
  ) {
    throw new RouteError("The booking could not be created", 502);
  }
  return row as { client_id: string; booking_id: string };
}

function rpcError(error: { code?: string; message: string }): RouteError {
  if (error.code === "23505") return new RouteError(UNAVAILABLE, 409);
  if (error.code === "23514" || error.code === "23503" || error.code === "42501") {
    return new RouteError(error.message, 409);
  }
  return new RouteError(error.message, 502);
}

/**
 * POST /api/bookings: validate in the route, write in one DB transaction.
 *
 * KNOWN v1 RISK — accepted deliberately for the local pilot: phone ownership
 * is not verified, so anyone who knows a client's phone can book under that
 * identity and receive a `bookings` token that manages all of that client's
 * bookings. v2 MUST verify phone ownership with a one-time code before issuing
 * manage-all tokens. We do not redesign token scope, add email/SMS, or shorten
 * the 30-day expiry in this round; we do ensure a booking never overwrites an
 * existing client's email, locale or attribution.
 */
export async function createBooking(
  body: Record<string, unknown>,
  siteOrigin: string,
): Promise<BookingResult> {
  const profileId = requiredText(body.profileId, "Profile ID");
  const serviceId = requiredText(body.serviceId, "Service ID");
  // Accepted and validated, but clients are keyed by phone only in v1.
  requiredText(body.name, "Name", 422);
  const startAt = requiredText(body.startAt, "Start time", 422);
  const phoneE164 = normalizePhone(requiredText(body.phone, "Phone", 422));
  if (!phoneE164) {
    throw new RouteError("Phone must be a Romanian mobile number", 422);
  }
  const email = optionalEmail(body.email);
  const locale = localeOf(body.locale);

  const profile = await activeProfile(profileId);
  await activeService(serviceId, profileId);
  const slot = await requireBookableSlot(profileId, startAt);

  // Phone is the canonical identity. Only a *new* client gets an origin or the
  // submitted email/locale: the SQL function's conflict path leaves an existing
  // client completely untouched (see comment above on the v1 impersonation risk).
  const { data: existing } = await getSupabaseAdminClient()
    .from("clients")
    .select("id")
    .eq("phone_e164", phoneE164);
  const isNewClient = (existing ?? []).length === 0;

  const { data, error } = await getSupabaseAdminClient().rpc("create_booking", {
    p_profile_id: profileId,
    p_service_id: serviceId,
    p_start_at: slot.start,
    p_end_at: slot.end,
    p_phone_e164: phoneE164,
    p_email: email,
    p_locale: locale,
    p_origin_profile_id: isNewClient ? profileId : null,
    p_replace_booking_id: null,
  });
  if (error) throw rpcError(error);
  const ids = rowIds(data);

  return resultFor(
    ids.client_id,
    ids.booking_id,
    profile.business_name,
    slot,
    email,
    locale,
    siteOrigin,
  );
}

function claimsFor(token: unknown): { clientId: string; purpose: string } {
  if (typeof token !== "string" || !token) {
    throw new RouteError("A signed booking link is required", 401);
  }
  const claims = verifyClientToken(token);
  if (!claims) throw new RouteError("This link is invalid or has expired", 401);
  if (claims.purpose !== "bookings") {
    throw new RouteError("This link cannot manage bookings", 403);
  }
  return claims;
}

async function ownedBooking(bookingId: string, clientId: string): Promise<Booking> {
  const { data, error } = await getSupabaseAdminClient()
    .from("bookings")
    .select("*")
    .eq("id", bookingId)
    .single();
  if (error || !data) throw new RouteError("Booking not found", 404);
  const booking = data as Booking;
  if (booking.client_id !== clientId) {
    throw new RouteError("This link does not belong to that booking", 403);
  }
  return booking;
}

/**
 * Voiding credits is post-commit cleanup: the status change (or the RPC's
 * swap) has already succeeded, so a failure here must not turn a successful
 * operation into a 500. The update is idempotent and filters on voided=false,
 * so a later request or retry can safely finish the job. Details are logged
 * on the server only.
 */
async function voidCreditsAfterCommit(bookingId: string): Promise<void> {
  try {
    await voidCreditsForBooking(bookingId);
  } catch (error) {
    console.error(`[bookings] credit void failed for ${bookingId} after commit`, error);
  }
}

/**
 * PATCH cancel: the row stays in place for audit and frees its slot. Any
 * referral credit attached to it is voided (never deleted) so the admin
 * metrics stop counting a discount for a booking that never happened.
 */
export async function cancelBooking(bookingId: string, token: unknown): Promise<Booking> {
  const claims = claimsFor(token);
  const booking = await ownedBooking(bookingId, claims.clientId);
  if (booking.status === "completed") {
    throw new RouteError("A completed booking cannot be cancelled", 409);
  }

  let cancelled = booking;
  if (booking.status !== "cancelled") {
    const { data, error } = await getSupabaseAdminClient()
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("id", bookingId)
      .eq("client_id", claims.clientId)
      .select("*")
      .single();
    if (error) throw new RouteError(error.message, 502);
    cancelled = data as Booking;
  }

  // The cancellation is already committed; a void failure is retry-safe.
  await voidCreditsAfterCommit(bookingId);
  return cancelled;
}

/** PATCH reschedule: old row is cancelled and the new one inserted atomically. */
export async function rescheduleBooking(
  bookingId: string,
  token: unknown,
  startAt: unknown,
  siteOrigin: string,
): Promise<BookingResult> {
  const claims = claimsFor(token);
  const booking = await ownedBooking(bookingId, claims.clientId);
  if (booking.status !== "confirmed") {
    throw new RouteError("Only a confirmed booking can be rescheduled", 409);
  }
  const provider = await activeProfile(booking.profile_id);
  await activeService(booking.service_id, booking.profile_id);
  const slot = await requireBookableSlot(
    booking.profile_id,
    requiredText(startAt, "Start time", 422),
    booking.id,
  );

  const { data: clientRow, error: clientError } = await getSupabaseAdminClient()
    .from("clients")
    .select("*")
    .eq("id", claims.clientId)
    .single();
  if (clientError || !clientRow) throw new RouteError("Client not found", 404);
  const client = clientRow as Client;

  const { data, error } = await getSupabaseAdminClient().rpc("create_booking", {
    p_profile_id: booking.profile_id,
    p_service_id: booking.service_id,
    p_start_at: slot.start,
    p_end_at: slot.end,
    p_phone_e164: client.phone_e164,
    p_email: client.email,
    p_locale: localeOf(client.locale),
    p_origin_profile_id: null,
    p_replace_booking_id: booking.id,
  });
  if (error) throw rpcError(error);
  const ids = rowIds(data);

  // The RPC already committed the swap; its credit must not survive, but a
  // void failure must not report a 500 for a reschedule that actually succeeded.
  await voidCreditsAfterCommit(booking.id);

  return resultFor(
    ids.client_id,
    ids.booking_id,
    provider.business_name,
    slot,
    client.email,
    localeOf(client.locale),
    siteOrigin,
  );
}
