import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { IMG } from "../../src/lib/images";
import { t } from "../../src/lib/i18n/messages";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const restHeaders = {
  apikey: SERVICE_KEY,
  authorization: `Bearer ${SERVICE_KEY}`,
};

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
    headers: restHeaders,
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
  // Several cases need a rated card; the fixture is inserted at most once so
  // tests stay order-independent without violating the booking slot index.
  const existing = await request.get(`${REST_BASE}/rest/v1/reviews`, {
    headers: restHeaders,
    params: { profile_id: `eq.${profileId}` },
  });
  expect(existing.status()).toBe(200);
  if (((await existing.json()) as unknown[]).length > 0) return;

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

test("designed catalog shows a hero, two search segments, three photo-led cards and no payment inputs", async ({
  page,
  request,
}) => {
  // Two seeded providers plus one approved competitor make the count exact.
  await createActiveCompetitor(request);
  const state = await adminState(request);
  const maya = profileNamed(state, "Restore by Maya");
  const service = state.services.find((row) => row.profile_id === maya.id)!;
  await seedVerifiedReview(request, maya.id, service.id);

  await page.goto("/?locale=en");

  await expect(
    page.getByRole("heading", { level: 1, name: t("en", "catalog.hero.title") }),
  ).toBeVisible();
  await expect(page.locator("#catalog-filters")).toBeVisible();

  const form = page.getByTestId("catalog-filters");
  await expect(form.locator("label")).toHaveCount(2);
  await expect(form.getByRole("combobox", { name: "Category" })).toBeVisible();
  await expect(form.getByRole("textbox", { name: "City" })).toBeVisible();
  await expect(form.getByRole("button")).toHaveCount(1);

  const cards = page.getByTestId("catalog-profile");
  await expect(cards).toHaveCount(3);
  const manifest: string[] = Object.values(IMG);
  for (let index = 0; index < 3; index += 1) {
    const sources = await cards.nth(index).locator("img").evaluateAll((images) =>
      images.map((image) => image.getAttribute("src") ?? ""),
    );
    expect(sources.length, "each card has a photo mosaic").toBeGreaterThan(0);
    expect(sources.every((src) => manifest.includes(src))).toBe(true);
  }

  // Legacy hooks stay intact while the markup is redesigned.
  await expect(page.getByTestId("catalog-count")).toBeVisible();
  await expect(page.getByTestId("catalog-grid")).toBeVisible();
  await expect(page.getByTestId("service-name").first()).toBeVisible();
  await expect(page.getByTestId("service-price").first()).toBeVisible();
  await expect(page.getByTestId("rating").first()).toBeVisible();

  const inputs = await page.locator("input").evaluateAll((nodes) =>
    nodes.map((node) => ({
      name: node.getAttribute("name") ?? "",
      placeholder: node.getAttribute("placeholder") ?? "",
      type: node.getAttribute("type") ?? "",
    })),
  );
  for (const input of inputs) {
    expect(`${input.name} ${input.placeholder} ${input.type}`).not.toMatch(
      /card|payment|cvv/i,
    );
  }

  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.getByTestId("bottom-nav")).toBeVisible();
  await expect(
    page.getByTestId("bottom-nav").getByRole("link", { name: "Search" }),
  ).toHaveAttribute("href", "/?locale=en#catalog-filters");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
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

test("a profile shows an illustrative mosaic, bookable services, separated reviews and an area rail", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const maya = profileNamed(state, "Restore by Maya");
  const service = state.services.find((row) => row.profile_id === maya.id)!;
  await seedVerifiedReview(request, maya.id, service.id);

  await page.goto("/p/restore-by-maya?locale=en");

  // Generic wellness imagery, explicitly not a photo of this professional.
  const mosaic = page.getByTestId("profile-mosaic");
  await expect(mosaic).toBeVisible();
  const sources = await mosaic
    .locator("img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src") ?? ""));
  const manifest: string[] = Object.values(IMG);
  expect(sources.length).toBeGreaterThanOrEqual(2);
  expect(sources.every((src) => manifest.includes(src))).toBe(true);
  await expect(page.getByTestId("profile-images-note")).toContainText(
    /illustrative|not depict/i,
  );

  // Each service carries its duration, display price and one booking control.
  const names = page.getByTestId("service-name");
  await expect(names.first()).toHaveText("Masaj de relaxare");
  await expect(page.getByTestId("service-duration").first()).toContainText("60 min");
  await expect(page.getByTestId("service-price").first()).toHaveText("180 lei");
  await expect(page.getByTestId("service-book")).toHaveCount(await names.count());

  // Platform reviews and the labelled legacy block are distinct surfaces.
  const verified = page.getByTestId("verified-reviews");
  await expect(verified.getByTestId("platform-review").first()).toBeVisible();
  const legacy = page.getByTestId("legacy-testimonials");
  await expect(legacy).toBeVisible();
  await expect(legacy).toContainText(t("en", "profile.legacy.note"));
  await expect(legacy.getByTestId("rating")).toHaveCount(0);
  await expect(legacy.locator("svg")).toHaveCount(0);
  await expect(legacy.getByTestId("platform-review")).toHaveCount(0);

  // The rail offers an area search built from city + category only — no address.
  const rail = page.getByTestId("provider-rail");
  await expect(rail).toContainText("Oradea");
  const map = rail.getByTestId("area-map-link");
  await expect(map).toHaveText(t("en", "profile.map.area"));
  const href = await map.getAttribute("href");
  expect(href).toBeTruthy();
  const mapUrl = new URL(href!);
  expect(mapUrl.hostname).toContain("google.com");
  expect(mapUrl.searchParams.get("query")).toBe("Oradea massage");
  await expect(rail.locator("address")).toHaveCount(0);
  await expect(rail.getByTestId("opening-status")).toContainText(/open|closed/i);
  await expect(rail.getByTestId("opening-hours")).toContainText("Monday");
  await expect(rail.getByTestId("opening-hours")).toContainText("10:00");

  // Language links keep the slug; the locale changes without dropping the page.
  await page.getByTestId("language-switcher").getByRole("link", { name: "HU" }).click();
  await expect(page).toHaveURL(/\/p\/restore-by-maya\?locale=hu/);
  await expect(
    page.getByRole("heading", { name: t("hu", "profile.services"), exact: true }),
  ).toBeVisible();
  await page.getByTestId("language-switcher").getByRole("link", { name: "EN" }).click();
  await expect(page).toHaveURL(/\/p\/restore-by-maya\?locale=en/);

  // No payments or card fields anywhere on a discovery surface.
  await expect(page.locator("input")).toHaveCount(0);

  // The rail collapses and offers a sticky booking bar on a phone.
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.getByTestId("mobile-book-bar")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
