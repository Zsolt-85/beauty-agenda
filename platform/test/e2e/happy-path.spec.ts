import { expect, test, type APIRequestContext, type Page } from "./fixtures";

/**
 * The launch happy path, runnable locally against the e2e harness and, after
 * secrets are provisioned, unchanged against a deployed URL (see README):
 *
 * two seeded providers -> Maya's ported brochure copy and real legacy client
 * messages -> massage booked, completed and reviewed -> nails discovered via
 * complementary suggestions, booked and completed -> Maya's $5 credit visible
 * in the admin view. No card data and no cross-provider client list anywhere.
 */

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "e2e-anon-key";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };
const serviceHeaders = {
  apikey: SERVICE_KEY,
  authorization: `Bearer ${SERVICE_KEY}`,
};
const anonHeaders = { apikey: ANON_KEY, authorization: `Bearer ${ANON_KEY}` };

interface AdminRow {
  id: string;
  slug: string;
  business_name: string;
  status: string;
  [key: string]: unknown;
}

interface AdminPayload {
  profiles: AdminRow[];
  services: Array<{ id: string; profile_id: string; name: string }>;
  bookings: Array<{ id: string; profile_id: string; start_at: string }>;
  metrics?: {
    providersLive: number;
    bookings: number;
    crossBookings: number;
    credits: number;
  };
}

interface BookingRow {
  id: string;
  client_id: string;
  profile_id: string;
  start_at: string;
  status: "confirmed" | "completed" | "cancelled";
}

interface CreditRow {
  id: string;
  booking_id: string;
  client_id: string;
  origin_profile_id: string;
  booked_profile_id: string;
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

async function adminPost(
  request: APIRequestContext,
  body: Record<string, unknown>,
): Promise<void> {
  const response = await request.post("/api/admin", {
    headers: adminHeaders,
    data: body,
  });
  expect(response.status(), `admin action ${String(body.action)}`).toBe(200);
}

async function restRows<T>(
  request: APIRequestContext,
  table: string,
): Promise<T[]> {
  const response = await request.get(`${REST_BASE}/rest/v1/${table}`, {
    headers: serviceHeaders,
  });
  expect(response.status(), `fixture read of ${table}`).toBe(200);
  return (await response.json()) as T[];
}

function profileNamed(state: AdminPayload, businessName: string): AdminRow {
  const profile = state.profiles.find((row) => row.business_name === businessName);
  expect(profile, `missing seeded provider ${businessName}`).toBeDefined();
  expect(profile!.status, `${businessName} must be live`).toBe("active");
  return profile!;
}

function serviceFor(state: AdminPayload, profileId: string, name?: string) {
  const service = state.services.find(
    (row) => row.profile_id === profileId && (!name || row.name === name),
  );
  expect(service, `missing service ${name ?? ""} for ${profileId}`).toBeDefined();
  return service!;
}

/** Read the current page's generated slots and choose one nobody has booked. */
async function freeSlotOnPage(request: APIRequestContext, page: Page): Promise<string> {
  const values = await page
    .getByLabel("Available time")
    .locator("option")
    .evaluateAll((options) =>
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

async function assertNoCardFields(page: Page): Promise<void> {
  await expect(
    page.getByLabel(/card|payment|invoice|deposit|fee/i),
  ).toHaveCount(0);
}

function withLocale(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("locale", "en");
  return parsed.toString();
}

async function submitReview(page: Page, text: string): Promise<void> {
  await expect(page.getByTestId("review-form")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("radio", { name: "5 stars" }).check();
  await page.getByLabel("Message").fill(text);
  const submit = page.getByRole("button", { name: "Submit review" });
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByTestId("review-success")).toBeVisible();
}

test("a client books massage with Maya, reviews it, discovers nails and earns Maya a credit — with no card fields or cross-provider client data", async ({
  page,
  request,
}) => {
  // Two seeded providers are live before the client arrives.
  const before = await adminState(request);
  const maya = profileNamed(before, "Restore by Maya");
  const andreea = profileNamed(before, "Nails by Andreea");
  expect(before.metrics!.providersLive).toBeGreaterThanOrEqual(2);

  await page.goto("/?locale=en");
  const mayaCard = page.getByTestId("catalog-profile").filter({ hasText: "Restore by Maya" });
  await expect(mayaCard).toBeVisible();
  await expect(
    page.getByTestId("catalog-profile").filter({ hasText: "Nails by Andreea" }),
  ).toBeVisible();
  await mayaCard.getByRole("link", { name: /Restore by Maya/ }).click();
  await expect(page).toHaveURL(/\/p\/restore-by-maya\?locale=en/);

  // Maya's old-site copy is now part of her profile, not a separate brochure.
  await expect(page.getByTestId("maya-hero")).toContainText("Lasă grijile la ușă.");
  await expect(page.getByTestId("maya-hero")).toContainText("Redescoperă liniștea.");
  await expect(page.getByTestId("maya-hero")).toContainText(
    "Masaje personalizate pentru relaxare, refacere și echilibru.",
  );
  await expect(page.getByTestId("maya-about")).toContainText("Despre Maya");
  await expect(page.getByTestId("maya-about")).toContainText(
    "Atingeri conștiente, fără grabă",
  );

  // The three real client messages are a labelled legacy block: no stars and
  // no platform-review count. Their wording is verbatim from testimonials.json.
  const legacy = page.getByTestId("legacy-testimonials");
  await expect(legacy).toContainText("Mesaje reale de la cliente");
  await expect(legacy.locator("blockquote")).toHaveCount(3);
  await expect(legacy.getByTestId("rating")).toHaveCount(0);
  await expect(legacy).toContainText("Ma simt foarte bine, ma simt ca noua.");
  await expect(legacy).toContainText(
    "m-am simțit extraordinar data trecută",
  );
  await expect(legacy).toContainText("ai un dar rar");

  // Book Maya's massage from the real booking form.
  await page.getByTestId("provider-rail").getByRole("link", { name: "Book", exact: true }).click();
  await expect(page).toHaveURL(/\/book\//);
  // Let React attach the controlled-form handlers before filling anything;
  // otherwise hydration resets the inputs and the form reports missing name.
  await page.waitForLoadState("networkidle");
  await assertNoCardFields(page);
  const massage = serviceFor(before, maya.id);
  const massageSlot = await freeSlotOnPage(request, page);
  await page.getByLabel("Service").selectOption(massage.id);
  await page.getByLabel("Available time").selectOption(massageSlot);
  await page.getByLabel("Name").fill("Happy Path Client");
  await page.getByLabel("Phone").fill("0722 300 101");
  // Let the client component hydrate before submitting, otherwise the browser
  // performs a native GET and reloads the page in the default locale.
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByTestId("booking-confirmation")).toContainText(
    /appointment is confirmed/i,
  );
  await assertNoCardFields(page);

  // The discovery moment is a complementary suggestion, not a paid listing.
  await expect(page.getByTestId("complementary-suggestion")).toContainText([
    "Nails by Andreea",
  ]);
  const massageLink = await page
    .getByTestId("booking-signed-link")
    .getAttribute("href");
  expect(massageLink, "client needs a signed manage link").toBeTruthy();

  const massageBooking = (await restRows<BookingRow>(request, "bookings")).find(
    (row) => row.profile_id === maya.id && row.start_at === massageSlot,
  );
  expect(massageBooking, "the massage booking must be stored").toBeDefined();

  // Provider marks it completed; then the client posts a verified review.
  await adminPost(request, { action: "complete", bookingId: massageBooking!.id });
  await page.goto(withLocale(massageLink!));
  await assertNoCardFields(page);
  await page.getByTestId("review-link").click();
  await assertNoCardFields(page);
  await submitReview(page, "Exactly the reset I needed.");

  await page.goto(`/p/${maya.slug}?locale=en`);
  await expect(
    page
      .getByTestId("platform-review")
      .filter({ hasText: "Exactly the reset I needed." }),
  ).toBeVisible();
  await expect(
    page.getByTestId("legacy-testimonials").getByText("Exactly the reset I needed."),
  ).toHaveCount(0);

  // The client follows the suggestion to the nail artist and books nail art.
  await page.goto(`/p/${andreea.slug}?locale=en`);
  await expect(page.getByTestId("service-name").first()).toHaveText("Manichiură cu gel");
  await expect(page.getByTestId("service-name")).toContainText([
    /Manichiură cu gel/,
    /Nail art/,
  ]);
  await page.getByTestId("provider-rail").getByRole("link", { name: "Book", exact: true }).click();
  await expect(page).toHaveURL(/\/book\//);
  await page.waitForLoadState("networkidle");
  const nailArt = serviceFor(before, andreea.id, "Nail art");
  const nailsSlot = await freeSlotOnPage(request, page);
  await page.getByLabel("Service").selectOption(nailArt.id);
  await page.getByLabel("Available time").selectOption(nailsSlot);
  await page.getByLabel("Name").fill("Happy Path Client");
  await page.getByLabel("Phone").fill("0722 300 101");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByTestId("booking-confirmation")).toBeVisible();
  await assertNoCardFields(page);

  const nailsBooking = (await restRows<BookingRow>(request, "bookings")).find(
    (row) => row.profile_id === andreea.id && row.start_at === nailsSlot,
  );
  expect(nailsBooking, "the nails booking must be stored").toBeDefined();
  await adminPost(request, { action: "complete", bookingId: nailsBooking!.id });

  // Maya's $5 credit is in the ledger behind the admin view, and the admin
  // console's outstanding-credits metric goes up by one.
  const ledger = await restRows<CreditRow>(request, "referral_credits");
  const earned = ledger.find((row) => row.booking_id === nailsBooking!.id);
  expect(earned, "the completed cross-booking must post a credit").toBeDefined();
  expect(earned!.client_id).toBe(massageBooking!.client_id);
  expect(earned!.origin_profile_id).toBe(maya.id);
  expect(earned!.booked_profile_id).toBe(andreea.id);
  expect(Number(earned!.amount_usd)).toBe(5);
  expect(earned!.voided).toBe(false);

  const after = await adminState(request);
  expect(after.metrics!.credits).toBe(before.metrics!.credits + 1);
  expect(after.metrics!.crossBookings).toBe(before.metrics!.crossBookings + 1);
  await page.goto("/admin");
  await page.getByLabel("Admin secret").fill(ADMIN_SECRET);
  await page.getByRole("button", { name: "Load profiles" }).click();
  await assertNoCardFields(page);
  const credits = page
    .getByTestId("admin-metrics")
    .locator("dt", { hasText: "Credits outstanding" })
    .locator("..")
    .locator("dd");
  await expect(credits).toHaveText(String(after.metrics!.credits));

  // Privacy boundary: no card, no provider login and no client list for a
  // provider. An anonymous key cannot read clients; the admin API needs its
  // secret; there is no provider-scoped clients route.
  const anonClients = await request.get(`${REST_BASE}/rest/v1/clients`, {
    headers: anonHeaders,
  });
  expect(anonClients.status(), "RLS hides rows rather than erroring").toBe(200);
  expect(await anonClients.json(), "anon must see no client rows at all").toEqual([]);
  const anonBookings = await request.get(`${REST_BASE}/rest/v1/bookings`, {
    headers: anonHeaders,
  });
  expect(await anonBookings.json(), "anon must see no booking rows").toEqual([]);
  expect((await request.get("/api/admin")).status()).toBe(401);
  expect((await request.get(`/api/providers/${maya.id}/clients`)).status()).toBe(404);
  expect(before).not.toHaveProperty("clients");
});
