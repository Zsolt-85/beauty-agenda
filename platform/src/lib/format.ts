import { BUSINESS_TIME_ZONE } from "./availability";
import type { Locale } from "./i18n/messages";

const LOCALE_TAGS: Record<Locale, string> = {
  ro: "ro-RO",
  hu: "hu-HU",
  en: "en-GB",
};

const DEFAULT_OPTIONS: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

const DAY_KEY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Stable business-zone `YYYY-MM-DD` key for grouping slots; never displayed. */
export function businessDayKey(date: Date | string): string {
  return DAY_KEY_FORMAT.format(typeof date === "string" ? new Date(date) : date);
}

/** One localised date/time formatter for every surface. */
export function formatDateTime(
  date: Date | string,
  locale: Locale,
  options?: Intl.DateTimeFormatOptions,
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    timeZone: BUSINESS_TIME_ZONE,
    ...(options ?? DEFAULT_OPTIONS),
  }).format(value);
}
