/**
 * Phone identity.
 *
 * The marketplace is Romania-only in v1, so a phone is either a local mobile
 * (`07xxxxxxxx`) or the same number written with the country code. Everything
 * else is rejected rather than stored in a half-normalized form.
 */

const LOCAL_MOBILE = /^07\d{8}$/;
const INTERNATIONAL_MOBILE = /^\+407\d{8}$/;
const INTERNATIONAL_PREFIX_MOBILE = /^00407\d{8}$/;

/**
 * Normalize a Romanian mobile number to E.164 (`+407xxxxxxxx`).
 *
 * Spaces, dashes, dots and parentheses are ignored. Returns `null` for
 * anything that is not a Romanian mobile number, so callers can reject the
 * input instead of persisting an ambiguous identity.
 */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s\-.()]/g, "");

  if (LOCAL_MOBILE.test(compact)) {
    return `+4${compact}`;
  }

  if (INTERNATIONAL_MOBILE.test(compact)) {
    return compact;
  }

  if (INTERNATIONAL_PREFIX_MOBILE.test(compact)) {
    return `+${compact.slice(2)}`;
  }

  return null;
}
