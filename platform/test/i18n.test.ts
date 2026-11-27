import { describe, expect, it } from "vitest";
import { isLocale, t } from "../src/lib/i18n/messages";

describe("UI chrome translations", () => {
  it("gives each supported locale distinct catalog labels", () => {
    const labels = ["ro", "hu", "en"].map((locale) =>
      t(locale as "ro" | "hu" | "en", "catalog.title"),
    );
    expect(new Set(labels).size).toBe(3);
  });

  it("covers the catalog, profile, booking and review screens", () => {
    for (const key of [
      "nav.catalog",
      "catalog.empty",
      "profile.services",
      "profile.reviews",
      "profile.complementary.title",
      "booking.confirmation",
      "review.submit",
    ]) {
      expect(t("en", key)).not.toBe(key);
    }
  });

  it("falls back to the key for unknown strings and validates locales", () => {
    expect(t("ro", "missing.key")).toBe("missing.key");
    expect(isLocale("hu")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });
});
