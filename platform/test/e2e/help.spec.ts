import { expect, test } from "./fixtures";
import { signProviderToken } from "../../src/lib/signed-links";

const PROFILE = "a0000000-0000-4000-8000-000000000001";

for (const [name, path] of [
  ["catalog", "/?locale=ro"],
  ["profile", "/p/restore-by-maya?locale=ro"],
  ["booking", `/book/${PROFILE}?locale=ro`],
  [
    "pro",
    `/pro?locale=ro&token=${signProviderToken(PROFILE, new Date(Date.now() + 86400000))}`,
  ],
] as const) {
  test(`help button explains ${name} in a dismissible panel`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    if (name === "booking") {
      await page.getByRole("button", { name: "Închide" }).click();
    }

    await page.getByTestId("help-button").click();
    const panel = page.getByTestId("help-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("heading")).toBeVisible();
    expect(await panel.locator("ol li").count()).toBeGreaterThanOrEqual(3);
    await page.getByTestId("help-got-it").click();
    await expect(panel).toBeHidden();

    await page.getByTestId("help-button").click();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });
}

test("help control stays out of the Netlify badge strip at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/?locale=ro");
  const atBadge = await page.evaluate(() => {
    const el = document.elementFromPoint(innerWidth - 98, innerHeight - 32);
    return {
      id: el?.id ?? "",
      isHelp: Boolean(el?.closest("[data-testid='help-button'], [data-testid='help-panel']")),
    };
  });
  expect(atBadge.isHelp).toBe(false);
});
