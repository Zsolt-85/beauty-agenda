import { expect, test } from "@playwright/test";
import { BRAND } from "../../src/lib/brand";

test("skip link and server-rendered language work on a shared link", async ({
  page,
}) => {
  await page.goto("/?locale=hu");
  await expect(page.locator("html")).toHaveAttribute("lang", "hu");

  const skip = page.getByRole("link", { name: "Ugrás a tartalomhoz" });
  await expect(skip).toHaveAttribute("href", "#main-content");
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await skip.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("header reads the brand config and keeps filters on a language switch", async ({
  page,
}) => {
  await page.goto("/?locale=en&category=massage");
  const wordmark = page.locator("header a").first();
  await expect(wordmark).toContainText(BRAND.first);
  await expect(wordmark).toContainText(BRAND.last);
  await expect(
    page.getByTestId("language-switcher").getByRole("link", { name: "RO" }),
  ).toHaveAttribute("href", "/?category=massage&locale=ro");

  await page
    .getByTestId("language-switcher")
    .getByRole("link", { name: "HU" })
    .click();
  await expect(page).toHaveURL(/\?category=massage&locale=hu/);
  await expect(page.locator("html")).toHaveAttribute("lang", "hu");
});

test("mobile bottom navigation has three tabs and hides on desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/?locale=en");
  const bottom = page.getByTestId("bottom-nav");
  await expect(bottom).toBeVisible();
  await expect(bottom.getByRole("link")).toHaveCount(3);
  await expect(bottom.getByRole("link", { name: "Bookings" })).toHaveAttribute(
    "href",
    "/my?locale=en",
  );

  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(bottom).toBeHidden();
  await expect(page.getByTestId("language-switcher")).toBeVisible();
});
