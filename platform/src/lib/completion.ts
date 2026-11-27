/**
 * Server-only booking completion.
 *
 * Completion is the only signal that a booking happened: there is no payment,
 * card or deposit in v1. It is posted by the provider (through the admin route,
 * which checks ADMIN_SECRET) or by the hourly cron when a confirmed booking is
 * more than BUSINESS.completionHours past its slot start. Completing is what
 * makes a booking reviewable and what posts a referral credit.
 *
 * Completion AND credit posting happen in one Postgres function
 * (`complete_booking`, migration 0003). The TS `creditEligibility` in
 * credit.ts remains the source of the business reasons and window constants,
 * but the database function is the AUTHORITY for the 12-month (client, origin)
 * cap: it checks and inserts under a transaction-scoped advisory lock. If the
 * function errors, nothing commits — including the status claim — so a retry
 * is safe. There is deliberately no pending-credit marker.
 *
 * Every read/write uses the service-role client; public RLS is never widened.
 */

import { BUSINESS } from "./config";
import type { Booking } from "./db/types";
import { getSupabaseAdminClient } from "./supabase/server";

const COMPLETION_MS = BUSINESS.completionHours * 60 * 60 * 1000;

interface CompletionRow {
  booking_id: string;
  status: string;
  completed_at: string | null;
  credit_posted: boolean;
  completed_now: boolean;
  reason: string;
}

function fail(error: { message: string } | null, fallback: string): void {
  if (error) throw new Error(error.message || fallback);
}

/**
 * One atomic call. Returns true only when this caller actually transitioned a
 * confirmed booking, so cron counts cannot double-report a concurrent sweep.
 */
async function completeOnce(bookingId: string, now: Date): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient().rpc("complete_booking", {
    p_booking_id: bookingId,
    p_completed_at: now.toISOString(),
  });
  fail(error, "The booking could not be completed");

  const row = (Array.isArray(data) ? data[0] : data) as CompletionRow | null;
  if (!row) throw new Error("The completion function returned no row");
  return row.completed_now === true;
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
  const expired = ((data ?? []) as Booking[]).filter((booking) => {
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
 * This is separate from completion's atomic cap guard.
 */
export async function voidCreditsForBooking(bookingId: string): Promise<number> {
  const { data, error } = await getSupabaseAdminClient()
    .from("referral_credits")
    .update({ voided: true })
    .eq("booking_id", bookingId)
    .eq("voided", false)
    .select();
  fail(error, "The booking's credits could not be voided");
  return ((data ?? []) as unknown[]).length;
}
