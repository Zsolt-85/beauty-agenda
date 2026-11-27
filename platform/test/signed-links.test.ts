import { afterEach, describe, expect, it, vi } from "vitest";
import {
  signClientToken,
  verifyClientToken,
  verifyClientTokenForPurpose,
} from "../src/lib/signed-links";

const CLIENT_ID = "11111111-2222-4333-8444-555555555555";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("signed client links", () => {
  it("verifies a signed token back to its original payload", () => {
    vi.stubEnv("LINK_SECRET", "unit-test-link-secret");
    const expiresAt = new Date("2030-01-02T03:04:05.000Z");
    const token = signClientToken(CLIENT_ID, "bookings", expiresAt);

    expect(token).toContain(".");
    expect(verifyClientToken(token)).toEqual({
      clientId: CLIENT_ID,
      purpose: "bookings",
      expiresAt,
    });
    expect(verifyClientTokenForPurpose(token, "bookings")).toEqual({
      clientId: CLIENT_ID,
      purpose: "bookings",
      expiresAt,
    });
  });

  it("returns null for a tampered token", () => {
    vi.stubEnv("LINK_SECRET", "unit-test-link-secret");
    const token = signClientToken(CLIENT_ID, "bookings", new Date("2030-01-02T03:04:05.000Z"));
    const payload = token.split(".")[0];
    const signature = token.split(".")[1];
    const flipped = payload!.slice(0, -1) + (payload!.endsWith("A") ? "B" : "A");

    expect(verifyClientToken(`${flipped}.${signature}`)).toBeNull();
    expect(verifyClientToken(`${token}-tampered`)).toBeNull();
    expect(verifyClientTokenForPurpose(`${flipped}.${signature}`, "bookings")).toBeNull();
  });

  it("returns null for an expired token", () => {
    vi.stubEnv("LINK_SECRET", "unit-test-link-secret");
    const token = signClientToken(CLIENT_ID, "bookings", new Date(Date.now() - 60_000));

    expect(verifyClientToken(token)).toBeNull();
    expect(verifyClientTokenForPurpose(token, "bookings")).toBeNull();
  });

  it("rejects a review-purpose token where /my expects a bookings purpose", () => {
    vi.stubEnv("LINK_SECRET", "unit-test-link-secret");
    const token = signClientToken(CLIENT_ID, "review", new Date("2030-01-02T03:04:05.000Z"));

    // The signature is valid, but consumers must not accept it as a bookings link.
    expect(verifyClientToken(token)?.purpose).toBe("review");
    expect(verifyClientTokenForPurpose(token, "bookings")).toBeNull();
    expect(verifyClientTokenForPurpose(token, "review")?.clientId).toBe(CLIENT_ID);
  });

  it("fails closed when LINK_SECRET is missing", () => {
    vi.stubEnv("LINK_SECRET", "");

    expect(() => signClientToken(CLIENT_ID, "bookings", new Date("2030-01-02T03:04:05.000Z"))).toThrow(
      /LINK_SECRET/,
    );
    expect(verifyClientToken("anything.signature")).toBeNull();
  });
});
