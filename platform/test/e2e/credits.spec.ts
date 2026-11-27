import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { signClientToken } from "../../src/lib/signed-links";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "e2e-anon-key";
const CRON_SECRET = process.env.CRON_SECRET ?? "e2e-cron-secret";
const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };
const serviceHeaders = { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` };
const anonHeaders = { apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}` };
const REVIEW_EXPIRES = new Date("2030-01-01T00:00:00.000Z");
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

interface AdminPayload {
  profiles: Array<{
    id: string;
    business_name: string;
    status: string;
    trial_ends_at: string | null;
  }>;
  services: Array<{ id: string; profile_id: string; name: string }>;
  metrics?: {
    providersLive: number;
    activeClients: number;
    bookings: number;
    crossBookings: number;
    crossBookingRate: number;
    credits: number;
    creditsVoided: number;
  };
}

interface Row {
  id: string;
  [key: string]: unknown;
}

interface BookingRow extends Row {
  client_id: string;
  profile_id: string;
  service_id: string;
  start_at: string;
  status: "confirmed" | "completed" | "cancelled";
  completed_at: string | null;
}

interface CreditRow extends Row {
  client_id: string;
  origin_profile_id: string;
  booked_profile_id: string;
  booking_id: string;
  amount_usd: number | string;
  voided: boolean;
}

interface BookingResponse {
  bookingId: string;
  clientId: string;
  signedLink: string;
}

async function adminState(request: APIRequestContext): Promise<AdminPayload> {
  const response = await request.get("/api/admin", { headers: adminHeaders });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminPayload;
}

async function restRows<T extends Row>(
  request: APIRequestContext,
  table: string,
): Promise<T[]> {
  const response = await request.get(`${REST_BASE}/rest/v1/${table}`, {
    headers: serviceHeaders,
  });
  expect(response.status(), `fixture read of ${table}`).toBe(200);
  return (await response.json()) as T[];
}

async function restInsert(
  request: APIRequestContext,
  table: string,
  row: Record<string, unknown>,
): Promise<string> {
  const response = await request.post(`${REST_BASE}/rest/v1/${table}`, {
    headers: serviceHeaders,
    data: row,
  });
  expect(response.status(), `fixture insert into ${table}`).toBe(201);
  return (((await response.json()) as Row[])[0]).id;
}

/** Test-only hook on the Supabase stub: fail the next completion after claim. */
async function control(
  request: APIRequestContext,
  body: Record<string, boolean>,
): Promise<void> {
  const response = await request.post(`${REST_BASE}/__e2e/control`, {
    headers: serviceHeaders,
    data: body,
  });
  expect(response.status(), "e2e control endpoint").toBe(200);
}

async function freeSlot(
  request: APIRequestContext,
  page: Page,
  profileId: string,
): Promise<string> {
  await page.goto(`/book/${profileId}?locale=en`);
  const slotSelect = page.getByLabel("Available time");
  await expect(slotSelect).toBeVisible();
  const values = await slotSelect.locator("option").evaluateAll((options) =>
    options
      .map((option) => (option as HTMLOptionElement).value)
      .filter((value) => value !== ""),
  );
  expect(values.length, "the booking page must offer generated slots").toBeGreaterThan(0);
  const bookings = await restRows<BookingRow>(request, "bookings");
  const taken = new Set(
    bookings.filter((row) => row.status !== "cancelled").map((row) => row.start_at),
  );
  const chosen = values.find((value) => !taken.has(value));
  expect(chosen, "no free generated slot left").toBeDefined();
  return chosen!;
}

async function book(
  request: APIRequestContext,
  profileId: string,
  serviceId: string,
  phone: string,
  page: Page,
): Promise<BookingResponse> {
  const startAt = await freeSlot(request, page, profileId);
  const response = await request.post("/api/bookings", {
    data: {
      profileId,
      serviceId,
      startAt,
      name: "Credit Test Client",
      phone,
      locale: "en",
    },
  });
  const body = (await response.json()) as BookingResponse & { error?: string };
  expect(response.status(), JSON.stringify(body)).toBe(201);
  return body;
}

async function markCompleted(
  request: APIRequestContext,
  bookingId: string,
): Promise<{ status: number; body: { status?: string; error?: string } }> {
  const response = await request.post("/api/admin", {
    headers: adminHeaders,
    data: { action: "complete", bookingId },
  });
  return { status: response.status(), body: await response.json() };
}

function profilesNamed(state: AdminPayload, name: string) {
  const profile = state.profiles.find((row) => row.business_name === name);
  expect(profile, `${name} is missing from the admin state`).toBeDefined();
  return profile!;
}

function serviceFor(state: AdminPayload, profileId: string) {
  const service = state.services.find((row) => row.profile_id === profileId);
  expect(service, "seeded service is missing").toBeDefined();
  return service!;
}

function withLocale(signedLink: string): string {
  const url = new URL(signedLink);
  url.searchParams.set("locale", "en");
  return url.toString();
}

test("a completed cross-booking posts a $5 credit to the originator and shows in metrics", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const andreea = profilesNamed(state, "Nails by Andreea");
  const before = state.metrics;
  expect(before, "the admin state must include metrics").toBeDefined();

  // Maya brings the client: the first booking is the attribution event.
  const first = await book(
    request,
    maya.id,
    serviceFor(state, maya.id).id,
    "0722 100 101",
    page,
  );
  const client = (await restRows<Row & { origin_profile_id: string | null; attributed_at: string | null }>(
    request,
    "clients",
  )).find((row) => row.id === first.clientId);
  expect(client, "the new client row must exist").toBeDefined();
  expect(client!.origin_profile_id).toBe(maya.id);
  expect(client!.attributed_at, "attribution must be stamped for credit checks").toBeTruthy();

  // Both visits must be completed before the client counts as a cross-booker:
  // the metric uses distinct providers from *completed* bookings only.
  const origin = await markCompleted(request, first.bookingId);
  expect(origin.status, JSON.stringify(origin.body)).toBe(200);

  // The complementary provider is the cross-booking that earns the credit.
  const cross = await book(
    request,
    andreea.id,
    serviceFor(state, andreea.id).id,
    "0722 100 101",
    page,
  );
  const completion = await markCompleted(request, cross.bookingId);
  expect(completion.status, JSON.stringify(completion.body)).toBe(200);
  expect(completion.body.status).toBe("completed");

  const credits = await restRows<CreditRow>(request, "referral_credits");
  const earned = credits.find((row) => row.booking_id === cross.bookingId);
  expect(earned, "a referral credit row must exist for the completed cross-booking").toBeDefined();
  expect(earned!.client_id).toBe(first.clientId);
  expect(earned!.origin_profile_id).toBe(maya.id);
  expect(earned!.booked_profile_id).toBe(andreea.id);
  expect(Number(earned!.amount_usd)).toBe(5);
  expect(earned!.voided).toBe(false);

  const after = (await adminState(request)).metrics!;
  expect(after.crossBookings, "one new cross-booking must be counted").toBe(
    before!.crossBookings + 1,
  );
  expect(after.credits, "one active credit must be counted").toBe(before!.credits + 1);

  // Completion, not payment, is what makes the booking reviewable.
  await page.goto(withLocale(cross.signedLink));
  const card = page.getByTestId("my-booking").filter({ hasText: "Manichiură" });
  await expect(card.getByTestId("review-link")).toBeVisible();
});

test("cancelling a cross-booking before completion voids its credit and revokes review eligibility", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const andreea = profilesNamed(state, "Nails by Andreea");
  const before = state.metrics!;

  await book(
    request,
    maya.id,
    serviceFor(state, maya.id).id,
    "0722 100 202",
    page,
  );
  const cross = await book(
    request,
    andreea.id,
    serviceFor(state, andreea.id).id,
    "0722 100 202",
    page,
  );

  // A ledger row that exists before cancellation (e.g. a concurrent post)
  // must be voided rather than left as an active discount.
  await restInsert(request, "referral_credits", {
    client_id: cross.clientId,
    origin_profile_id: maya.id,
    booked_profile_id: andreea.id,
    booking_id: cross.bookingId,
    amount_usd: 5,
    voided: false,
  });
  expect((await adminState(request)).metrics!.credits).toBe(before.credits + 1);

  const token = new URL(cross.signedLink).searchParams.get("token");
  expect(token).toBeTruthy();
  const cancelled = await request.patch(`/api/bookings/${cross.bookingId}`, {
    data: { token, action: "cancel" },
  });
  expect(cancelled.status()).toBe(200);

  const credits = await restRows<CreditRow>(request, "referral_credits");
  const row = credits.find((entry) => entry.booking_id === cross.bookingId);
  expect(row, "the credit row is kept for audit").toBeDefined();
  expect(row!.voided, "the credit must be voided on cancellation").toBe(true);
  expect(
    credits.some((entry) => entry.booking_id === cross.bookingId && !entry.voided),
  ).toBe(false);

  const after = (await adminState(request)).metrics!;
  expect(after.credits, "voided credits are excluded from metrics").toBe(before.credits);
  expect(after.crossBookings, "a cancelled booking cannot be a cross-booking").toBe(
    before.crossBookings,
  );

  // A late completion cannot resurrect the cancelled booking or its credit.
  const late = await markCompleted(request, cross.bookingId);
  expect(late.status, JSON.stringify(late.body)).toBe(200);
  expect(late.body.status).toBe("cancelled");
  expect(
    (await restRows<CreditRow>(request, "referral_credits")).some(
      (entry) => entry.booking_id === cross.bookingId && !entry.voided,
    ),
  ).toBe(false);

  const reviewToken = signClientToken(cross.clientId, "review", REVIEW_EXPIRES);
  const denied = await request.post("/api/reviews", {
    data: {
      token: reviewToken,
      bookingId: cross.bookingId,
      rating: 5,
      text: "Too early",
    },
  });
  expect(denied.status()).toBe(409);
  await page.goto(withLocale(cross.signedLink));
  const card = page.getByTestId("my-booking").filter({ hasText: "Manichiură" });
  await expect(card.getByTestId("review-link")).toHaveCount(0);
});

test("two concurrent cross-bookings for one client and origin post exactly one credit", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const andreea = profilesNamed(state, "Nails by Andreea");
  const before = state.metrics!;
  const phone = "0722 100 303";

  // Attribution event, completed so it cannot itself earn a credit.
  const first = await book(request, maya.id, serviceFor(state, maya.id).id, phone, page);
  expect((await markCompleted(request, first.bookingId)).status).toBe(200);

  // Two different confirmed cross-bookings, same client and origin.
  const one = await book(request, andreea.id, serviceFor(state, andreea.id).id, phone, page);
  const two = await book(request, andreea.id, serviceFor(state, andreea.id).id, phone, page);
  expect(two.bookingId).not.toBe(one.bookingId);

  const [firstResult, secondResult] = await Promise.all([
    markCompleted(request, one.bookingId),
    markCompleted(request, two.bookingId),
  ]);
  expect(firstResult.status, JSON.stringify(firstResult.body)).toBe(200);
  expect(secondResult.status, JSON.stringify(secondResult.body)).toBe(200);
  expect(firstResult.body.status).toBe("completed");
  expect(secondResult.body.status).toBe("completed");

  const ledger = (await restRows<CreditRow>(request, "referral_credits")).filter((row) =>
    [one.bookingId, two.bookingId].includes(row.booking_id),
  );
  const active = ledger.filter((row) => !row.voided);
  expect(active, "the 12-month cap must allow only one active credit").toHaveLength(1);
  expect(Number(active[0].amount_usd)).toBe(5);
  expect(active[0].client_id).toBe(first.clientId);
  expect(active[0].origin_profile_id).toBe(maya.id);
  expect((await adminState(request)).metrics!.credits).toBe(before.credits + 1);
});

test("a failure after the status claim rolls back and the retry posts the credit", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const andreea = profilesNamed(state, "Nails by Andreea");
  const before = state.metrics!;
  const phone = "0722 100 404";

  await book(request, maya.id, serviceFor(state, maya.id).id, phone, page);
  const cross = await book(request, andreea.id, serviceFor(state, andreea.id).id, phone, page);

  try {
    await control(request, { failCompleteNext: true });
    const failed = await markCompleted(request, cross.bookingId);
    expect(failed.status).toBe(500);

    // The status claim rolled back with the failed credit post: retry is safe.
    const stillConfirmed = (await restRows<BookingRow>(request, "bookings")).find(
      (row) => row.id === cross.bookingId,
    )!;
    expect(stillConfirmed.status).toBe("confirmed");
    expect(stillConfirmed.completed_at).toBeNull();
    expect(
      (await restRows<CreditRow>(request, "referral_credits")).some(
        (row) => row.booking_id === cross.bookingId,
      ),
    ).toBe(false);

    const retried = await markCompleted(request, cross.bookingId);
    expect(retried.status, JSON.stringify(retried.body)).toBe(200);
    expect(retried.body.status).toBe("completed");

    const earned = (await restRows<CreditRow>(request, "referral_credits")).find(
      (row) => row.booking_id === cross.bookingId,
    );
    expect(earned, "the retry must post the $5 credit").toBeDefined();
    expect(earned!.voided).toBe(false);
    expect(Number(earned!.amount_usd)).toBe(5);
    expect((await adminState(request)).metrics!.credits).toBe(before.credits + 1);
  } finally {
    await control(request, { resetFailCompleteNext: true });
  }
});

test("a soft pause and re-activation does not restart the 30-day trial", async ({
  request,
}) => {
  const registered = await request.post("/api/admin", {
    data: {
      action: "register",
      businessName: "Trial Pause Fixture",
      ownerName: "Test Owner",
      phone: "0722 100 555",
      category: "massage",
      city: "Oradea",
    },
  });
  expect(registered.status()).toBe(201);
  const profileId = ((await registered.json()) as { profileId: string }).profileId;

  async function action(name: string) {
    const response = await request.post("/api/admin", {
      headers: adminHeaders,
      data: { action: name, profileId },
    });
    expect(response.status(), `${name} should succeed`).toBe(200);
  }
  await action("approve");
  const approved = await adminState(request);
  const approvedProfile = approved.profiles.find((row) => row.id === profileId)!;
  expect(approvedProfile.status).toBe("active");

  await action("pause");
  const paused = (await adminState(request)).profiles.find((row) => row.id === profileId)!;
  expect(paused.status).toBe("paused");

  await action("activate");
  const reactivated = (await adminState(request)).profiles.find(
    (row) => row.id === profileId,
  )!;
  expect(reactivated.status).toBe("active");
  expect(reactivated.trial_ends_at).toBe(approvedProfile.trial_ends_at);
});

test("the completion cron rejects a wrong secret and completes expired confirmed bookings", async ({
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const unauthenticated = await request.get("/api/cron/complete");
  expect(unauthenticated.status()).toBe(401);
  const wrong = await request.get("/api/cron/complete", {
    headers: { "x-cron-secret": "not-the-secret" },
  });
  expect(wrong.status()).toBe(401);

  const clientId = await restInsert(request, "clients", {
    phone_e164: "+40722100999",
    email: null,
    locale: "en",
    origin_profile_id: null,
    attributed_at: null,
  });
  const start = new Date(Date.now() - 25 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const bookingId = await restInsert(request, "bookings", {
    client_id: clientId,
    profile_id: maya.id,
    service_id: serviceFor(state, maya.id).id,
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    status: "confirmed",
    completed_at: null,
  });

  const ok = await request.get("/api/cron/complete", {
    headers: { "x-cron-secret": CRON_SECRET },
  });
  expect(ok.status(), await ok.text()).toBe(200);
  const payload = (await ok.json()) as { completed: number };
  expect(payload.completed).toBeGreaterThanOrEqual(1);

  const rows = await restRows<BookingRow>(request, "bookings");
  const completed = rows.find((row) => row.id === bookingId);
  expect(completed!.status).toBe("completed");
  expect(completed!.completed_at).toBeTruthy();
});

test("the anon key cannot insert a client row with forged attribution", async ({
  request,
}) => {
  const phone = "+40722100997";
  const response = await request.post(`${REST_BASE}/rest/v1/clients`, {
    headers: anonHeaders,
    data: {
      phone_e164: phone,
      email: "attacker@example.com",
      locale: "en",
      origin_profile_id: "a0000000-0000-4000-8000-000000000001",
      attributed_at: new Date().toISOString(),
    },
  });
  expect(response.status(), "RLS must deny anon client inserts").toBe(401);
  const rows = await restRows<Row>(request, "clients");
  expect(rows.some((row) => row.phone_e164 === phone)).toBe(false);
});

test("one cron sweep for two cross-bookings of one pair posts a single active credit", async ({
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const andreea = profilesNamed(state, "Nails by Andreea");
  const before = state.metrics!;

  // Pre-attribute a client to Maya through the service role (the anon path is
  // denied by the test above), then stage two expired cross-bookings with her
  // as the origin. One sweep passes the same completed-at to both.
  const clientId = await restInsert(request, "clients", {
    phone_e164: "+40722100777",
    email: null,
    locale: "en",
    origin_profile_id: maya.id,
    attributed_at: new Date(Date.now() - DAY_MS).toISOString(),
  });
  const bookingIds: string[] = [];
  for (const hoursAgo of [26, 25]) {
    const start = new Date(Date.now() - hoursAgo * HOUR_MS);
    const end = new Date(start.getTime() + HOUR_MS);
    bookingIds.push(
      await restInsert(request, "bookings", {
        client_id: clientId,
        profile_id: andreea.id,
        service_id: serviceFor(state, andreea.id).id,
        start_at: start.toISOString(),
        end_at: end.toISOString(),
        status: "confirmed",
        completed_at: null,
      }),
    );
  }

  const ok = await request.get("/api/cron/complete", {
    headers: { "x-cron-secret": CRON_SECRET },
  });
  expect(ok.status(), await ok.text()).toBe(200);
  const payload = (await ok.json()) as { completed: number };
  expect(
    payload.completed,
    "both expired cross-bookings must be claimed in one sweep",
  ).toBeGreaterThanOrEqual(2);

  const bookingRows = await restRows<BookingRow>(request, "bookings");
  for (const id of bookingIds) {
    expect(bookingRows.find((row) => row.id === id)?.status).toBe("completed");
  }

  const ledger = (await restRows<CreditRow>(request, "referral_credits")).filter(
    (row) => row.client_id === clientId && bookingIds.includes(row.booking_id),
  );
  expect(ledger, "exactly one credit row for the (client, origin) pair").toHaveLength(1);
  expect(ledger[0].voided).toBe(false);
  expect(Number(ledger[0].amount_usd)).toBe(5);
  expect(ledger[0].origin_profile_id).toBe(maya.id);
  expect((await adminState(request)).metrics!.credits).toBe(before.credits + 1);
});

test("admin rejects an impossible calendar date instead of rolling it over", async ({
  request,
}) => {
  const state = await adminState(request);
  const maya = profilesNamed(state, "Restore by Maya");
  const bad = await request.post("/api/admin", {
    headers: adminHeaders,
    data: {
      action: "addAvailabilityException",
      profileId: maya.id,
      date: "2026-02-31",
      reason: "Invalid calendar date",
    },
  });
  expect(bad.status(), "2026-02-31 must not become March 3").toBe(400);
  expect(((await bad.json()) as { error: string }).error).toContain("YYYY-MM-DD");

  const good = await request.post("/api/admin", {
    headers: adminHeaders,
    data: {
      action: "addAvailabilityException",
      profileId: maya.id,
      date: "2026-02-28",
      reason: "Valid calendar date",
    },
  });
  expect(good.status(), "a real date in the same month must still work").toBe(201);
});
