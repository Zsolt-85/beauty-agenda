import type { Locale } from "@/lib/i18n/messages";

/**
 * The only way to build an internal navigation href. Language links on a
 * signed route keep every parameter passed by that route, so switching locale
 * on `/my` or `/review/[token]` cannot silently drop state.
 */
export function localeHref(
  path: string,
  locale: Locale,
  params: Record<string, string> = {},
): string {
  const query = new URLSearchParams(params);
  query.set("locale", locale);
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${query.toString()}`;
}

/**
 * Public tabs may carry only the safe catalog filters. A signed token or a
 * booking id must never travel into a public URL, even when the header knows
 * about it (e.g. while rendering `/my` or `/review/[token]`).
 */
const PUBLIC_NAV_KEYS = ["category", "city"] as const;

/**
 * The "Bookings" tab is the only tab allowed to carry a signed token. Routes
 * that hold a purpose-specific token in the path pass an explicit replacement
 * here instead of forwarding the path token.
 */
const SIGNED_NAV_KEYS = ["token"] as const;

function pick(
  params: Record<string, string>,
  keys: readonly string[],
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).filter(([key]) => keys.includes(key)),
  );
}

export function publicNavParams(
  params: Record<string, string>,
): Record<string, string> {
  return pick(params, PUBLIC_NAV_KEYS);
}

export function signedNavParams(
  params: Record<string, string>,
): Record<string, string> {
  return pick(params, SIGNED_NAV_KEYS);
}
