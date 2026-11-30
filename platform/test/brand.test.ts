import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SiteHeader from "../src/components/site-header";
import { BRAND, wordmark } from "../src/lib/brand";
import { dictionary, LOCALES, t } from "../src/lib/i18n/messages";
import { formatDateTime } from "../src/lib/format";

const SRC = fileURLToPath(new URL("../src", import.meta.url));

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

const NEW_CHROME_KEYS = [
  "nav.skip",
  "nav.search",
  "nav.bookings",
  "nav.catalogShort",
  "common.close",
];

describe("brand configuration", () => {
  it("renders the wordmark from the product name so a rename is one edit", () => {
    const original = BRAND.productName;
    try {
      BRAND.productName = "Aurora Studio";
      expect(wordmark()).toBe("Aurora Studio");
    } finally {
      BRAND.productName = original;
    }
  });

  it("renders header chrome from the brand config, not a component literal", () => {
    const originalFirst = BRAND.first;
    const originalName = BRAND.productName;
    try {
      BRAND.first = "Aurora";
      BRAND.productName = "Aurora Studio";
      const html = renderToStaticMarkup(createElement(SiteHeader, { locale: "en" }));
      expect(html).toContain("Aurora");
      expect(html).toContain("Aurora Studio");
    } finally {
      BRAND.first = originalFirst;
      BRAND.productName = originalName;
    }
  });

  it("keeps the product name literal out of route and component JSX", () => {
    const offenders = [...tsxFiles(join(SRC, "app")), ...tsxFiles(join(SRC, "components"))]
      .filter((file) => readFileSync(file, "utf8").includes("Beauty Agenda"));
    expect(offenders).toEqual([]);
  });
});

describe("site shell links", () => {
  it("preserves every passed parameter, including signed tokens, in each language link", () => {
    const html = renderToStaticMarkup(
      createElement(SiteHeader, {
        locale: "en" as const,
        pathname: "/my",
        params: { token: "signed-abc", booking: "booking-42", category: "massage" },
      }),
    );
    const switcher = html.match(
      /<nav[^>]*data-testid="language-switcher"[^>]*>[\s\S]*?<\/nav>/,
    );
    expect(switcher).not.toBeNull();
    const languageLinks = [
      ...(switcher?.[0] ?? "").matchAll(/href="([^"]+)"/g),
    ].map((match) => match[1]);
    expect(languageLinks).toHaveLength(LOCALES.length);

    for (const href of languageLinks) {
      const url = new URL(href.replaceAll("&amp;", "&"), "https://example.test");
      expect(url.searchParams.get("token")).toBe("signed-abc");
      expect(url.searchParams.get("booking")).toBe("booking-42");
      expect(url.searchParams.get("category")).toBe("massage");
    }
    expect(new Set(languageLinks.map((href) => new URL(href.replaceAll("&amp;", "&"), "https://example.test").searchParams.get("locale")))).toEqual(
      new Set(LOCALES),
    );
  });
});

describe("UI chrome catalogue", () => {
  it("keeps identical keys for ro, hu and en, including the new shell labels", () => {
    const keySets = LOCALES.map((locale) => Object.keys(dictionary(locale)).sort());
    expect(keySets[0]).toEqual(keySets[1]);
    expect(keySets[1]).toEqual(keySets[2]);

    for (const key of NEW_CHROME_KEYS) {
      for (const locale of LOCALES) {
        expect(t(locale, key)).not.toBe(key);
      }
    }
  });
});

describe("shared date formatting", () => {
  it("formats a date for the requested locale and honours explicit options", () => {
    const date = "2030-01-01T10:00:00.000Z";
    expect(formatDateTime(date, "en")).toContain("2030");
    expect(formatDateTime(date, "en", { day: "2-digit", month: "short", year: "numeric" })).toContain("Jan");
    expect(formatDateTime(date, "en", { year: "numeric" })).toBe("2030");
  });
});
