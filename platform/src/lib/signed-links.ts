/**
 * Signed links for clients who have no account (v1).
 *
 * A token is `<base64url payload>.<base64url HMAC-SHA256>` where the payload is
 * `{ clientId, purpose, expiresAt }`. The secret is read only from the server
 * environment (`LINK_SECRET`); never import this module from a client component
 * and never prefix the secret with NEXT_PUBLIC_.
 *
 * Consumers must check `purpose` themselves ("bookings" for /my and the booking
 * API, "review" for the review flow) — a valid signature alone is not enough.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export type ClientTokenPurpose = "bookings" | "review";

export interface ClientTokenPayload {
  clientId: string;
  purpose: string;
  expiresAt: Date;
}

const PURPOSES: readonly string[] = ["bookings", "review"];

function linkSecret(): string | null {
  const secret = process.env.LINK_SECRET;
  return typeof secret === "string" && secret.length > 0 ? secret : null;
}

function mac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Sign a client link. Throws on bad input or a missing server secret. */
export function signClientToken(
  clientId: string,
  purpose: ClientTokenPurpose,
  expiresAt: Date,
): string {
  const secret = linkSecret();
  if (!secret) {
    throw new Error("Missing LINK_SECRET. Signed client links cannot be issued.");
  }
  if (typeof clientId !== "string" || clientId.length === 0) {
    throw new Error("A clientId is required to sign a link");
  }
  if (!PURPOSES.includes(purpose)) {
    throw new Error(`Unknown client token purpose: ${String(purpose)}`);
  }
  if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime())) {
    throw new Error("expiresAt must be a valid Date");
  }

  const payload = Buffer.from(
    JSON.stringify({ clientId, purpose, expiresAt: expiresAt.toISOString() }),
  ).toString("base64url");

  return `${payload}.${mac(payload, secret)}`;
}

/**
 * Verify the signature, expiry and payload shape. Returns `null` for anything
 * malformed, tampered with or expired. Purpose checks belong to the consumer.
 */
export function verifyClientToken(token: string): ClientTokenPayload | null {
  const secret = linkSecret();
  if (!secret || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  try {
    const expected = Buffer.from(mac(payload, secret), "base64url");
    const actual = Buffer.from(signature, "base64url");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      return null;
    }

    const parsed: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (typeof parsed !== "object" || parsed === null) return null;

    const { clientId, purpose, expiresAt } = parsed as Record<string, unknown>;
    if (typeof clientId !== "string" || clientId.length === 0) return null;
    if (typeof purpose !== "string" || !PURPOSES.includes(purpose)) return null;
    if (typeof expiresAt !== "string") return null;

    const expires = new Date(expiresAt);
    if (Number.isNaN(expires.getTime()) || expires.getTime() <= Date.now()) {
      return null;
    }

    return { clientId, purpose, expiresAt: expires };
  } catch {
    return null;
  }
}

/**
 * Verify a link *and* its purpose in one step. Consumers use this so a valid
 * signature for one flow can never authorize another (`/my` accepts only
 * "bookings"; the review flow accepts only "review").
 */
export function verifyClientTokenForPurpose(
  token: string,
  expected: ClientTokenPurpose,
): ClientTokenPayload | null {
  const claims = verifyClientToken(token);
  return claims && claims.purpose === expected ? claims : null;
}

export interface ProviderTokenPayload {
  profileId: string;
  purpose: "provider";
  expiresAt: Date;
}

/**
 * Passwordless access to the Pro desk. Carries a profile id, never a client id.
 * The secret and HMAC are the same as client links; the payload shape and
 * purpose keep the two flows separate.
 */
export function signProviderToken(profileId: string, expiresAt: Date): string {
  const secret = linkSecret();
  if (!secret) throw new Error("Missing LINK_SECRET. Provider links cannot be issued.");
  if (typeof profileId !== "string" || profileId.length === 0) {
    throw new Error("A profileId is required to sign a provider link");
  }
  if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime())) {
    throw new Error("expiresAt must be a valid Date");
  }

  const payload = Buffer.from(
    JSON.stringify({ profileId, purpose: "provider", expiresAt: expiresAt.toISOString() }),
  ).toString("base64url");
  return `${payload}.${mac(payload, secret)}`;
}

/** Rejects client links and tampered/expired tokens before the desk sees them. */
export function verifyProviderToken(token: string): ProviderTokenPayload | null {
  const secret = linkSecret();
  if (!secret || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, signature] = parts;

  try {
    const expected = Buffer.from(mac(payload, secret), "base64url");
    const actual = Buffer.from(signature, "base64url");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      return null;
    }

    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { profileId, purpose, expiresAt } = parsed as Record<string, unknown>;
    if (typeof profileId !== "string" || profileId.length === 0) return null;
    if (purpose !== "provider" || typeof expiresAt !== "string") return null;

    const expires = new Date(expiresAt);
    if (Number.isNaN(expires.getTime()) || expires.getTime() <= Date.now()) return null;
    return { profileId, purpose: "provider", expiresAt: expires };
  } catch {
    return null;
  }
}
