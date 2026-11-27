import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Booking, Client, ReferralCredit } from "../src/lib/db/types";

const NOW = new Date("2026-12-01T12:00:00.000Z");
const HOUR = 60 * 60 * 1000;

interface Store {
  bookings: Booking[];
  clients: Client[];
  credits: ReferralCredit[];
}

interface FakeState {
  table: string;
  operation: "select" | "update" | "insert";
  filters: Array<[string, unknown]>;
  patch?: Record<string, unknown>;
  row?: Record<string, unknown>;
  single?: boolean;
  updates: Array<{ table: string; patch: Record<string, unknown> }>;
}

const harness = vi.hoisted(() => ({ client: null as unknown, updates: [] as FakeUpdate[] }));
type FakeUpdate = { table: string; patch: Record<string, unknown> };

vi.mock("../src/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => harness.client,
}));

function matches(row: Record<string, unknown>, filters: Array<[string, unknown]>): boolean {
  return filters.every(
    ([key, value]) => row[key] === value || String(row[key]) === String(value),
  );
}

const TABLE_TO_STORE: Record<string, keyof Store> = {
  bookings: "bookings",
  clients: "clients",
  referral_credits: "credits",
};

function makeClient(store: Store) {
  function from(table: string) {
    const state: FakeState = {
      table,
      operation: "select",
      filters: [],
      updates: harness.updates,
    };

    function execute(): Promise<{ data: unknown; error: { message: string } | null }> {
      const rows = store[TABLE_TO_STORE[table]] as unknown as Record<string, unknown>[];
      if (state.operation === "insert") {
        const row = {
          id: `${table}-${rows.length + 1}`,
          created_at: NOW.toISOString(),
          ...(state.row ?? {}),
        };
        rows.push(row);
        return Promise.resolve({ data: [row], error: null });
      }
      const found = rows.filter((row) => matches(row, state.filters));
      if (state.operation === "update") {
        for (const row of found) Object.assign(row, state.patch ?? {});
        harness.updates.push({ table, patch: state.patch ?? {} });
        return Promise.resolve({ data: found, error: null });
      }
      if (state.single) {
        return Promise.resolve({
          data: found[0] ?? null,
          error: found.length ? null : { message: "no rows" },
        });
      }
      return Promise.resolve({ data: found, error: null });
    }

    const builder = {
      select: () => builder,
      eq: (key: string, value: unknown) => {
        state.filters.push([key, value]);
        return builder;
      },
      single: () => {
        state.single = true;
        return execute();
      },
      update: (patch: Record<string, unknown>) => {
        state.operation = "update";
        state.patch = patch;
        return builder;
      },
      insert: (row: Record<string, unknown>) => {
        state.operation = "insert";
        state.row = row;
        return builder;
      },
      then: (
        resolve: (value: { data: unknown; error: { message: string } | null }) => unknown,
        reject?: (reason: unknown) => unknown,
      ) => execute().then(resolve, reject),
    };
    return builder;
  }

  return { from };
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
    attributed_at: new Date(NOW.getTime() - 24 * HOUR).toISOString(),
    created_at: new Date(NOW.getTime() - 24 * HOUR).toISOString(),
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
  harness.updates = [];
  harness.client = makeClient(store);
});

describe("completeBooking", () => {
  it("marks a confirmed booking completed at the given time and posts one $5 credit", async () => {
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

    // The second call may issue another conditional UPDATE, but it must not
    // change the stamp or post a second ledger row.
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
