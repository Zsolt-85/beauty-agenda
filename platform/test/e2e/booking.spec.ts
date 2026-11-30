import { expect, test, type APIRequestContext, type Page } from "./fixtures";
import { formatDateTime } from "../../src/lib/format";
import { t } from "../../src/lib/i18n/messages";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };

interface AdminRow {
  id: string;
  business_name: string;
  status: string;
  [key: string]: unknown;
}

interface AdminPayload {
  profiles: AdminRow[];
  services: Array<{
    id: string;
    profile_id: string;
    name: string;
    duration_min: number;
    price_display: string;
  }>;
  availabilityRules: Array<{
    profile_id: string;
    weekday: number;
    slot_minutes: number;
  }>;
}

interface BookingRow {
  id: string;
  client_id: string;
  profile_id: string;
  service_id: string;
  start_at: string;
  end_at: string;
  status: "confirmed" | "completed" | "cancelled";
}

interface ClientRow {
  id: string;
  phone_e164: string;
  email: string | null;
  locale: string;
  origin_profile_id: string | null;
}

interface BookingResponse {
  bookingId: string;
  signedLink: string;
  whatsappText?: string;
  whatsappUrl?: string;
}

async function adminState(request: APIRequestContext): Promise<AdminPayload> {
  const response = await request.get("/api/admin", { headers: adminHeaders });
  expect(response.status()).toBe(200);
  return (await response.json()) as AdminPayload;
}

/** Read-only fixture access with the service key; the browser can never do this. */
async function restRows<T>(request: APIRequestContext, table: string): Promise<T[]> {
  const response = await request.get(`${REST_BASE}/rest/v1/${table}`, {
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` },
  });
  expect(response.status(), `fixture read of ${table}`).toBe(200);
  return (await response.json()) as T[];
}

async function restInsert(
  request: APIRequestContext,
  table: string,
  row: Record<string, unknown>,
): Promise<{ id: string }> {
  const response = await request.post(`${REST_BASE}/rest/v1/${table}`, {
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` },
    data: row,
  });
  expect(response.status(), `fixture insert into ${table}`).toBe(201);
  return ((await response.json()) as Array<{ id: string }>)[0];
}

function maya(state: AdminPayload): AdminRow {
  const profile = state.profiles.find((row) => row.business_name === "Restore by Maya");
  expect(profile, "seeded Maya profile is missing").toBeDefined();
  expect(profile!.status).toBe("active");
  return profile!;
}

function mayaService(state: AdminPayload): AdminPayload["services"][number] {
  const service = state.services.find((row) => row.profile_id === maya(state).id);
  expect(service, "seeded Maya service is missing").toBeDefined();
  return service!;
}

/** Pick a generated slot nobody has booked yet, so each test is independent. */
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

async function postBooking(
  request: APIRequestContext,
  body: Record<string, unknown>,
) {
  return request.post("/api/bookings", { data: body });
}

function tokenFrom(signedLink: string): string {
  const token = new URL(signedLink).searchParams.get("token");
  expect(token, "signed link must carry a token").toBeTruthy();
  return token!;
}

// The shared auto fixture in ./fixtures resets seeded availability before
// every e2e test, so a prior spec can never exhaust this spec's slot supply.

async function focusedInside(page: Page, selector: string): Promise<boolean> {
  return page.evaluate(
    (target) => Boolean(document.activeElement?.closest(target)),
    selector,
  );
}

/** Resolve a design token to the computed color the browser actually paints. */
async function tokenColor(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${name})`;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, token);
}

function bookingBody(
  profileId: string,
  serviceId: string,
  startAt: string,
  phone = "0770 441 923",
  email?: string,
) {
  return {
    profileId,
    serviceId,
    startAt,
    name: "Test Client",
    phone,
    ...(email === undefined ? {} : { email }),
    locale: "en",
  };
}

test("a client books a generated slot and receives a signed link and complementary suggestions", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  await expect(page.getByLabel(/card|payment|invoice|deposit|fee/i)).toHaveCount(0);
  await page.getByLabel("Service").selectOption(service.id);
  await page.getByLabel("Available time").selectOption(startAt);
  await page.getByLabel("Name").fill("Test Client");
  await page.getByLabel("Phone").fill("0770 441 923");
  await page.getByRole("button", { name: "Confirm booking" }).click();

  const confirmation = page.getByTestId("booking-confirmation");
  await expect(confirmation).toContainText(/appointment is confirmed/i);
  await expect(confirmation).toHaveAttribute("aria-live", "polite");
  await expect(confirmation).toContainText(profile.business_name);
  await expect(confirmation).toContainText(service.name);
  await expect(confirmation).toContainText(formatDateTime(startAt, "en"));
  await expect(confirmation).toContainText(t("en", "booking.confirmation.pay"));
  expect(
    await focusedInside(page, '[data-testid="booking-confirmation"]'),
    "focus moves into the confirmation",
  ).toBe(true);
  const copy = confirmation.getByRole("button", { name: t("en", "booking.copy") });
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(confirmation).toContainText(t("en", "booking.copied"));
  const link = page.getByTestId("booking-signed-link");
  await expect(link).toBeVisible();
  expect(await link.getAttribute("href")).toContain("token=");
  const whatsapp = page.getByTestId("booking-whatsapp-link");
  await expect(whatsapp).toBeVisible();
  expect(await whatsapp.getAttribute("href")).toContain("wa.me/");

  // The shared ComplementaryServices component is mounted on the confirmation.
  await expect(page.getByTestId("complementary-suggestion")).toContainText([
    "Nails by Andreea",
  ]);

  const row = (await restRows<BookingRow>(request, "bookings")).find(
    (booking) =>
      booking.profile_id === profile.id && booking.start_at === startAt,
  );
  expect(row, "the confirmed booking row must exist").toBeDefined();
  expect(row!.status).toBe("confirmed");
  expect(row!.service_id).toBe(service.id);
  expect(tokenFrom(await link.getAttribute("href") ?? "")).toBeTruthy();
});

test("the booking dialog is a 560px modal that moves and restores focus", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);

  await page.goto(`/book/${profile.id}?locale=en`);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  expect((await dialog.boundingBox())?.width, "the dialog is 560px wide").toBe(560);

  const backdropColor = await dialog
    .locator("..")
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(backdropColor, "the backdrop is dimmed with the design token").toBe(
    await tokenColor(page, "--color-backdrop"),
  );
  expect(await focusedInside(page, '[role="dialog"]')).toBe(true);

  // Single-service booking: no inert "add another service" affordance.
  await expect(
    page.getByRole("button", { name: /add another|another service/i }),
  ).toHaveCount(0);
  await expect(page.getByLabel(/card|payment|invoice|deposit|fee/i)).toHaveCount(0);

  await expect(page.getByTestId("day-strip")).toBeVisible();
  const selected = page.getByTestId("booking-day-selected");
  await expect(selected).toHaveCount(1);
  const circleColor = await selected.evaluate(
    (node) => getComputedStyle(node).backgroundColor,
  );
  expect(circleColor, "the selected day is a pine circle").toBe(
    await tokenColor(page, "--color-primary"),
  );

  await expect(page.getByTestId("booking-timezone")).toBeVisible();
  await expect(page.getByTestId("booking-slot-row").first()).toContainText(
    service.price_display,
  );

  const phone = page.getByLabel("Phone");
  await expect(phone).toHaveAttribute("type", "tel");
  await expect(phone).toHaveAttribute("inputmode", "tel");

  // The native select is only a test/a11y compatibility hook: assistive tech
  // and keyboard users must get the designed SlotList rows instead.
  const slotShim = page.getByLabel("Available time");
  await expect(slotShim).toHaveAttribute("tabindex", "-1");
  expect(
    await slotShim.evaluate((node) =>
      Boolean(node.closest('[aria-hidden="true"]')),
    ),
    "the mirror select is hidden from assistive tech",
  ).toBe(true);

  // The focus trap keeps Tab/Shift+Tab inside and wraps first <-> last.
  const closeButton = dialog.getByRole("button", {
    name: t("en", "common.close"),
  });
  const submit = dialog.getByRole("button", {
    name: t("en", "booking.form.submit"),
  });
  await submit.focus();
  await page.keyboard.press("Tab");
  expect(
    await focusedInside(page, '[role="dialog"]'),
    "Tab stays inside the dialog",
  ).toBe(true);
  await expect(closeButton, "Tab wraps to the first control").toBeFocused();
  await closeButton.focus();
  await page.keyboard.press("Shift+Tab");
  expect(
    await focusedInside(page, '[role="dialog"]'),
    "Shift+Tab stays inside the dialog",
  ).toBe(true);
  await expect(submit, "Shift+Tab wraps to the last control").toBeFocused();

  const trigger = page.getByTestId("booking-open");
  // First close: the dialog opened on mount, with no trigger click beforehand.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger, "first close returns focus to the trigger").toBeFocused();

  await trigger.click();
  await expect(dialog).toBeVisible();
  expect(await focusedInside(page, '[role="dialog"]')).toBe(true);
  await dialog.locator("..").click({ position: { x: 4, y: 4 } });
  await expect(dialog).toHaveCount(0);
  await expect(trigger, "backdrop close returns focus to the trigger").toBeFocused();
});

test("at 375px the day strip keeps 44px targets and 8px gaps by scrolling inside the dialog", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`/book/${profile.id}?locale=en`);

  const strip = page.getByTestId("day-strip");
  await expect(strip).toBeVisible();
  const days = page.getByTestId("booking-day");
  expect(await days.count(), "the full seven-day strip is rendered").toBe(7);
  const boxes = await days.evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { x: rect.x, width: rect.width, height: rect.height };
    }),
  );
  for (const box of boxes) {
    expect(box.width, "day target width").toBeGreaterThanOrEqual(44);
    expect(box.height, "day target height").toBeGreaterThanOrEqual(44);
  }
  const ordered = [...boxes].sort((a, b) => a.x - b.x);
  for (let index = 1; index < ordered.length; index += 1) {
    const gap = ordered[index].x - (ordered[index - 1].x + ordered[index - 1].width);
    expect(gap, "adjacent day targets keep an 8px gap").toBeGreaterThanOrEqual(7.99);
  }
  const circle = await page.getByTestId("booking-day-selected").boundingBox();
  expect(circle?.width, "the selected circle is a 44px target").toBeGreaterThanOrEqual(44);
  expect(circle?.height, "the selected circle is a 44px target").toBeGreaterThanOrEqual(44);

  // Seven targets do not fit a 375px dialog: the strip scrolls, not the page.
  const sizes = await strip.evaluate((node) => ({
    scrollWidth: node.scrollWidth,
    clientWidth: node.clientWidth,
  }));
  expect(sizes.scrollWidth, "the strip needs horizontal scrolling").toBeGreaterThan(
    sizes.clientWidth,
  );
  const scrolled = await strip.evaluate((node) => {
    node.scrollLeft = 120;
    return node.scrollLeft;
  });
  expect(scrolled, "the strip scrolls inside the dialog").toBeGreaterThan(0);
  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(overflow.document, "no page-level horizontal scroll").toBeLessThanOrEqual(
    overflow.viewport,
  );
});

test("two concurrent requests for one slot yield exactly one booking and one 409", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  const [first, second] = await Promise.all([
    postBooking(
      request,
      bookingBody(profile.id, service.id, startAt, "0770 441 923"),
    ),
    postBooking(
      request,
      bookingBody(profile.id, service.id, startAt, "0740 111 222"),
    ),
  ]);

  const statuses = [first.status(), second.status()].sort();
  expect(statuses).toEqual([201, 409]);
  const conflict = first.status() === 409 ? first : second;
  expect((await conflict.json()).error).toMatch(/no longer available/i);

  const booked = (await restRows<BookingRow>(request, "bookings")).filter(
    (booking) =>
      booking.profile_id === profile.id &&
      booking.start_at === startAt &&
      booking.status !== "cancelled",
  );
  expect(booked).toHaveLength(1);
});

test("an invalid phone is rejected with 422 and creates no booking", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  const before = (await restRows<BookingRow>(request, "bookings")).length;
  const response = await postBooking(
    request,
    bookingBody(profile.id, service.id, startAt, "+1 555 0100"),
  );
  expect(response.status()).toBe(422);
  expect((await response.json()).error).toMatch(/romanian mobile/i);
  expect((await restRows<BookingRow>(request, "bookings")).length).toBe(before);
});

test("a signed token cancels a booking but keeps the row for audit, freeing the slot", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);

  const created = await postBooking(
    request,
    bookingBody(profile.id, service.id, startAt),
  );
  expect(created.status()).toBe(201);
  const { bookingId, signedLink } = (await created.json()) as BookingResponse;
  const token = tokenFrom(signedLink);

  const denied = await request.patch(`/api/bookings/${bookingId}`, {
    data: { token: `${token}tampered`, action: "cancel" },
  });
  expect([401, 403]).toContain(denied.status());

  const cancelled = await request.patch(`/api/bookings/${bookingId}`, {
    data: { token, action: "cancel" },
  });
  expect(cancelled.status()).toBe(200);

  const rows = await restRows<BookingRow>(request, "bookings");
  expect(rows.find((booking) => booking.id === bookingId)!.status).toBe("cancelled");

  const rebooked = await postBooking(
    request,
    bookingBody(profile.id, service.id, startAt, "0740 111 222"),
  );
  expect(rebooked.status()).toBe(201);
});

test("a signed token reschedules a booking without leaving two active rows", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const firstStart = await freeSlot(request, page, profile.id);
  const allOptions = await page
    .getByLabel("Available time")
    .locator("option")
    .evaluateAll((options) =>
      options
        .map((option) => (option as HTMLOptionElement).value)
        .filter((value) => value !== ""),
    );
  const newStart = allOptions.find((value) => value !== firstStart);
  expect(newStart, "two generated slots are needed for rescheduling").toBeDefined();

  const created = await postBooking(
    request,
    bookingBody(profile.id, service.id, firstStart),
  );
  expect(created.status()).toBe(201);
  const { bookingId, signedLink } = (await created.json()) as BookingResponse;

  const response = await request.patch(`/api/bookings/${bookingId}`, {
    data: { token: tokenFrom(signedLink), action: "reschedule", startAt: newStart },
  });
  expect(response.status()).toBe(200);
  const payload = (await response.json()) as { bookingId: string };
  expect(payload.bookingId).not.toBe(bookingId);

  const rows = (await restRows<BookingRow>(request, "bookings")).filter(
    (booking) =>
      booking.profile_id === profile.id &&
      [firstStart, newStart].includes(booking.start_at),
  );
  expect(rows.find((booking) => booking.id === bookingId)!.status).toBe("cancelled");
  expect(rows.find((booking) => booking.id === payload.bookingId)!.status).toBe(
    "confirmed",
  );
});

test("a legacy service whose duration differs from the rule slot still books the generated slot's end", async ({
  page,
  request,
}) => {
  const state = await adminState(request);
  const profile = maya(state);
  const rule = state.availabilityRules.find((row) => row.profile_id === profile.id);
  expect(rule, "Maya's seeded availability rule is missing").toBeDefined();

  // 30-minute display duration on a 60-minute slot grid: the booking interval
  // must come from the generated slot, not from service.duration_min.
  const durationMin = Math.max(1, rule!.slot_minutes - 30);
  const name = `Legacy ${durationMin} min massage`;
  let serviceId = state.services.find(
    (row) => row.profile_id === profile.id && row.name === name,
  )?.id;
  if (!serviceId) {
    // Admin writes now enforce duration_min = slot_minutes, so this legacy
    // mismatch must be seeded through the service-role fixture instead.
    const rejected = await request.post("/api/admin", {
      headers: adminHeaders,
      data: {
        action: "addService",
        profileId: profile.id,
        name,
        description: "Display-only duration mismatch fixture.",
        durationMin,
        priceDisplay: "90 lei",
      },
    });
    expect(rejected.status()).toBe(422);
    serviceId = (
      await restInsert(request, "services", {
        profile_id: profile.id,
        name,
        description: "Display-only duration mismatch fixture.",
        duration_min: durationMin,
        price_display: "90 lei",
        active: true,
      })
    ).id;
  }
  expect(serviceId, "fixture service was not created").toBeTruthy();

  const startAt = await freeSlot(request, page, profile.id);
  const created = await postBooking(
    request,
    bookingBody(profile.id, serviceId!, startAt),
  );
  const body = (await created.json()) as BookingResponse & { error?: string };
  expect(created.status(), JSON.stringify(body)).toBe(201);

  const row = (await restRows<BookingRow>(request, "bookings")).find(
    (booking) => booking.id === body.bookingId,
  );
  expect(row, "the booking row must exist").toBeDefined();
  expect(row!.end_at).toBe(
    new Date(Date.parse(startAt) + rule!.slot_minutes * 60_000).toISOString(),
  );
  expect(row!.end_at).not.toBe(
    new Date(Date.parse(startAt) + durationMin * 60_000).toISOString(),
  );
});

test("an existing client's email and locale are unchanged by a booking request", async ({
  page,
  request,
}) => {
  const phoneE164 = "+40799999002";
  const before = await restRows<ClientRow>(request, "clients");
  let client = before.find((row) => row.phone_e164 === phoneE164);
  if (!client) {
    const inserted = await restInsert(request, "clients", {
      phone_e164: phoneE164,
      email: "original@example.com",
      locale: "ro",
      origin_profile_id: null,
      attributed_at: null,
    });
    client = (await restRows<ClientRow>(request, "clients")).find(
      (row) => row.id === inserted.id,
    );
  }
  expect(client, "fixture client was not created").toBeDefined();

  const state = await adminState(request);
  const profile = maya(state);
  const service = mayaService(state);
  const startAt = await freeSlot(request, page, profile.id);
  const response = await postBooking(
    request,
    {
      ...bookingBody(
        profile.id,
        service.id,
        startAt,
        "0799 999 002",
        "replacement@example.com",
      ),
      locale: "hu",
    },
  );
  const body = (await response.json()) as BookingResponse & { error?: string };
  expect(response.status(), JSON.stringify(body)).toBe(201);

  const after = (await restRows<ClientRow>(request, "clients")).find(
    (row) => row.id === client!.id,
  );
  expect(after!.email).toBe("original@example.com");
  expect(after!.locale).toBe("ro");
  expect(after!.origin_profile_id).toBe(client!.origin_profile_id);
});
