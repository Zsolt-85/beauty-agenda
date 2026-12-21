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

  it("uses the corrected wording in every locale", () => {
    expect(t("ro", "register.form.proofUrl")).toBe("Link către dovadă");
    expect(t("ro", "my.review")).toBe("Lasă o recenzie");
    expect(t("ro", "review.reason.notOwner")).toBe(
      "Doar clientul care a făcut programarea poate lăsa o recenzie.",
    );
    expect(t("hu", "booking.error.phone")).toBe(
      "A telefonszámnak román mobil számnak kell lennie.",
    );
    expect(t("hu", "register.category.nails")).toBe("Körömápolás");
    expect(t("hu", "catalog.hero.subtitle")).toContain("szabad időpontokat");
    expect(t("en", "catalog.hero.subtitle")).toContain("real availability");
    expect(t("en", "profile.service.reserve")).toBe("Book");
  });

  it("falls back to the key for unknown strings and validates locales", () => {
    expect(t("ro", "missing.key")).toBe("missing.key");
    expect(isLocale("hu")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });
});
