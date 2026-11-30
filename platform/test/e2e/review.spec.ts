import { expect, test, type APIRequestContext, type Page } from "./fixtures";
import {
  signClientToken,
  verifyClientTokenForPurpose,
} from "../../src/lib/signed-links";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };
const serviceHeaders = { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` };
const REVIEW_EXPIRES = new Date("2030-01-01T00:00:00.000Z");

// The shared auto fixture in ./fixtures resets seeded availability before
// every e2e test, so bookings and reviews here see the same initial state.

interface AdminPayload {
  profiles: Array<{ id: string; slug: string; business_name: string; status: string }>;
  services: Array<{ id: string; profile_id: string; name: string }>;
}

interface BookingRow {
  id: string;
  client_id: string;
  profile_id: string;
  start_at: string;
  status: "confirmed" | "completed" | "cancelled";
}

interface ClientRow {
  id: string;
  email: string | null;
  phone_e164: string;
}

interface ReviewRow {
  id: string;
  booking_id: string;
  client_id: string;
  profile_id: string;
  rating: number;
  text: string | null;
}

interface BookingResponse {
  bookingId: string;
  clientId: string;
  signedLink: string;
  whatsappText?: string;
  whatsappUrl?: string;
  delivery?: string;
}

async function adminState(request: APIRequestContext): Promise<AdminPayload> {
  const response = await request.get("/api/admin", { headers: adminHeaders });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminPayload;
}

/** Fixture reads/writes use the service key; browser requests never can. */
async function restRows<T>(request: APIRequestContext, table: string): Promise<T[]> {
  const response = await request.get(`${REST_BASE}/rest/v1/${table}`, {
    headers: serviceHeaders,
  });
  expect(response.status(), `fixture read of ${table}`).toBe(200);
  return (await response.json()) as T[];
}

async function completeBooking(request: APIRequestContext, bookingId: string) {
  const response = await request.patch(
    `${REST_BASE}/rest/v1/bookings?id=eq.${bookingId}`,
    {
      headers: serviceHeaders,
      data: {
        status: "completed",
        completed_at: new Date().toISOString(),
      },
    },
  );
  expect(response.status(), "fixture completion of the booking").toBe(200);
}

function maya(state: AdminPayload) {
  const profile = state.profiles.find((row) => row.business_name === "Restore by Maya");
  expect(profile, "seeded Maya profile is missing").toBeDefined();
  return profile!;
}

function mayaService(state: AdminPayload) {
  const service = state.services.find((row) => row.profile_id === maya(state).id);
  expect(service, "seeded Maya service is missing").toBeDefined();
  return service!;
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

function bookingBody(
  profileId: string,
  serviceId: string,
  startAt: string,
  phone: string,
  email?: string,
) {
  return {
    profileId,
    serviceId,
    startAt,
    name: "Review Test Client",
    phone,
    ...(email === undefined ? {} : { email }),
    locale: "en",
  };
}

async function book(
  request: APIRequestContext,
  body: Record<string, unknown>,
): Promise<BookingResponse> {
  const response = await request.post("/api/bookings", { data: body });
  const payload = (await response.json()) as BookingResponse & { error?: string };
  expect(response.status(), JSON.stringify(payload)).toBe(201);
  return payload;
}

function withLocale(signedLink: string, locale = "en"): string {
  const url = new URL(signedLink);
  url.searchParams.set("locale", locale);
  return url.toString();
}

function tokenInPath(url: string): string {
  const token = new URL(url).pathname.split("/").filter(Boolean).pop();
  expect(token, "the review URL must carry a signed token").toBeTruthy();
  return token!;
}

function localeLink(page: Page, name: string) {
  return page.getByTestId("language-switcher").getByRole("link", { name });
}

async function submitReview(page: Page, rating: string, text: string) {
  await expect(page.getByTestId("review-form")).toBeVisible();
  // Filling before hydration would be overwritten by the initial controlled
  // render; the submit button is legitimately disabled until a star is chosen.
  await page.waitForLoadState("networkidle");
  await page.getByRole("radio", { name: `${rating} stars` }).check();
  await page.getByLabel("Message").fill(text);
  await expect(page.getByRole("button", { name: "Submit review" })).toBeEnabled();
  const [apiResponse] = await Promise.all([
    page.waitForResponse((response) => response.url().includes("/api/reviews")),
    page.getByRole("button", { name: "Submit review" }).click(),
  ]);
  expect(apiResponse.ok(), await apiResponse.text()).toBe(true);
  await expect(page.getByTestId("review-success")).toBeVisible();
}

test("a client with a completed booking publishes a verified review on the provider profile", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 101"),
  );
  await completeBooking(request, booking.bookingId);

  await page.goto(withLocale(booking.signedLink));
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByTestId("my-booking")).toBeVisible();
  await page.getByTestId("review-link").click();
  await expect(page).toHaveURL(/\/review\//);

  const reviewToken = tokenInPath(page.url());
  await submitReview(page, "5", "Great deep tissue work.");

  const reviews = await restRows<ReviewRow>(request, "reviews");
  const stored = reviews.find((row) => row.booking_id === booking.bookingId);
  expect(stored, "the verified review must be stored").toBeDefined();
  expect(stored!.client_id).toBe(booking.clientId);
  expect(stored!.profile_id).toBe(profile.id);
  expect(stored!.rating).toBe(5);
  expect(stored!.text).toBe("Great deep tissue work.");

  await page.goto(`/p/${profile.slug}?locale=en`);
  const published = page
    .getByTestId("platform-review")
    .filter({ hasText: "Great deep tissue work." });
  await expect(published).toBeVisible();
  await expect(published).toContainText("5/5");

  // One review per booking, and there is no provider-facing delete route.
  const duplicate = await request.post("/api/reviews", {
    data: {
      token: reviewToken,
      bookingId: booking.bookingId,
      rating: 4,
      text: "Second attempt",
    },
  });
  expect(duplicate.status()).toBe(409);
  const deletion = await request.delete("/api/reviews");
  expect([404, 405]).toContain(deletion.status());
});

test("a client with only a confirmed booking cannot submit a review", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 202"),
  );
  const rows = await restRows<BookingRow>(request, "bookings");
  expect(rows.find((row) => row.id === booking.bookingId)!.status).toBe("confirmed");

  const token = signClientToken(booking.clientId, "review", REVIEW_EXPIRES);
  // A valid review token must not unlock the bookings page.
  await page.goto(`/my?token=${encodeURIComponent(token)}&locale=en`);
  await expect(page.locator("main").getByRole("alert")).toContainText(
    /invalid or has expired/i,
  );
  await expect(page.getByTestId("my-booking")).toHaveCount(0);

  await page.goto(
    `/review/${token}?booking=${booking.bookingId}&locale=en`,
  );
  const reason = page.getByTestId("review-not-eligible");
  await expect(reason).toContainText(/completed booking/i);
  await expect(reason).not.toContainText("Only a completed booking can be reviewed.");
  await expect(page.getByTestId("review-form")).toHaveCount(0);

  // The raw domain reason is mapped to a translated key on language switch.
  await localeLink(page, "HU").click();
  await expect(reason).toContainText(/befejezett foglalás/i);
  await expect(reason).not.toContainText(/completed booking/i);

  const denied = await request.post("/api/reviews", {
    data: {
      token,
      bookingId: booking.bookingId,
      rating: 5,
      text: "Too early",
    },
  });
  expect(denied.status()).toBe(409);
  expect((await denied.json()).error).toMatch(/completed booking/i);

  const reviews = await restRows<ReviewRow>(request, "reviews");
  expect(reviews.some((row) => row.booking_id === booking.bookingId)).toBe(false);
});

test("a phone-only client gets a WhatsApp signed link and can review with it", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  // No email in the payload: delivery must be WhatsApp and the signed link
  // must be embedded in the message, as the only way in for this client.
  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 303"),
  );
  expect(booking.delivery).toBe("whatsapp");
  expect(booking.whatsappText).toContain(booking.signedLink);
  expect(booking.whatsappUrl).toContain("wa.me/");

  const clients = await restRows<ClientRow>(request, "clients");
  const client = clients.find((row) => row.id === booking.clientId);
  expect(client, "the phone-only client row must exist").toBeDefined();
  expect(client!.email).toBeNull();
  expect(client!.phone_e164).toBe("+40771010303");

  await completeBooking(request, booking.bookingId);
  await page.goto(withLocale(booking.signedLink));
  await expect(page.getByTestId("my-booking")).toBeVisible();
  await page.getByTestId("review-link").click();
  await submitReview(page, "5", "Phone-only but verified.");

  const reviews = await restRows<ReviewRow>(request, "reviews");
  expect(
    reviews.some(
      (row) =>
        row.booking_id === booking.bookingId &&
        row.client_id === booking.clientId &&
        row.text === "Phone-only but verified.",
    ),
  ).toBe(true);
});

test("a malformed percent escape in a review link never becomes a 500", async ({
  page,
}) => {
  // Next may reject the bad escape itself (400) or hand it to the page, which
  // now uses the already-decoded param directly. Neither path may 500.
  const response = await page.goto("/review/%ZZ?locale=en");
  expect(response?.status(), "a bad token must not 500").toBeLessThan(500);
});

test("switching language keeps the signed token and booking on /my and /review", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);
  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 404"),
  );
  await completeBooking(request, booking.bookingId);

  await page.goto(withLocale(booking.signedLink));
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByTestId("my-booking")).toContainText("Completed");

  const signedToken = new URL(booking.signedLink).searchParams.get("token");
  expect(signedToken, "the portal link must carry a signed token").toBeTruthy();
  const myHuHref = await localeLink(page, "HU").getAttribute("href");
  expect(myHuHref).toContain(`token=${encodeURIComponent(signedToken!)}`);
  await localeLink(page, "HU").click();
  await expect(page).toHaveURL(/locale=hu/);
  await expect(page).toHaveURL(/token=/);
  await expect(page.getByRole("heading", { name: "A foglalásaim" })).toBeVisible();
  await expect(page.getByTestId("my-booking")).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);

  await page.getByTestId("review-link").click();
  await expect(page.getByTestId("review-form")).toBeVisible();
  await expect(page.getByTestId("review-context")).toContainText(
    "Restore by Maya",
  );
  const reviewUrl = new URL(page.url());
  expect(reviewUrl.searchParams.get("booking")).toBe(booking.bookingId);
  const pathToken = tokenInPath(page.url());
  const reviewEnHref = await localeLink(page, "EN").getAttribute("href");
  expect(reviewEnHref).toContain(`booking=${booking.bookingId}`);
  expect(reviewEnHref).toContain(pathToken);

  await localeLink(page, "EN").click();
  const after = new URL(page.url());
  expect(after.pathname).toBe(reviewUrl.pathname);
  expect(after.searchParams.get("booking")).toBe(booking.bookingId);
  expect(after.searchParams.get("locale")).toBe("en");
  await expect(page.getByTestId("review-form")).toBeVisible();
  await expect(page.getByTestId("review-not-eligible")).toHaveCount(0);
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test("the review form is a keyboard-operable star group with a live 10-character counter", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);
  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 505"),
  );
  await completeBooking(request, booking.bookingId);
  await page.goto(withLocale(booking.signedLink));
  await page.getByTestId("review-link").click();
  await page.waitForLoadState("networkidle");

  const stars = page.getByRole("radio");
  await expect(stars).toHaveCount(5);
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(page.locator("select")).toHaveCount(0);

  await stars.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "2 stars" })).toBeChecked();

  const counter = page.getByTestId("review-counter");
  const submit = page.getByRole("button", { name: "Submit review" });
  await expect(counter).toContainText("0/10");
  await expect(submit).toBeDisabled();
  await page.getByLabel("Message").fill("Too short");
  await expect(counter).toContainText("9/10");
  await expect(submit).toBeDisabled();

  const message = "Great session, thank you.";
  await page.getByLabel("Message").fill(message);
  await expect(counter).toContainText(`${message.length}/10`);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByTestId("review-success")).toBeVisible();
  await expect(
    page
      .getByTestId("review-success")
      .getByRole("link", { name: "View profile" }),
  ).toHaveAttribute("href", /\/p\/restore-by-maya\?locale=en/);
});

test("the portal confirms cancellation and reschedules with the shared pickers", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);
  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 606"),
  );
  await page.goto(withLocale(booking.signedLink));

  const controls = page
    .getByTestId("my-booking")
    .filter({ hasText: "Restore by Maya" })
    .getByTestId("booking-controls");
  await controls.getByRole("button", { name: "Cancel" }).click();
  await expect(
    controls.getByRole("button", { name: "Confirm cancellation" }),
  ).toBeVisible();
  await controls.getByRole("button", { name: "Keep booking" }).click();
  await expect(
    controls.getByRole("button", { name: "Confirm cancellation" }),
  ).toHaveCount(0);

  let rows = await restRows<BookingRow>(request, "bookings");
  expect(rows.find((row) => row.id === booking.bookingId)!.status).toBe(
    "confirmed",
  );

  await controls.getByRole("button", { name: "Reschedule", exact: true }).click();
  await expect(controls.getByTestId("day-strip")).toBeVisible();
  await expect(controls.getByTestId("slot-list")).toBeVisible();
  await controls.getByTestId("booking-slot-row").first().click();
  const [patched] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes(`/api/bookings/${booking.bookingId}`) &&
        response.request().method() === "PATCH",
    ),
    controls.getByRole("button", { name: "Confirm reschedule" }).click(),
  ]);
  expect(patched.ok(), await patched.text()).toBe(true);

  rows = await restRows<BookingRow>(request, "bookings");
  expect(rows.find((row) => row.id === booking.bookingId)!.status).toBe(
    "cancelled",
  );
  expect(
    rows.find(
      (row) =>
        row.status === "confirmed" &&
        row.client_id === booking.clientId &&
        row.profile_id === profile.id &&
        row.start_at !== startAt,
    ),
    "a confirmed replacement booking must exist",
  ).toBeDefined();
});

test("at 375px the mobile bookings tab follows a review link with a valid token", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);
  const booking = await book(
    request,
    bookingBody(profile.id, service.id, startAt, "0771 010 707"),
  );
  await completeBooking(request, booking.bookingId);

  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(withLocale(booking.signedLink, "ro"));
  await page.getByTestId("review-link").click();
  await expect(page.getByTestId("review-form")).toBeVisible();

  const reviewToken = tokenInPath(page.url());
  expect(
    verifyClientTokenForPurpose(reviewToken, "review"),
    "the review link carries a review-purpose token",
  ).not.toBeNull();

  const tabs = page.getByTestId("bottom-nav").getByRole("link");
  await expect(tabs).toHaveCount(3);
  for (const index of [0, 1]) {
    const href = await tabs.nth(index).getAttribute("href");
    const url = new URL(href ?? "", page.url());
    expect(url.pathname, "public tabs lead to the catalog").toBe("/");
    expect(url.searchParams.has("token"), "no signed token in a public URL").toBe(
      false,
    );
    expect(url.searchParams.has("booking"), "no booking id in a public URL").toBe(
      false,
    );
    expect(url.searchParams.get("locale")).toBe("ro");
  }

  const bookingsTab = page.getByTestId("bottom-nav").getByRole("link", {
    name: "Rezervări",
  });
  const bookingsHref = await bookingsTab.getAttribute("href");
  const bookingsUrl = new URL(bookingsHref ?? "", page.url());
  expect(bookingsUrl.pathname).toBe("/my");
  const portalToken = bookingsUrl.searchParams.get("token");
  expect(
    verifyClientTokenForPurpose(portalToken ?? "", "bookings"),
    "the tab carries a bookings-purpose token, not the review token",
  ).not.toBeNull();
  expect(portalToken).not.toBe(reviewToken);

  await bookingsTab.click();
  await expect(page).toHaveURL(/\/my/);
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  await expect(page.getByTestId("my-booking")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("token")).toBe(portalToken);

  for (const index of [0, 1]) {
    const href = await tabs.nth(index).getAttribute("href");
    const url = new URL(href ?? "", page.url());
    expect(url.searchParams.has("token"), "no signed token on /my public tabs").toBe(
      false,
    );
  }
});
