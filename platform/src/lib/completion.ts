/**
 * Server-only booking completion.
 *
 * Completion is the only signal that a booking happened: there is no payment,
 * card or deposit in v1. It is posted by the provider (through the admin route,
 * which checks ADMIN_SECRET) or by the hourly cron when a confirmed booking is
 * more than BUSINESS.completionHours past its slot start. Completing is what
 * makes a booking reviewable and what posts a referral credit.
 *
 * Every read/write uses the service-role client; public RLS is never widened.
 * A conditional status update is the idempotency guard: only a row still in
 * `confirmed` state is claimed, so two callers can never post two credits.
 */

import { BUSINESS } from "./config";
import { creditEligibility } from "./credit";
import type { Booking, Client, ReferralCredit } from "./db/types";
import { getSupabaseAdminClient } from "./supabase/server";

const COMPLETION_MS = BUSINESS.completionHours * 60 * 60 * 1000;

type SupabaseAdmin = ReturnType<typeof getSupabaseAdminClient>;

function rows<T>(data: unknown): T[] {
  return (data ?? []) as T[];
}

function fail(error: { message: string } | null, fallback: string): void {
  if (error) throw new Error(error.message || fallback);
}

/** Claim exactly one confirmed booking. Returns null when someone else won. */
async function claimBooking(
  bookingId: string,
  now: Date,
): Promise<Booking | null> {
  const { data, error } = await getSupabaseAdminClient()
    .from("bookings")
    .update({ status: "completed", completed_at: now.toISOString() })
    .eq("id", bookingId)
    .eq("status", "confirmed")
    .select();
  fail(error, "The booking could not be completed");
  return rows<Booking>(data)[0] ?? null;
}

/**
 * Post the $5 discount ledger row when this completed booking is a credited
 * cross-booking. `priorCredits` is deliberately filtered by client_id so a
 * different client's credit can never suppress this one.
 */
async function postCredit(booking: Booking, completedAt: string): Promise<void> {
  const supabase: SupabaseAdmin = getSupabaseAdminClient();
  const [clientResult, creditsResult] = await Promise.all([
    supabase
      .from("clients")
      .select("id,origin_profile_id,attributed_at")
      .eq("id", booking.client_id)
      .single(),
    supabase
      .from("referral_credits")
      .select("origin_profile_id,created_at,voided")
      .eq("client_id", booking.client_id),
  ]);
  fail(clientResult.error, "The booking client could not be read");
  fail(creditsResult.error, "The client's credits could not be read");

  const client = clientResult.data as Client | null;
  if (!client?.origin_profile_id) return;

  const priorCredits = rows<ReferralCredit>(creditsResult.data).map((credit) => ({
    originProfileId: credit.origin_profile_id,
    createdAt: new Date(credit.created_at),
    voided: credit.voided,
  }));
  const decision = creditEligibility({
    clientId: booking.client_id,
    originProfileId: client.origin_profile_id,
    bookedProfileId: booking.profile_id,
    completedAt: new Date(completedAt),
    priorCredits,
    clientAttributedAt: client.attributed_at
      ? new Date(client.attributed_at)
      : null,
  });
  if (!decision.eligible) return;

  const { error } = await supabase.from("referral_credits").insert({
    client_id: booking.client_id,
    origin_profile_id: client.origin_profile_id,
    booked_profile_id: booking.profile_id,
    booking_id: booking.id,
    amount_usd: BUSINESS.creditUsd,
    voided: false,
  });
  // A concurrent completion may have inserted the same booking's credit first.
  // The unique index on booking_id is the final guard; losing that race is fine.
  if (error && error.code !== "23505") {
    throw new Error(error.message || "The referral credit could not be posted");
  }
}

async function completeOnce(bookingId: string, now: Date): Promise<boolean> {
  const claimed = await claimBooking(bookingId, now);
  if (!claimed) return false;
  await postCredit(claimed, now.toISOString());
  return true;
}

/** Provider (or admin) marks a booking completed. Safe to call more than once. */
export async function completeBooking(bookingId: string, now: Date): Promise<void> {
  await completeOnce(bookingId, now);
}

/**
 * Hourly sweep: complete confirmed bookings whose slot started more than
 * `BUSINESS.completionHours` ago. An exact 24-hour boundary is not yet expired.
 * Returns the number of rows this run actually completed.
 */
export async function autoCompleteExpired(now: Date): Promise<number> {
  const { data, error } = await getSupabaseAdminClient()
    .from("bookings")
    .select("*")
    .eq("status", "confirmed");
  fail(error, "Confirmed bookings could not be read");

  const cutoff = now.getTime() - COMPLETION_MS;
  const expired = rows<Booking>(data).filter((booking) => {
    const start = Date.parse(booking.start_at);
    return !Number.isNaN(start) && start < cutoff;
  });

  let completed = 0;
  for (const booking of expired) {
    if (await completeOnce(booking.id, now)) completed += 1;
  }
  return completed;
}

/**
 * Cancellation before completion must remove the discount: void any unvoided
 * credit rows for that booking instead of deleting them (audit trail stays).
 */
export async function voidCreditsForBooking(bookingId: string): Promise<number> {
  const { data, error } = await getSupabaseAdminClient()
    .from("referral_credits")
    .update({ voided: true })
    .eq("booking_id", bookingId)
    .eq("voided", false)
    .select();
  fail(error, "The booking's credits could not be voided");
  return rows<ReferralCredit>(data).length;
}
