import type { Locale } from "@/lib/i18n/messages";

/**
 * The only way to build an internal navigation href. Every parameter —
 * including signed tokens — travels with the chosen locale, so language
 * switches and cross-screen links cannot silently drop state.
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
