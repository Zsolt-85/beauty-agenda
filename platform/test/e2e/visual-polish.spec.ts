import { expect, test } from "./fixtures";
import { IMG } from "../../src/lib/images";

/**
 * Regression tests for the facelift review: card photos must not overflow
 * their mosaic, generated images must not carry a baked white canvas band,
 * and the catalog search form must not repeat or mislabel its hints.
 */

test("mobile header keeps help beside the language switcher", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?locale=ro");

  const help = await page.getByTestId("help-button").boundingBox();
  const langs = await page.getByTestId("language-switcher").boundingBox();
  expect(help).not.toBeNull();
  expect(langs).not.toBeNull();
  expect(Math.abs(help!.y - langs!.y)).toBeLessThan(16);
});

test("mobile badge strip is a designed footer with the wordmark", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?locale=ro");
  const dock = page.locator(".badge-dock");
  await expect(dock).toBeVisible();
  await expect(dock).toContainText("AGENDA");
});

test("catalog filter tip sits on the same line as its label", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?locale=ro");
  const label = page.locator('label[for="category-filter"]');
  const tip = page.locator('label[for="category-filter"] ~ span');
  const l = await label.boundingBox();
  const t = await tip.boundingBox();
  expect(l).not.toBeNull();
  expect(t).not.toBeNull();
  expect(Math.abs(l!.y - t!.y)).toBeLessThan(14);
});

test("provider card photos stay inside the mosaic and above the text", async ({ page }) => {
  await page.goto("/");
  const card = page.locator('[data-testid="catalog-grid"] li').first();
  await card.scrollIntoViewIfNeeded();

  const geometry = await card.evaluate((node) => {
    const mosaic = node.querySelector("[class*=mosaic]") as HTMLElement;
    const body = node.querySelector("[class*=body]") as HTMLElement;
    const images = Array.from(mosaic.querySelectorAll("img"));
    const m = mosaic.getBoundingClientRect();
    const b = body.getBoundingClientRect();
    return {
      mosaicBottom: m.bottom,
      bodyTop: b.top,
      imageBottoms: images.map((image) => image.getBoundingClientRect().bottom),
    };
  });

  expect(geometry.bodyTop).toBeGreaterThanOrEqual(geometry.mosaicBottom - 1);
  for (const bottom of geometry.imageBottoms) {
    expect(bottom).toBeLessThanOrEqual(geometry.mosaicBottom + 1);
  }
});

test("catalog imagery has no baked white canvas band", async ({ page }) => {
  await page.goto("/");
  const whiteRatios = await page.evaluate(async () => {
    const urls = Array.from(document.querySelectorAll("img")).map((img) => img.src);
    const ratios: number[] = [];
    for (const url of urls) {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob());
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0);
      const start = Math.floor(bitmap.height * 0.8);
      const data = ctx.getImageData(0, start, bitmap.width, bitmap.height - start).data;
      let white = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245) white++;
      }
      ratios.push(white / (data.length / 4));
    }
    return ratios;
  });

  expect(whiteRatios.length).toBeGreaterThan(0);
  for (const ratio of whiteRatios) {
    expect(ratio).toBeLessThan(0.1);
  }
});

test("each provider card leads with imagery for its own category", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator('[data-testid="catalog-profile"]');
  const entries = await cards.evaluateAll((nodes) =>
    nodes.map((node) => ({
      category: (node.querySelector("[class*=Badge_badge]")?.textContent ?? "").trim(),
      lead: node.querySelector("img")?.getAttribute("src") ?? "",
    })),
  );

  expect(entries.length).toBeGreaterThan(0);
  for (const entry of entries) {
    const expected = (IMG as Record<string, string>)[entry.category];
    expect(expected, `image for category ${entry.category}`).toBeDefined();
    expect(entry.lead).toContain(expected);
  }
});

test("catalog search has one clear hint per field", async ({ page }) => {
  await page.goto("/");
  const form = page.locator("#catalog-filters");
  const text = (await form.innerText()).toLowerCase();

  expect(text).not.toContain("serviciu sau specialist");
  const cityMentions = text.split("orașul tău").length - 1;
  expect(cityMentions).toBeLessThanOrEqual(1);
  await expect(form.locator("#category-filter")).toBeVisible();
  await expect(form.locator("#city-filter")).toBeVisible();
});
