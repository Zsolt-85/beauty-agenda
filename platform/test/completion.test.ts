import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Booking, Client, ReferralCredit } from "../src/lib/db/types";

const NOW = new Date("2026-12-01T12:00:00.000Z");
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

interface Store {
  bookings: Booking[];
  clients: Client[];
  credits: ReferralCredit[];
}

interface RpcResult {
  booking_id: string;
  status: string;
  completed_at: string | null;
  credit_posted: boolean;
  completed_now: boolean;
  reason: string;
}

const harness = vi.hoisted(() => ({
  client: null as unknown,
  failNext: false,
  rpcCalls: 0,
}));

vi.mock("../src/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => harness.client,
}));

function monthsBefore(instantMs: number, months: number): number {
  const date = new Date(instantMs);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date.getTime();
}

/**
 * In-memory mirror of migration 0003's complete_booking function. It stages
 * every mutation and only applies them on success, so an injected failure
 * leaves the booking confirmed — exactly like a rolled-back SQL transaction.
 */
function completeRpc(store: Store, args: Record<string, unknown>): RpcResult[] {
  const id = String(args.p_booking_id);
  const completedAt = String(args.p_completed_at);
  const booking = store.bookings.find((row) => row.id === id);
  if (!booking) {
    return [
      {
        booking_id: id,
        status: "missing",
        completed_at: null,
        credit_posted: false,
        completed_now: false,
        reason: "booking not found",
      },
    ];
  }
  if (booking.status !== "confirmed") {
    return [
      {
        booking_id: id,
        status: booking.status,
        completed_at: booking.completed_at,
        credit_posted: false,
        completed_now: false,
        reason: "not confirmed",
      },
    ];
  }

  const completedMs = Date.parse(completedAt);
  const clientRow = store.clients.find((row) => row.id === booking.client_id);
  let credit: ReferralCredit | null = null;
  if (
    clientRow?.origin_profile_id &&
    booking.profile_id !== clientRow.origin_profile_id &&
    clientRow.attributed_at
  ) {
    const attributedMs = Date.parse(clientRow.attributed_at);
    const eligible =
      attributedMs <= completedMs && completedMs <= attributedMs + 30 * DAY;
    const cutoff = monthsBefore(completedMs, 12);
    const alreadyCredited = store.credits.some(
      (row) =>
        row.client_id === clientRow.id &&
        row.origin_profile_id === clientRow.origin_profile_id &&
        !row.voided &&
        Date.parse(row.created_at) >= cutoff &&
        Date.parse(row.created_at) <= completedMs,
    );
    if (eligible && !alreadyCredited) {
      // Mirrors migration 0003's fix: stamp with p_completed_at, not the
      // insert's wall clock, so the cap check above sees credits from earlier
      // bookings in the same cron sweep.
      credit = {
        id: `credit-${store.credits.length + 1}`,
        client_id: clientRow.id,
        origin_profile_id: clientRow.origin_profile_id,
        booked_profile_id: booking.profile_id,
        booking_id: booking.id,
        amount_usd: 5,
        created_at: completedAt,
        voided: false,
      };
    }
  }

  // Failure happens after the claim is staged but before anything is applied.
  if (harness.failNext) {
    harness.failNext = false;
    throw new Error("injected post-claim failure");
  }

  booking.status = "completed";
  booking.completed_at = completedAt;
  if (credit) store.credits.push(credit);
  return [
    {
      booking_id: id,
      status: "completed",
      completed_at: completedAt,
      credit_posted: credit !== null,
      completed_now: true,
      reason: credit ? "credit posted" : "no credit",
    },
  ];
}

function makeClient(store: Store) {
  function from(table: string) {
    const filters: Array<[string, unknown]> = [];
    let patch: Record<string, unknown> = {};
    const builder = {
      select: () => builder,
      eq: (key: string, value: unknown) => {
        filters.push([key, value]);
        return builder;
      },
      update: (value: Record<string, unknown>) => {
        patch = value;
        return builder;
      },
      then: (
        resolve: (value: { data: unknown; error: null }) => unknown,
        reject?: (reason: unknown) => unknown,
      ) => {
        if (table === "bookings" && Object.keys(patch).length === 0) {
          const bookings = store.bookings.filter((row) =>
            filters.every(
              ([key, value]) =>
                (row as unknown as Record<string, unknown>)[key] === value ||
                String((row as unknown as Record<string, unknown>)[key]) === String(value),
            ),
          );
          return Promise.resolve({ data: bookings, error: null }).then(resolve, reject);
        }
        if (table !== "referral_credits") {
          return Promise.reject(new Error(`unexpected table ${table}`)).then(resolve, reject);
        }
        const rows = store.credits.filter((row) =>
          filters.every(
            ([key, value]) =>
              (row as unknown as Record<string, unknown>)[key] === value ||
              String((row as unknown as Record<string, unknown>)[key]) === String(value),
          ),
        );
        for (const row of rows) Object.assign(row, patch);
        return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
      },
    };
    return builder;
  }

  return {
    from,
    rpc: (name: string, args: Record<string, unknown>) => {
      if (name !== "complete_booking") {
        return Promise.reject(new Error(`unexpected rpc ${name}`));
      }
      harness.rpcCalls += 1;
      try {
        return Promise.resolve({ data: completeRpc(store, args), error: null });
      } catch (error) {
        return Promise.reject(error);
      }
    },
  };
}

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: "booking-1",
    client_id: "client-1",
    profile_id: "nails-profile",
    service_id: "service-1",
    start_at: new Date(NOW.getTime() - 2 * HOUR).toISOString(),
    end_at: new Date(NOW.getTime() - HOUR).toISOString(),
    status: "confirmed",
    completed_at: null,
    created_at: new Date(NOW.getTime() - 3 * HOUR).toISOString(),
    ...overrides,
  };
}

function client(overrides: Partial<Client> = {}): Client {
  return {
    id: "client-1",
    phone_e164: "+40722100101",
    email: null,
    locale: "en",
    origin_profile_id: "maya-profile",
    attributed_at: new Date(NOW.getTime() - DAY).toISOString(),
    created_at: new Date(NOW.getTime() - DAY).toISOString(),
    ...overrides,
  };
}

function credit(overrides: Partial<ReferralCredit> = {}): ReferralCredit {
  return {
    id: `credit-${Math.random()}`,
    client_id: "client-1",
    origin_profile_id: "maya-profile",
    booked_profile_id: "nails-profile",
    booking_id: "booking-1",
    amount_usd: 5,
    created_at: NOW.toISOString(),
    voided: false,
    ...overrides,
  };
}

async function importCompletion() {
  return import("../src/lib/completion");
}

let store: Store;

beforeEach(() => {
  store = { bookings: [], clients: [], credits: [] };
  harness.failNext = false;
  harness.rpcCalls = 0;
  harness.client = makeClient(store);
});

describe("completeBooking", () => {
  it("completes the booking at the given time and posts one $5 credit atomically", async () => {
    const { completeBooking } = await importCompletion();
    store.clients.push(client());
    store.bookings.push(booking());

    await completeBooking("booking-1", NOW);

    expect(store.bookings[0].status).toBe("completed");
    expect(store.bookings[0].completed_at).toBe(NOW.toISOString());
    expect(store.credits).toHaveLength(1);
    expect(store.credits[0]).toMatchObject({
      client_id: "client-1",
      origin_profile_id: "maya-profile",
      booked_profile_id: "nails-profile",
      booking_id: "booking-1",
      amount_usd: 5,
      voided: false,
    });
  });

  it("does not duplicate effects when called twice", async () => {
    const { completeBooking } = await importCompletion();
    store.clients.push(client());
    store.bookings.push(booking());

    await completeBooking("booking-1", NOW);
    await completeBooking("booking-1", new Date(NOW.getTime() + HOUR));

    expect(store.bookings[0].completed_at).toBe(NOW.toISOString());
    expect(store.credits).toHaveLength(1);
  });

  it("does not complete or credit a cancelled booking", async () => {
    const { completeBooking } = await importCompletion();
    store.clients.push(client());
    store.bookings.push(booking({ status: "cancelled" }));

    await completeBooking("booking-1", NOW);

    expect(store.bookings[0].status).toBe("cancelled");
    expect(store.credits).toHaveLength(0);
  });

  it("only credits a client-scoped eligible pair", async () => {
    const { completeBooking } = await importCompletion();
    // A credit for another client with the same origin must not block this one.
    store.credits.push(
      credit({ id: "other-client-credit", client_id: "client-2", booking_id: "booking-2" }),
    );
    store.clients.push(client());
    store.bookings.push(booking());

    await completeBooking("booking-1", NOW);

    expect(store.credits).toHaveLength(2);
  });

  it("leaves the claim uncommitted on failure so a retry posts the credit", async () => {
    const { completeBooking } = await importCompletion();
    store.clients.push(client());
    store.bookings.push(booking());
    harness.failNext = true;

    await expect(completeBooking("booking-1", NOW)).rejects.toThrow(
      /injected post-claim failure/,
    );
    expect(store.bookings[0].status).toBe("confirmed");
    expect(store.credits).toHaveLength(0);

    await completeBooking("booking-1", NOW);

    expect(store.bookings[0].status).toBe("completed");
    expect(store.credits).toHaveLength(1);
    expect(store.credits[0].amount_usd).toBe(5);
  });

  it("posts at most one credit for concurrent completions of the same client/origin", async () => {
    const { completeBooking } = await importCompletion();
    store.clients.push(client());
    store.bookings.push(
      booking({ id: "booking-1" }),
      booking({ id: "booking-2", start_at: new Date(NOW.getTime() - 3 * HOUR).toISOString() }),
    );

    await Promise.all([
      completeBooking("booking-1", NOW),
      completeBooking("booking-2", NOW),
    ]);

    expect(store.bookings.every((row) => row.status === "completed")).toBe(true);
    expect(store.credits).toHaveLength(1);
  });
});

describe("autoCompleteExpired", () => {
  it("completes only confirmed bookings started more than 24 hours earlier", async () => {
    const { autoCompleteExpired } = await importCompletion();
    store.clients.push(client({ origin_profile_id: null, attributed_at: null }));
    store.bookings.push(
      booking({ id: "expired", start_at: new Date(NOW.getTime() - 25 * HOUR).toISOString() }),
      booking({ id: "boundary", start_at: new Date(NOW.getTime() - 24 * HOUR).toISOString() }),
      booking({ id: "recent", start_at: new Date(NOW.getTime() - HOUR).toISOString() }),
      booking({
        id: "already-done",
        status: "completed",
        completed_at: NOW.toISOString(),
        start_at: new Date(NOW.getTime() - 30 * HOUR).toISOString(),
      }),
      booking({
        id: "cancelled-old",
        status: "cancelled",
        start_at: new Date(NOW.getTime() - 30 * HOUR).toISOString(),
      }),
    );

    const completed = await autoCompleteExpired(NOW);

    expect(completed).toBe(1);
    expect(store.bookings.find((row) => row.id === "expired")?.status).toBe("completed");
    expect(store.bookings.find((row) => row.id === "expired")?.completed_at).toBe(
      NOW.toISOString(),
    );
    expect(store.bookings.find((row) => row.id === "boundary")?.status).toBe("confirmed");
    expect(store.bookings.find((row) => row.id === "recent")?.status).toBe("confirmed");
  });

  it("posts one active credit for two cross-bookings of one pair in a single sweep", async () => {
    const { autoCompleteExpired } = await importCompletion();
    // Same client, same origin, two distinct cross-provider bookings. Both are
    // expired, so the sweep passes the identical `now` to each completion.
    store.clients.push(client());
    store.bookings.push(
      booking({
        id: "cross-1",
        start_at: new Date(NOW.getTime() - 26 * HOUR).toISOString(),
      }),
      booking({
        id: "cross-2",
        start_at: new Date(NOW.getTime() - 25 * HOUR).toISOString(),
      }),
    );

    const completed = await autoCompleteExpired(NOW);

    expect(completed).toBe(2);
    expect(store.bookings.every((row) => row.status === "completed")).toBe(true);
    const active = store.credits.filter((row) => !row.voided);
    expect(active, "the 12-month cap must allow only one active credit").toHaveLength(1);
    expect(active[0].booking_id).toBe("cross-1");
    expect(active[0].created_at, "stamped with p_completed_at").toBe(NOW.toISOString());
  });
});

describe("voidCreditsForBooking", () => {
  it("voids every active credit for the booking and leaves other bookings alone", async () => {
    const { voidCreditsForBooking } = await importCompletion();
    store.credits.push(
      credit({ id: "active", booking_id: "booking-1" }),
      credit({ id: "already-voided", booking_id: "booking-1", voided: true }),
      credit({ id: "other-booking", booking_id: "booking-2" }),
    );

    const voided = await voidCreditsForBooking("booking-1");

    expect(voided).toBe(1);
    expect(store.credits.find((row) => row.id === "active")?.voided).toBe(true);
    expect(store.credits.find((row) => row.id === "other-booking")?.voided).toBe(false);
  });
});
