import { expect, test } from "./fixtures";
import { signProviderToken } from "../../src/lib/signed-links";

const PROFILE = "a0000000-0000-4000-8000-000000000001";
const REST = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";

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

test("a service added in the desk appears on the public profile", async ({ page }) => {
  await page.goto(`/pro?locale=ro&token=${link()}`);
  await page.getByTestId("pro-service-name").fill("Masaj de probă");
  await page.getByTestId("pro-service-duration").fill("60");
  await page.getByTestId("pro-service-price").fill("90 lei");
  await page.getByTestId("pro-add-service").click();
  await expect(page.getByTestId("pro-services")).toContainText("Masaj de probă");

  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByText("Masaj de probă")).toBeVisible();
});
