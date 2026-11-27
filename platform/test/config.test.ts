import { describe, expect, it } from "vitest";
import { BUSINESS } from "../src/lib/config";

describe("BUSINESS", () => {
  it("pins the published fee and marketplace rules", () => {
    expect(BUSINESS).toEqual({
      feeMonthlyUsd: 20,
      trialDays: 30,
      creditUsd: 5,
      attributionDays: 30,
      creditPairMonths: 12,
      completionHours: 24,
    });
  });
});
