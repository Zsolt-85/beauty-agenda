/**
 * Referral credit rules.
 *
 * A credit is a discount on a future operating fee, never a payment or a
 * cash-out. It is earned once per (client, origin) pair per 12 months when a
 * client referred by one provider completes a booking with a different one.
 */

import { BUSINESS } from "./config";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface EligibilityResult {
  eligible: boolean;
  reason: string;
}

export interface CreditEligibilityInput {
  clientId: string;
  originProfileId: string;
  bookedProfileId: string;
  completedAt: Date | null;
  priorCredits: Array<{
    originProfileId: string;
    createdAt: Date;
    voided: boolean;
  }>;
  clientAttributedAt: Date | null;
}

export interface CrossBookingClient {
  id: string;
  providerIds: string[];
}

/** Calendar months, clamped so end-of-month dates do not roll over. */
function monthsBefore(instant: Date, months: number): Date {
  const cutoff = new Date(instant.getTime());
  const day = cutoff.getUTCDate();

  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0),
  ).getUTCDate();
  cutoff.setUTCDate(Math.min(day, lastDay));

  return cutoff;
}

export function creditEligibility(
  input: CreditEligibilityInput,
): EligibilityResult {
  const { completedAt, clientAttributedAt } = input;

  if (input.bookedProfileId === input.originProfileId) {
    return {
      eligible: false,
      reason: "A credit requires a cross-booking with a different provider.",
    };
  }

  if (completedAt === null || Number.isNaN(completedAt.getTime())) {
    return {
      eligible: false,
      reason: "The booking is not completed, so no credit is due.",
    };
  }

  if (clientAttributedAt === null || Number.isNaN(clientAttributedAt.getTime())) {
    return {
      eligible: false,
      reason: "The client has no origin attribution, so no credit is due.",
    };
  }

  const attributedMs = clientAttributedAt.getTime();
  const completedMs = completedAt.getTime();
  if (attributedMs > completedMs) {
    return {
      eligible: false,
      reason: "The booking completed before the client was attributed.",
    };
  }
  if (completedMs - attributedMs > BUSINESS.attributionDays * DAY_MS) {
    return {
      eligible: false,
      reason: `The booking completed outside the ${BUSINESS.attributionDays}-day attribution window.`,
    };
  }

  const pairCutoff = monthsBefore(completedAt, BUSINESS.creditPairMonths);
  const alreadyCredited = input.priorCredits.some((credit) => {
    if (credit.voided || credit.originProfileId !== input.originProfileId) {
      return false;
    }
    const createdMs = credit.createdAt.getTime();
    if (Number.isNaN(createdMs)) return false;

    // Inclusive upper bound: the authoritative RPC (0003) stamps each credit
    // with p_completed_at and checks created_at <= p_completed_at, so two
    // cross-bookings in one cron sweep see each other's credit.
    return createdMs >= pairCutoff.getTime() && createdMs <= completedMs;
  });
  if (alreadyCredited) {
    return {
      eligible: false,
      reason: `A $${BUSINESS.creditUsd} credit for this origin was already issued within the last ${BUSINESS.creditPairMonths} months.`,
    };
  }

  return {
    eligible: true,
    reason: `Eligible for a $${BUSINESS.creditUsd} cross-booking credit.`,
  };
}

/** Fraction of clients who used at least two distinct providers (0 when empty). */
export function crossBookingRate(clients: CrossBookingClient[]): number {
  if (clients.length === 0) return 0;

  const crossBookers = clients.filter(
    (client) => new Set(client.providerIds).size >= 2,
  ).length;

  return crossBookers / clients.length;
}
