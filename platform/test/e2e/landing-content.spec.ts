import { expect, test } from "./fixtures";
import { BRAND } from "../../src/lib/brand";
import { FAQ_ITEMS } from "../../src/lib/content";

const REST = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "e2e-service-role-key";
const PROFILE_ID = "a0000000-0000-4000-8000-000000000001";

/**
 * The landing page is being retired. Everything a visitor could do there must
 * remain reachable from the platform profile: direct contact, FAQ and gallery.
 */
test("provider profile keeps the landing page contact routes", async ({ page }) => {
  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByRole("link", { name: /whatsapp/i })).toHaveAttribute("href", BRAND.whatsapp);
  await expect(page.getByRole("link", { name: /sună|call/i })).toHaveAttribute("href", BRAND.phoneHref);
  await expect(page.getByRole("link", { name: /facebook/i })).toHaveAttribute("href", BRAND.facebook);
});

test("provider profile keeps all landing page FAQ answers", async ({ page }) => {
  await page.goto("/p/restore-by-maya?locale=ro");
  for (const item of FAQ_ITEMS) {
    await expect(page.getByText(item.question)).toBeVisible();
    const details = page.locator("details", { hasText: item.question });
    await details.locator("summary").click();
    await expect(details).toContainText(item.answer);
  }
});

test("a provider's own contact links override the brand fallback", async ({ page, request }) => {
  const whatsapp = "https://wa.me/40740111999?text=Salut";
  const response = await request.patch(`${REST}/rest/v1/profiles?id=eq.${PROFILE_ID}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    data: {
      contact: {
        phoneDisplay: "0040 701 111 999",
        whatsapp,
        facebook: "https://facebook.com/maya-custom",
      },
    },
  });
  expect(response.status()).toBe(200);

  await page.goto("/p/restore-by-maya?locale=ro");
  await expect(page.getByRole("link", { name: /whatsapp/i })).toHaveAttribute("href", whatsapp);
  await expect(page.getByRole("link", { name: /facebook/i })).toHaveAttribute("href", "https://facebook.com/maya-custom");
});

test("provider profile shows the real gallery photos, not only generic imagery", async ({ page }) => {
  await page.goto("/p/restore-by-maya?locale=ro");
  const gallery = page.getByTestId("provider-gallery");
  await expect(gallery.locator("img")).toHaveCount(4);
  for (const img of await gallery.locator("img").all()) {
    expect(await img.getAttribute("src")).toMatch(/\/images\/gallery-/);
  }
  const inputs = await page.locator("input, select, textarea").count();
  expect(inputs).toBe(0);
});
