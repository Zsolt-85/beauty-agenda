import { expect, test } from "./fixtures";
import { signProviderToken } from "../../src/lib/signed-links";

const PROFILE = "a0000000-0000-4000-8000-000000000001";
const REST = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";

function link() {
  return signProviderToken(PROFILE, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
}

async function expireAccess(request: { patch: Function }) {
  const response = await request.patch(`${REST}/rest/v1/profiles?id=eq.${PROFILE}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    data: { pro_access_until: new Date(Date.now() - 60_000).toISOString() },
  });
  expect(response.status()).toBe(200);
}

test("a fresh provider sees the seven-day countdown and a working desk", async ({ page }) => {
  await page.goto(`/pro?locale=ro&token=${link()}`);
  await expect(page.getByTestId("pro-desk")).toBeVisible();
  await expect(page.getByTestId("pro-countdown")).toContainText("7 zile");
  await expect(page.getByTestId("pro-stats")).toBeVisible();
  await expect(page.getByTestId("pro-services")).toBeVisible();
  expect(page.url()).not.toContain("token=");
});

test("expired access shows the transparent extend card but keeps the public profile live", async ({ page, request }) => {
  await expireAccess(request);
  await page.goto(`/pro?locale=ro&token=${link()}`);
  const card = page.getByTestId("pro-extend-card");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Cele 7 zile de probă s-au încheiat.");
  await expect(card).toContainText("20 $ pentru 30 de zile");
  expect(await card.locator("input").count()).toBe(1);

  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByRole("heading", { name: "Restore by Maya", exact: true })).toBeVisible();
});

test("expired access blocks writes through the API", async ({ request }) => {
  await expireAccess(request);
  const response = await request.post("/api/provider", {
    headers: { "x-provider-token": link() },
    data: {
      action: "addService",
      name: "Should not exist",
      durationMin: 60,
      priceDisplay: "50 lei",
    },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({ error: expect.stringContaining("expired") });
});

test("provider stats count cross-bookings from clients originally referred by this provider", async ({ request }) => {
  const serviceHeaders = {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    "content-type": "application/json",
  };
  const client = await request.post(`${REST}/rest/v1/clients`, {
    headers: serviceHeaders,
    data: {
      phone_e164: "+40779990011",
      locale: "ro",
      origin_profile_id: PROFILE,
      attributed_at: new Date().toISOString(),
    },
  });
  expect(client.status()).toBe(201);
  const clientId = (await client.json())[0].id;

  const booking = await request.post(`${REST}/rest/v1/bookings`, {
    headers: serviceHeaders,
    data: {
      client_id: clientId,
      profile_id: "a0000000-0000-4000-8000-000000000002",
      service_id: (await (await request.get(`${REST}/rest/v1/services?profile_id=eq.a0000000-0000-4000-8000-000000000002`, { headers: serviceHeaders })).json())[0].id,
      start_at: "2026-12-10T09:00:00.000Z",
      end_at: "2026-12-10T10:00:00.000Z",
      status: "completed",
      completed_at: "2026-12-10T10:00:00.000Z",
    },
  });
  expect(booking.status()).toBe(201);

  const desk = await request.get("/api/provider", { headers: { "x-provider-token": link() } });
  expect(desk.status()).toBe(200);
  expect((await desk.json()).stats.crossBookings).toBeGreaterThanOrEqual(1);
});

test("shows the salon address and encodes it in the map link", async ({ page, request }) => {
  const address = "Str. Mihai Viteazu 12, Bl. B";
  expect(
    (await request.patch(`${REST}/rest/v1/profiles?id=eq.${PROFILE}`, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
      data: { address },
    })).status(),
  ).toBe(200);

  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByText(address)).toBeVisible();
  const href = await page.getByTestId("area-map-link").getAttribute("href");
  expect(href).toContain("Str.%20Mihai%20Viteazu%2012%2C%20Bl.%20B");
});

test("registered business name never appears in public page source", async ({ request }) => {
  const secret = "SECRET-LEGAL-NAME-42";
  expect(
    (await request.patch(`${REST}/rest/v1/profiles?id=eq.${PROFILE}`, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
      data: { legal_name: secret },
    })).status(),
  ).toBe(200);

  const response = await request.get("/p/restore-by-maya?locale=ro");
  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain(secret);
});

test("Pro edits appear on the public profile and in catalog search", async ({ page }) => {
  await page.goto(`/pro?locale=ro&token=${link()}`);
  await page.getByTestId("pro-salon-name").fill("Maya Studio");
  await page.getByTestId("pro-owner-name").fill("Maya Pop");
  await page.getByTestId("pro-phone").fill("0770441923");
  await page.getByTestId("pro-category").selectOption("facial");
  await page.getByTestId("pro-city").fill("Cluj-Napoca");
  await page.getByTestId("pro-address").fill("Str. Mihai Viteazu 12");
  await page.getByTestId("pro-legal-name").fill("Maya Wellness SRL");
  await page.getByTestId("pro-save-profile").click();
  await expect(page.getByTestId("pro-salon-name")).toHaveValue("Maya Studio");

  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByRole("heading", { name: "Maya Studio", exact: true })).toBeVisible();

  await page.goto("/?city=Cluj-Napoca&locale=ro");
  await expect(page.getByText("Maya Studio")).toBeVisible();
});

test("a service added in the desk is audited with the provider actor", async ({ page, request }) => {
  await page.goto(`/pro?locale=ro&token=${link()}`);
  await page.getByTestId("pro-service-name").fill("Masaj de probă");
  await page.getByTestId("pro-service-duration").fill("60");
  await page.getByTestId("pro-service-price").fill("90 lei");
  await page.getByTestId("pro-add-service").click();
  await expect(page.getByTestId("pro-services")).toContainText("Masaj de probă");

  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByText("Masaj de probă")).toBeVisible();

  const admin = await request.get("/api/admin", {
    headers: { "x-admin-secret": ADMIN_SECRET },
  });
  const data = await admin.json();
  expect(
    data.adminActions.some(
      (row: { actor: string; action: string }) =>
        row.actor === `provider:${PROFILE}` && row.action === "add_service",
    ),
  ).toBe(true);
});
