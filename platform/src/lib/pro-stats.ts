/**
 * Provider-facing statistics. Pure functions over already-loaded rows so the
 * definitions can be tested without a database. No revenue or payment data
 * exists here by design.
 */

import type {
  AvailabilityException,
  AvailabilityRule,
  Booking,
  Client,
  ReferralCredit,
  Review,
} from "./db/types";

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 30;

export interface ProviderStatsInput {
  profileId: string;
  now: Date;
  bookings: Booking[];
  clients: Client[];
  reviews: Review[];
  credits: ReferralCredit[];
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
}

export interface ProviderStats {
  bookings: number;
  newClients: number;
  returningClients: number;
  cancellations: number;
  occupancyPercent: number;
  rating: number | null;
  crossBookings: number;
  creditsEarned: number;
}

function minutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function isInWindow(value: string, start: number, end: number): boolean {
  const at = new Date(value).getTime();
  return at >= start && at <= end;
}

function availableMinutes(input: ProviderStatsInput, start: number, end: number): number {
  const rules = input.rules.filter((rule) => rule.profile_id === input.profileId);
  if (rules.length === 0) return 0;

  let total = 0;
  const firstDay = new Date(start);
  firstDay.setUTCHours(0, 0, 0, 0);
  const lastDay = new Date(end);
  lastDay.setUTCHours(0, 0, 0, 0);

  for (let day = firstDay.getTime(); day <= lastDay.getTime(); day += DAY_MS) {
    const date = new Date(day);
    const weekday = date.getUTCDay();
    const isoDate = date.toISOString().slice(0, 10);
    for (const rule of rules.filter((row) => row.weekday === weekday)) {
      const ruleStart = minutes(rule.start_time);
      const ruleEnd = minutes(rule.end_time);
      let open = ruleEnd - ruleStart;
      for (const exception of input.exceptions) {
        if (
          exception.profile_id !== input.profileId ||
          exception.date !== isoDate ||
          exception.start_time === null ||
          exception.end_time === null
        ) {
          if (
            exception.profile_id === input.profileId &&
            exception.date === isoDate &&
            exception.start_time === null &&
            exception.end_time === null
          ) {
            open = 0;
          }
          continue;
        }
        const blockedStart = Math.max(ruleStart, minutes(exception.start_time));
        const blockedEnd = Math.min(ruleEnd, minutes(exception.end_time));
        if (blockedEnd > blockedStart) open -= blockedEnd - blockedStart;
      }
      total += Math.max(0, open);
    }
  }
  return total;
}

export function computeProviderStats(input: ProviderStatsInput): ProviderStats {
  const end = input.now.getTime();
  const start = end - WINDOW_DAYS * DAY_MS;
  const own = input.bookings.filter((row) => row.profile_id === input.profileId);
  const inWindow = own.filter((row) => isInWindow(row.start_at, start, end));
  const live = inWindow.filter((row) => row.status !== "cancelled");

  const firstByClient = new Map<string, number>();
  for (const row of [...own].sort((a, b) => a.start_at.localeCompare(b.start_at))) {
    if (!firstByClient.has(row.client_id)) {
      firstByClient.set(row.client_id, new Date(row.start_at).getTime());
    }
  }
  const inWindowByClient = new Map<string, number>();
  for (const row of inWindow) {
    inWindowByClient.set(row.client_id, (inWindowByClient.get(row.client_id) ?? 0) + 1);
  }
  let newClients = 0;
  let returningClients = 0;
  for (const [clientId, count] of inWindowByClient) {
    const first = firstByClient.get(clientId) ?? Number.POSITIVE_INFINITY;
    if (first >= start && count === 1) newClients += 1;
    else returningClients += 1;
  }

  const bookedMinutes = live.reduce(
    (sum, row) => sum + (new Date(row.end_at).getTime() - new Date(row.start_at).getTime()) / 60000,
    0,
  );
  const available = availableMinutes(input, start, end);
  const occupancyPercent = available === 0 ? 0 : Math.min(100, Math.round((bookedMinutes / available) * 100));

  const ownReviews = input.reviews.filter((row) => row.profile_id === input.profileId);
  const rating =
    ownReviews.length === 0
      ? null
      : Math.round((ownReviews.reduce((sum, row) => sum + row.rating, 0) / ownReviews.length) * 10) / 10;

  const originByClient = new Map(input.clients.map((row) => [row.id, row.origin_profile_id]));
  const crossClients = new Set(
    input.bookings
      .filter(
        (row) =>
          row.status === "completed" &&
          row.profile_id !== input.profileId &&
          isInWindow(row.start_at, start, end) &&
          originByClient.get(row.client_id) === input.profileId,
      )
      .map((row) => row.client_id),
  );

  return {
    bookings: live.length,
    newClients,
    returningClients,
    cancellations: inWindow.filter((row) => row.status === "cancelled").length,
    occupancyPercent,
    rating,
    crossBookings: crossClients.size,
    creditsEarned: input.credits.filter(
      (row) =>
        row.origin_profile_id === input.profileId &&
        !row.voided &&
        isInWindow(row.created_at, start, end),
    ).length,
  };
}
