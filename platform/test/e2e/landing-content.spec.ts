import { expect, test } from "./fixtures";
import { BRAND } from "../../src/lib/brand";
import { FAQ_ITEMS } from "../../src/lib/content";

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
