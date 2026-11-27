import { describe, expect, it } from "vitest";
import { creditEligibility, crossBookingRate } from "../src/lib/credit";

const DAY_MS = 24 * 60 * 60 * 1000;
const COMPLETED_AT = new Date("2026-11-27T12:00:00.000Z");

interface CreditInput {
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

function input(overrides: Partial<CreditInput> = {}): CreditInput {
  return {
    clientId: "client-1",
    originProfileId: "origin-profile",
    bookedProfileId: "other-profile",
    completedAt: COMPLETED_AT,
    priorCredits: [],
    clientAttributedAt: new Date(COMPLETED_AT.getTime() - 7 * DAY_MS),
    ...overrides,
  };
}

function priorCredit(overrides: Partial<CreditInput["priorCredits"][number]> = {}) {
  return {
    originProfileId: "origin-profile",
    createdAt: new Date("2026-06-27T12:00:00.000Z"),
    voided: false,
    ...overrides,
  };
}

describe("creditEligibility", () => {
  it("grants a cross-booking credit when the attribution window is open", () => {
    const result = creditEligibility(input());

    expect(result.eligible).toBe(true);
    expect(result.reason).toContain("$5");
  });

  it("rejects a booking with the origin profile itself", () => {
    const result = creditEligibility(
      input({ bookedProfileId: "origin-profile" }),
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects a booking that has not completed", () => {
    const result = creditEligibility(input({ completedAt: null }));

    expect(result.eligible).toBe(false);
  });

  it("rejects an invalid completion date", () => {
    const result = creditEligibility(
      input({ completedAt: new Date("not-a-date") }),
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects an invalid attribution date", () => {
    const result = creditEligibility(
      input({ clientAttributedAt: new Date("not-a-date") }),
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects completion outside the 30-day attribution window", () => {
    const result = creditEligibility(
      input({
        clientAttributedAt: new Date(COMPLETED_AT.getTime() - 31 * DAY_MS),
      }),
    );

    expect(result.eligible).toBe(false);
  });

  it("accepts completion exactly on the 30th day after attribution", () => {
    const result = creditEligibility(
      input({
        clientAttributedAt: new Date(COMPLETED_AT.getTime() - 30 * DAY_MS),
      }),
    );

    expect(result.eligible).toBe(true);
  });

  it("rejects completion before attribution", () => {
    const result = creditEligibility(
      input({
        clientAttributedAt: new Date(COMPLETED_AT.getTime() + DAY_MS),
      }),
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects a client with no attribution", () => {
    const result = creditEligibility(input({ clientAttributedAt: null }));

    expect(result.eligible).toBe(false);
  });

  it("rejects a second credit for the same origin inside 12 months", () => {
    const result = creditEligibility(
      input({ priorCredits: [priorCredit()] }),
    );

    expect(result.eligible).toBe(false);
  });

  it("rejects a prior credit exactly 12 months old", () => {
    const result = creditEligibility(
      input({
        priorCredits: [
          priorCredit({ createdAt: new Date("2025-11-27T12:00:00.000Z") }),
        ],
      }),
    );

    expect(result.eligible).toBe(false);
  });

  it("allows a new credit once the prior one is older than 12 months", () => {
    const result = creditEligibility(
      input({
        priorCredits: [
          priorCredit({ createdAt: new Date("2024-11-27T12:00:00.000Z") }),
        ],
      }),
    );

    expect(result.eligible).toBe(true);
  });

  it("ignores voided credits", () => {
    const result = creditEligibility(
      input({ priorCredits: [priorCredit({ voided: true })] }),
    );

    expect(result.eligible).toBe(true);
  });

  it("ignores a credit issued by a different origin", () => {
    const result = creditEligibility(
      input({
        priorCredits: [priorCredit({ originProfileId: "another-origin" })],
      }),
    );

    expect(result.eligible).toBe(true);
  });

  it("ignores a ledger entry with an invalid creation date", () => {
    const result = creditEligibility(
      input({
        priorCredits: [priorCredit({ createdAt: new Date("not-a-date") })],
      }),
    );

    expect(result.eligible).toBe(true);
  });

  it("counts a prior credit stamped at the same completion instant (one cron sweep)", () => {
    // Migration 0003 stamps each credited row with p_completed_at, and the cap
    // predicate uses created_at <= p_completed_at. The TS window must use the
    // same inclusive upper bound or it would disagree with the authority.
    const result = creditEligibility(
      input({ priorCredits: [priorCredit({ createdAt: COMPLETED_AT })] }),
    );

    expect(result.eligible).toBe(false);
  });

  it("ignores a ledger entry dated after this completion", () => {
    const result = creditEligibility(
      input({
        priorCredits: [
          priorCredit({ createdAt: new Date("2026-12-01T12:00:00.000Z") }),
        ],
      }),
    );

    expect(result.eligible).toBe(true);
  });

  it("explains every ineligible result", () => {
    const rejected = [
      input({ bookedProfileId: "origin-profile" }),
      input({ completedAt: null }),
      input({
        clientAttributedAt: new Date(COMPLETED_AT.getTime() - 31 * DAY_MS),
      }),
      input({ priorCredits: [priorCredit()] }),
    ];

    for (const value of rejected) {
      const result = creditEligibility(value);
      expect(result.eligible).toBe(false);
      expect(result.reason.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("crossBookingRate", () => {
  it("returns 0 when there are no clients", () => {
    expect(crossBookingRate([])).toBe(0);
  });

  it("returns 1 when every client used at least two distinct providers", () => {
    expect(
      crossBookingRate([
        { id: "client-1", providerIds: ["a", "b"] },
        { id: "client-2", providerIds: ["b", "c", "d"] },
      ]),
    ).toBe(1);
  });

  it("does not count repeat bookings with the same provider", () => {
    expect(
      crossBookingRate([{ id: "client-1", providerIds: ["a", "a", "a"] }]),
    ).toBe(0);
  });

  it("returns the fraction of cross-booking clients", () => {
    expect(
      crossBookingRate([
        { id: "client-1", providerIds: ["a", "b"] },
        { id: "client-2", providerIds: ["a"] },
        { id: "client-3", providerIds: [] },
        { id: "client-4", providerIds: ["a", "a", "c"] },
      ]),
    ).toBe(0.5);
  });
});
