import { describe, expect, it } from "vitest";
import { computeProviderStats, type ProviderStatsInput } from "../src/lib/pro-stats";
import type {
  AvailabilityException,
  AvailabilityRule,
  Booking,
  Client,
  ReferralCredit,
  Review,
} from "../src/lib/db/types";

const PROFILE = "a0000000-0000-4000-8000-000000000001";
const OTHER = "a0000000-0000-4000-8000-000000000002";
const NOW = new Date("2026-12-19T12:00:00.000Z");

function client(id: string, origin: string | null = null): Client {
  return {
    id,
    phone_e164: `+40770${id.padStart(6, "0")}`,
    email: null,
    locale: "ro",
    origin_profile_id: origin,
    attributed_at: null,
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

function booking(
  id: string,
  clientId: string,
  start: string,
  profileId = PROFILE,
  status: Booking["status"] = "confirmed",
): Booking {
  return {
    id,
    client_id: clientId,
    profile_id: profileId,
    service_id: "s1",
    start_at: start,
    end_at: new Date(new Date(start).getTime() + 60 * 60 * 1000).toISOString(),
    status,
    completed_at: status === "completed" ? start : null,
    created_at: start,
  };
}

function input(overrides: Partial<ProviderStatsInput> = {}): ProviderStatsInput {
  return {
    profileId: PROFILE,
    now: NOW,
    bookings: [],
    clients: [],
    reviews: [],
    credits: [],
    rules: [],
    exceptions: [],
    ...overrides,
  };
}

describe("provider statistics", () => {
  it("separates first-time and returning clients", () => {
    const result = computeProviderStats(
      input({
        clients: [client("a"), client("b"), client("c")],
        bookings: [
          booking("b1", "a", "2026-12-05T10:00:00.000Z"),
          booking("b2", "b", "2026-11-01T10:00:00.000Z"),
          booking("b3", "b", "2026-12-06T10:00:00.000Z"),
          booking("b4", "c", "2026-12-07T10:00:00.000Z"),
          booking("b5", "c", "2026-12-08T10:00:00.000Z"),
        ],
      }),
    );
    expect(result.newClients).toBe(1);
    expect(result.returningClients).toBe(2);
  });

  it("excludes cancellations from bookings and occupancy and subtracts exceptions", () => {
    const rule: AvailabilityRule = {
      id: "r1",
      profile_id: PROFILE,
      weekday: 1,
      start_time: "10:00",
      end_time: "12:00",
      slot_minutes: 60,
    };
    const exception: AvailabilityException = {
      id: "e1",
      profile_id: PROFILE,
      date: "2026-12-14",
      start_time: null,
      end_time: null,
      reason: "Closed",
    };
    const result = computeProviderStats(
      input({
        rules: [rule],
        exceptions: [exception],
        bookings: [
          booking("b1", "a", "2026-12-07T10:00:00.000Z"),
          booking("b2", "b", "2026-12-14T10:00:00.000Z", PROFILE, "cancelled"),
        ],
      }),
    );
    expect(result.bookings).toBe(1);
    expect(result.cancellations).toBe(1);
    // Four Mondays in the window, one blocked: 360 available minutes, 60 booked.
    expect(result.occupancyPercent).toBe(17);
  });

  it("averages only this provider's reviews", () => {
    const reviews: Review[] = [
      { id: "rv1", booking_id: "b1", client_id: "a", profile_id: PROFILE, rating: 5, text: null, created_at: "2026-12-01T00:00:00.000Z" },
      { id: "rv2", booking_id: "b2", client_id: "b", profile_id: OTHER, rating: 1, text: null, created_at: "2026-12-01T00:00:00.000Z" },
    ];
    expect(computeProviderStats(input({ reviews })).rating).toBe(5);
  });

  it("counts cross-bookings and active credits earned by this provider", () => {
    const credits: ReferralCredit[] = [
      { id: "c1", client_id: "a", origin_profile_id: PROFILE, booked_profile_id: OTHER, booking_id: "b2", amount_usd: 5, created_at: "2026-12-10T00:00:00.000Z", voided: false },
      { id: "c2", client_id: "b", origin_profile_id: PROFILE, booked_profile_id: OTHER, booking_id: "b3", amount_usd: 5, created_at: "2026-12-11T00:00:00.000Z", voided: true },
    ];
    const result = computeProviderStats(
      input({
        clients: [client("a", PROFILE)],
        credits,
        bookings: [
          booking("b1", "a", "2026-12-02T10:00:00.000Z", PROFILE),
          booking("b2", "a", "2026-12-10T10:00:00.000Z", OTHER, "completed"),
          booking("b3", "b", "2026-12-11T10:00:00.000Z", OTHER, "completed"),
        ],
      }),
    );
    expect(result.crossBookings).toBe(1);
    expect(result.creditsEarned).toBe(1);
  });

  it("returns zero occupancy when no availability is published", () => {
    expect(computeProviderStats(input()).occupancyPercent).toBe(0);
  });
});
