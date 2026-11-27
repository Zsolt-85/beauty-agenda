import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";

interface AdminRow {
  id: string;
  slug: string;
  business_name: string;
  status: "pending" | "active" | "paused";
  [key: string]: unknown;
}

interface AdminPayload {
  profiles: AdminRow[];
  adminActions: Array<{ action: string; target: string }>;
  services: Array<{ id: string; profile_id: string; name: string }>;
  availabilityRules: Array<{ profile_id: string; weekday: number }>;
  availabilityExceptions: Array<{ profile_id: string; date: string }>;
  complementaryServices: Array<{
    id: string;
    category: string;
    suggested_category: string;
  }>;
}

async function adminState(request: APIRequestContext): Promise<AdminPayload> {
  const response = await request.get("/api/admin", { headers: adminHeaders });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminPayload;
}

async function adminPost(
  request: APIRequestContext,
  body: Record<string, unknown>,
  status = 200,
): Promise<void> {
  const response = await request.post("/api/admin", {
    headers: adminHeaders,
    data: body,
  });
  expect(response.status(), `admin action ${String(body.action)}`).toBe(status);
}

/** Test-only fixture: mirror a verified completed booking so a real review exists. */
async function restInsert(
  request: APIRequestContext,
  table: string,
  row: Record<string, unknown>,
): Promise<{ id: string }> {
  const response = await request.post(`${REST_BASE}/rest/v1/${table}`, {
    headers: {
      apikey: SERVICE_KEY,
      authorization: `Bearer ${SERVICE_KEY}`,
    },
    data: row,
  });
  expect(response.status(), `fixture insert into ${table}`).toBe(201);
  return ((await response.json()) as Array<{ id: string }>)[0];
}

async function seedVerifiedReview(
  request: APIRequestContext,
  profileId: string,
  serviceId: string,
): Promise<void> {
  const client = await restInsert(request, "clients", {
    phone_e164: "+40799999001",
    email: null,
    locale: "en",
    origin_profile_id: null,
    attributed_at: null,
  });
  const booking = await restInsert(request, "bookings", {
    client_id: client.id,
    profile_id: profileId,
    service_id: serviceId,
    start_at: "2030-01-01T10:00:00.000Z",
    end_at: "2030-01-01T11:00:00.000Z",
    status: "completed",
    completed_at: new Date().toISOString(),
  });
  await restInsert(request, "reviews", {
    booking_id: booking.id,
    client_id: client.id,
    profile_id: profileId,
    rating: 5,
    text: "Excellent deep tissue work.",
  });
}

function profileNamed(state: AdminPayload, businessName: string): AdminRow {
  const profile = state.profiles.find((row) => row.business_name === businessName);
  expect(profile, `missing profile ${businessName}`).toBeDefined();
  return profile!;
}

async function createActiveCompetitor(request: APIRequestContext): Promise<AdminRow> {
  const businessName = "Second Massage Oradea";
  const stateBefore = await adminState(request);
  const existing = stateBefore.profiles.find(
    (row) => row.business_name === businessName,
  );
  if (existing) return existing;

  const registration = await request.post("/api/admin", {
    data: {
      action: "register",
      businessName,
      ownerName: "Test Competitor",
      phone: "0740 111 333",
      category: "massage",
      city: "Oradea",
      proofUrl: "https://example.com/competitor-proof.pdf",
    },
  });
  expect(registration.status()).toBe(201);
  const state = await adminState(request);
  const profile = profileNamed(state, businessName);
  await adminPost(request, { action: "approve", profileId: profile.id });
  await adminPost(
    request,
    {
      action: "addService",
      profileId: profile.id,
      name: "Deep tissue massage",
      description: "Firm pressure for the back.",
      durationMin: 60,
      priceDisplay: "150 lei",
    },
    201,
  );
  await adminPost(
    request,
    {
      action: "addAvailabilityRule",
      profileId: profile.id,
      weekday: 1,
      startTime: "09:00",
      endTime: "17:00",
      slotMinutes: 60,
    },
    201,
  );
  return profile;
}

function card(page: Page, businessName: string) {
  return page.getByTestId("catalog-profile").filter({ hasText: businessName });
}

test("empty catalog shows an honest message instead of an empty grid", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const previouslyActive = state.profiles
    .filter((row) => row.status === "active")
    .map((row) => row.id);
  expect(previouslyActive.length).toBeGreaterThan(0);

  try {
    for (const profileId of previouslyActive) {
      await adminPost(request, { action: "pause", profileId });
    }

    await page.goto("/?locale=en");
    await expect(page.getByTestId("catalog-empty")).toBeVisible();
    await expect(page.getByTestId("catalog-empty")).toContainText(
      /no providers yet/i,
    );
    await expect(page.getByTestId("catalog-grid")).toHaveCount(0);
    await expect(page.getByTestId("catalog-profile")).toHaveCount(0);
  } finally {
    for (const profileId of previouslyActive) {
      await adminPost(request, { action: "activate", profileId });
    }
  }
});

test("seeded providers are filterable and profile pages show services, prices, availability and reviews", async ({
  page,
  request,
}) => {
  await page.goto("/?locale=en");
  await expect(card(page, "Restore by Maya")).toBeVisible();
  await expect(card(page, "Nails by Andreea")).toBeVisible();

  await page.getByLabel("Category").selectOption("massage");
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(card(page, "Restore by Maya")).toBeVisible();
  await expect(card(page, "Nails by Andreea")).toHaveCount(0);

  await page.getByLabel("Category").selectOption("");
  await page.getByLabel("City").fill("Oradea");
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(card(page, "Restore by Maya")).toBeVisible();
  await expect(card(page, "Nails by Andreea")).toBeVisible();

  await card(page, "Restore by Maya")
    .getByRole("link", { name: /Restore by Maya/ })
    .click();
  await expect(page).toHaveURL(/\/p\/restore-by-maya/);

  await expect(page.getByRole("heading", { name: "Services", exact: true })).toBeVisible();
  expect(await page.getByTestId("service-name").first().innerText()).toBe(
    "Masaj de relaxare",
  );
  expect(await page.getByTestId("service-price").first().innerText()).toBe(
    "180 lei",
  );
  await expect(page.getByTestId("availability-rule")).toHaveCount(1);
  await expect(page.getByTestId("availability-rule").first()).toContainText("10:00");

  const state = await adminState(request);
  const maya = profileNamed(state, "Restore by Maya");
  const service = state.services.find((row) => row.profile_id === maya.id)!;
  await seedVerifiedReview(request, maya.id, service.id);
  await page.reload();
  await expect(page.getByTestId("platform-review")).toContainText(
    "Excellent deep tissue work.",
  );
  await expect(page.getByTestId("platform-review")).toContainText("5/5");
});

test("switching RO to HU to EN changes chrome only, never provider-authored text", async ({
  page,
}) => {
  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByRole("heading", { name: "Servicii", exact: true })).toBeVisible();
  const roServices = await page.getByTestId("service-name").allInnerTexts();
  expect(roServices).toContain("Masaj de relaxare");

  await page.getByTestId("language-switcher").getByRole("link", { name: "HU" }).click();
  await expect(page).toHaveURL(/locale=hu/);
  await expect(
    page.getByRole("heading", { name: "Szolgáltatások", exact: true }),
  ).toBeVisible();
  expect(await page.getByTestId("service-name").allInnerTexts()).toEqual(roServices);

  await page.getByTestId("language-switcher").getByRole("link", { name: "EN" }).click();
  await expect(page).toHaveURL(/locale=en/);
  await expect(page.getByRole("heading", { name: "Services", exact: true })).toBeVisible();
  expect(await page.getByTestId("service-name").allInnerTexts()).toEqual(roServices);
});

test("a massage profile recommends complementary providers but the open catalog keeps same-category competitors", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  expect(
    state.complementaryServices.some(
      (row) => row.category === "massage" && row.suggested_category === "nails",
    ),
  ).toBe(true);

  // The map is editable from the admin console (one curated map for everyone).
  await page.goto("/admin");
  await page.getByLabel("Admin secret").fill(ADMIN_SECRET);
  await page.getByRole("button", { name: "Load profiles" }).click();
  await expect(page.getByTestId("complementary-editor")).toBeVisible();
  await page.getByLabel("Source category").selectOption("massage");
  await page.getByLabel("Suggested category").selectOption("brows");
  await page.getByRole("button", { name: "Add suggestion" }).click();
  await expect
    .poll(async () =>
      (await adminState(request)).complementaryServices.some(
        (row) => row.category === "massage" && row.suggested_category === "brows",
      ),
    )
    .toBe(true);

  const competitor = await createActiveCompetitor(request);

  // The full catalog is open to everyone, including same-category providers.
  await page.goto("/?locale=en");
  await expect(card(page, competitor.business_name)).toBeVisible();

  await page.goto("/p/restore-by-maya?locale=en");
  const suggestions = page.getByTestId("complementary-suggestion");
  await expect(suggestions.filter({ hasText: "Nails by Andreea" })).toHaveCount(1);
  await expect(suggestions.filter({ hasText: competitor.business_name })).toHaveCount(0);

  // Maya's pre-existing messages are a separate, unstarred block — not reviews.
  const legacy = page.getByTestId("legacy-testimonials");
  await expect(legacy).toBeVisible();
  await expect(legacy.locator("blockquote")).toHaveCount(3);
  await expect(legacy.getByTestId("rating")).toHaveCount(0);
});
