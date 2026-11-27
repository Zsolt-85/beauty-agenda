import { describe, expect, it } from "vitest";
import type { Booking, Review } from "../src/lib/db/types";
import { reviewEligibility } from "../src/lib/reviews";

const booking: Booking = {
  id: "booking-1",
  client_id: "client-1",
  profile_id: "profile-1",
  service_id: "service-1",
  start_at: "2026-11-30T08:00:00.000Z",
  end_at: "2026-11-30T08:50:00.000Z",
  status: "completed",
  completed_at: "2026-11-30T09:00:00.000Z",
  created_at: "2026-11-27T10:00:00.000Z",
};

function review(overrides: Partial<Review> = {}): Review {
  return {
    id: "review-1",
    booking_id: "booking-1",
    client_id: "client-1",
    profile_id: "profile-1",
    rating: 5,
    text: null,
    created_at: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("reviewEligibility", () => {
  it("allows the booking client to review a completed booking", () => {
    const result = reviewEligibility(
      { ...booking, status: "completed" },
      "client-1",
      [],
    );

    expect(result.eligible).toBe(true);
    expect(result.reason.length).toBeGreaterThan(0);
  });

  it("rejects a confirmed booking", () => {
    const result = reviewEligibility(
      { ...booking, status: "confirmed", completed_at: null },
      "client-1",
      [],
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects a cancelled booking", () => {
    const result = reviewEligibility(
      { ...booking, status: "cancelled", completed_at: null },
      "client-1",
      [],
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects a second review for the same booking", () => {
    const result = reviewEligibility(booking, "client-1", [review()]);

    expect(result.eligible).toBe(false);
  });

  it("rejects a reviewer who is not the booking client", () => {
    const result = reviewEligibility(booking, "other-client", []);

    expect(result.eligible).toBe(false);
  });

  it("ignores reviews of other bookings", () => {
    const result = reviewEligibility(booking, "client-1", [
      review({ id: "review-2", booking_id: "booking-2", client_id: "client-2" }),
    ]);

    expect(result.eligible).toBe(true);
  });

  it("explains every ineligible result", () => {
    const rejected = [
      reviewEligibility({ ...booking, status: "confirmed" }, "client-1", []),
      reviewEligibility({ ...booking, status: "cancelled" }, "client-1", []),
      reviewEligibility(booking, "client-1", [review()]),
      reviewEligibility(booking, "other-client", []),
    ];

    for (const result of rejected) {
      expect(result.eligible).toBe(false);
      expect(result.reason.trim().length).toBeGreaterThan(0);
    }
  });
});
