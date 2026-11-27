/**
 * Availability rules.
 *
 * Rules and exceptions are stored as database rows: weekday numbers and local
 * wall-clock times. Slots are returned as ISO instants so callers can compare
 * them directly with `Booking.start_at` values.
 */

import type {
  AvailabilityException,
  AvailabilityRule,
  Booking,
} from "./db/types";

export type Slot = { start: string; end: string };

/** Wall-clock times in rules and exceptions are in the provider's business zone. */
export const BUSINESS_TIME_ZONE = "Europe/Bucharest";

const DAY_MS = 24 * 60 * 60 * 1000;

const WALL_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUSINESS_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

interface WallParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function wallPartsAt(instant: Date): WallParts {
  const parts = WALL_PARTS.formatToParts(instant);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
  };
}

function asUtc(parts: WallParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
  );
}

/** Convert a business-zone wall time (minute of day) to a UTC instant. */
function wallToInstant(
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
): Date {
  const wallAsUtc = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  const offset = asUtc(wallPartsAt(new Date(wallAsUtc))) - wallAsUtc;
  const instant = new Date(wallAsUtc - offset);
  // Across a DST boundary the offset at the guess can differ from the offset
  // at the result, so verify the result and correct it once.
  const correction = asUtc(wallPartsAt(instant)) - wallAsUtc;

  return correction === 0 ? instant : new Date(instant.getTime() - correction);
}

function parseTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;

  return hour * 60 + minute;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isBlocked(
  start: Date,
  end: Date,
  dayExceptions: AvailabilityException[],
  year: number,
  month: number,
  day: number,
): boolean {
  for (const item of dayExceptions) {
    // Both times null means the whole day is blocked.
    if (item.start_time === null || item.end_time === null) return true;

    const windowStartMinute = parseTime(item.start_time);
    const windowEndMinute = parseTime(item.end_time);
    if (windowStartMinute === null || windowEndMinute === null) continue;

    const windowStart = wallToInstant(
      year,
      month,
      day,
      windowStartMinute,
    ).getTime();
    const windowEnd = wallToInstant(year, month, day, windowEndMinute).getTime();

    if (start.getTime() < windowEnd && end.getTime() > windowStart) {
      return true;
    }
  }

  return false;
}

/**
 * Expand recurring rules over `days` calendar days starting from `from`,
 * subtract date exceptions and drop slots that start before `now`.
 */
export function generateSlots(
  rules: AvailabilityRule[],
  exceptions: AvailabilityException[],
  from: Date,
  days: number,
  now: Date,
): Slot[] {
  const slots = new Map<string, Slot>();
  const first = wallPartsAt(from);
  const firstDay = Date.UTC(first.year, first.month - 1, first.day);
  const nowMs = now.getTime();

  for (let index = 0; index < days; index += 1) {
    const day = new Date(firstDay + index * DAY_MS);
    const year = day.getUTCFullYear();
    const month = day.getUTCMonth() + 1;
    const date = day.getUTCDate();
    const weekday = day.getUTCDay();
    const dateKey = `${year}-${pad(month)}-${pad(date)}`;
    const dayExceptions = exceptions.filter((item) => item.date === dateKey);

    for (const rule of rules) {
      if (rule.weekday !== weekday) continue;

      const startMinute = parseTime(rule.start_time);
      const endMinute = parseTime(rule.end_time);
      const step = rule.slot_minutes;
      if (
        startMinute === null ||
        endMinute === null ||
        !Number.isFinite(step) ||
        step <= 0
      ) {
        continue;
      }

      // A slot must fit entirely inside the rule window; a trailing candidate
      // that would run past `end_time` is not offered.
      for (
        let minute = startMinute;
        minute + step <= endMinute;
        minute += step
      ) {
        const start = wallToInstant(year, month, date, minute);
        if (start.getTime() < nowMs) continue;

        const end = wallToInstant(year, month, date, minute + step);
        if (isBlocked(start, end, dayExceptions, year, month, date)) continue;

        const isoStart = start.toISOString();
        if (!slots.has(isoStart)) {
          slots.set(isoStart, { start: isoStart, end: end.toISOString() });
        }
      }
    }
  }

  return [...slots.values()].sort((a, b) => a.start.localeCompare(b.start));
}

/** A slot is free unless a live booking overlaps it in time. */
export function isSlotBookable(slot: Slot, bookings: Booking[]): boolean {
  const slotStart = Date.parse(slot.start);
  const slotEnd = Date.parse(slot.end);

  return !bookings.some((booking) => {
    if (booking.status === "cancelled") return false;

    return (
      slotStart < Date.parse(booking.end_at) &&
      slotEnd > Date.parse(booking.start_at)
    );
  });
}
