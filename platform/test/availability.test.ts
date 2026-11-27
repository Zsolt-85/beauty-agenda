import { describe, expect, it } from "vitest";
import type { AvailabilityException, AvailabilityRule, Booking } from "../src/lib/db/types";
import {
  BUSINESS_TIME_ZONE,
  generateSlots,
  isSlotBookable,
  type Slot,
} from "../src/lib/availability";

/** Monday 30 November 2026, 00:00 in the business time zone (EET, UTC+2). */
const MONDAY = new Date("2026-11-30T00:00:00+02:00");
/** Sunday 29 November 2026, midday in the business time zone. */
const SUNDAY = new Date("2026-11-29T12:00:00+02:00");
/** Before any slot on Monday. */
const BEFORE_ALL = new Date("2026-11-30T00:00:00+02:00");

const mondayRule: AvailabilityRule = {
  id: "rule-monday",
  profile_id: "profile-1",
  weekday: 1,
  start_time: "10:00",
  end_time: "12:00",
  slot_minutes: 50,
};

function wallTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function exception(
  overrides: Partial<AvailabilityException> = {},
): AvailabilityException {
  return {
    id: "exception-1",
    profile_id: "profile-1",
    date: "2026-11-30",
    start_time: "11:00",
    end_time: "12:00",
    reason: null,
    ...overrides,
  };
}

const booking: Booking = {
  id: "booking-1",
  client_id: "client-1",
  profile_id: "profile-1",
  service_id: "service-1",
  start_at: "2026-11-30T08:00:00.000Z",
  end_at: "2026-11-30T08:50:00.000Z",
  status: "confirmed",
  completed_at: null,
  created_at: "2026-11-27T10:00:00.000Z",
};

const slot: Slot = {
  start: "2026-11-30T08:00:00.000Z",
  end: "2026-11-30T08:50:00.000Z",
};

describe("generateSlots", () => {
  it("tiles a Monday rule into slots that fit its window", () => {
    const slots = generateSlots([mondayRule], [], MONDAY, 1, BEFORE_ALL);

    expect(slots).toEqual([
      { start: "2026-11-30T08:00:00.000Z", end: "2026-11-30T08:50:00.000Z" },
      { start: "2026-11-30T08:50:00.000Z", end: "2026-11-30T09:40:00.000Z" },
    ]);
    expect(slots.map((s) => wallTime(s.start))).toEqual(["10:00", "10:50"]);
  });

  it("excludes a candidate whose end would overrun the rule window", () => {
    const longSlots: AvailabilityRule = { ...mondayRule, slot_minutes: 70 };

    expect(generateSlots([longSlots], [], MONDAY, 1, BEFORE_ALL)).toEqual([
      { start: "2026-11-30T08:00:00.000Z", end: "2026-11-30T09:10:00.000Z" },
    ]);
  });

  it("returns no slots on a day with no matching rule", () => {
    expect(generateSlots([mondayRule], [], SUNDAY, 1, BEFORE_ALL)).toEqual([]);
  });

  it("removes slots that overlap a date exception window", () => {
    const slots = generateSlots(
      [mondayRule],
      [exception({ start_time: "11:00", end_time: "12:00" })],
      MONDAY,
      1,
      BEFORE_ALL,
    );

    expect(slots.map((s) => wallTime(s.start))).toEqual(["10:00"]);
  });

  it("removes slots overlapping an exception even when starts differ", () => {
    // 10:00–11:00 overlaps both 10:00–10:50 and 10:50–11:40, so neither
    // candidate survives; overlap is computed on intervals, not start times.
    const slots = generateSlots(
      [mondayRule],
      [exception({ start_time: "10:00", end_time: "11:00" })],
      MONDAY,
      1,
      BEFORE_ALL,
    );

    expect(slots).toEqual([]);
  });

  it("blocks the whole day when the exception has no window", () => {
    const slots = generateSlots(
      [mondayRule],
      [exception({ start_time: null, end_time: null, reason: "holiday" })],
      MONDAY,
      1,
      BEFORE_ALL,
    );

    expect(slots).toEqual([]);
  });

  it("ignores an exception on another date", () => {
    const slots = generateSlots(
      [mondayRule],
      [exception({ date: "2026-12-07" })],
      MONDAY,
      1,
      BEFORE_ALL,
    );

    expect(slots).toHaveLength(2);
  });

  it("drops slots that start before now and keeps one starting exactly now", () => {
    const now = new Date("2026-11-30T10:50:00+02:00");
    const slots = generateSlots([mondayRule], [], MONDAY, 1, now);

    expect(slots).toEqual([
      { start: "2026-11-30T08:50:00.000Z", end: "2026-11-30T09:40:00.000Z" },
    ]);
  });

  it("generates slots for each day in the requested range", () => {
    const tuesdayRule: AvailabilityRule = {
      ...mondayRule,
      id: "rule-tuesday",
      weekday: 2,
      start_time: "09:00",
      end_time: "10:00",
      slot_minutes: 60,
    };

    const slots = generateSlots(
      [mondayRule, tuesdayRule],
      [],
      MONDAY,
      2,
      BEFORE_ALL,
    );

    expect(slots.map((s) => wallTime(s.start))).toEqual([
      "10:00",
      "10:50",
      "09:00",
    ]);
  });

  it("does not emit the same start twice when rules overlap", () => {
    const duplicate: AvailabilityRule = { ...mondayRule, id: "rule-duplicate" };

    expect(
      generateSlots([mondayRule, duplicate], [], MONDAY, 1, BEFORE_ALL),
    ).toHaveLength(2);
  });

  it("accepts database time strings that include seconds", () => {
    const dbRule: AvailabilityRule = {
      ...mondayRule,
      start_time: "10:00:00",
      end_time: "12:00:00",
      slot_minutes: 60,
    };
    const dbException = exception({
      start_time: "10:00:00",
      end_time: "11:00:00",
    });

    expect(generateSlots([dbRule], [dbException], MONDAY, 1, BEFORE_ALL)).toEqual(
      [{ start: "2026-11-30T09:00:00.000Z", end: "2026-11-30T10:00:00.000Z" }],
    );
  });

  it("interprets rule times in the business zone across daylight saving", () => {
    // 6 July 2026 is a Monday; Romania is on EEST (UTC+3) then.
    const summerMonday = new Date("2026-07-06T00:00:00+03:00");
    const summerRule: AvailabilityRule = {
      ...mondayRule,
      start_time: "10:00",
      end_time: "11:00",
      slot_minutes: 60,
    };

    expect(generateSlots([summerRule], [], summerMonday, 1, new Date(0))).toEqual([
      { start: "2026-07-06T07:00:00.000Z", end: "2026-07-06T08:00:00.000Z" },
    ]);
  });
});

describe("isSlotBookable", () => {
  it("is false when a confirmed booking overlaps the slot at the same start", () => {
    expect(isSlotBookable(slot, [booking])).toBe(false);
  });

  it("is false when a completed booking overlaps the slot at the same start", () => {
    expect(
      isSlotBookable(slot, [{ ...booking, status: "completed" }]),
    ).toBe(false);
  });

  it("is false when a booking with a different start overlaps the slot", () => {
    expect(
      isSlotBookable(slot, [
        {
          ...booking,
          start_at: "2026-11-30T08:30:00.000Z",
          end_at: "2026-11-30T09:20:00.000Z",
        },
      ]),
    ).toBe(false);
  });

  it("is true when the only overlapping booking was cancelled", () => {
    expect(
      isSlotBookable(slot, [{ ...booking, status: "cancelled" }]),
    ).toBe(true);
    expect(
      isSlotBookable(slot, [
        {
          ...booking,
          status: "cancelled",
          start_at: "2026-11-30T08:30:00.000Z",
          end_at: "2026-11-30T09:20:00.000Z",
        },
      ]),
    ).toBe(true);
  });

  it("is true when no booking overlaps the slot", () => {
    expect(isSlotBookable(slot, [])).toBe(true);
    expect(
      isSlotBookable(slot, [
        {
          ...booking,
          start_at: "2026-11-30T09:00:00.000Z",
          end_at: "2026-11-30T09:50:00.000Z",
        },
      ]),
    ).toBe(true);
  });

  it("is true for a booking that only touches the slot boundary", () => {
    expect(
      isSlotBookable(slot, [
        { ...booking, end_at: "2026-11-30T08:00:00.000Z" },
      ]),
    ).toBe(true);
    expect(
      isSlotBookable(slot, [
        {
          ...booking,
          start_at: "2026-11-30T08:50:00.000Z",
          end_at: "2026-11-30T09:40:00.000Z",
        },
      ]),
    ).toBe(true);
  });

  it("compares instants, not string spellings", () => {
    expect(
      isSlotBookable(slot, [
        { ...booking, start_at: "2026-11-30T08:00:00+00:00" },
      ]),
    ).toBe(false);
  });
});
