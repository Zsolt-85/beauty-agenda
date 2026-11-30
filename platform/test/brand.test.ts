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
const TOKENS_CSS = readFileSync(
  fileURLToPath(new URL("../src/styles/tokens.css", import.meta.url)),
  "utf8",
);

type RGB = [number, number, number];

function tokenValue(name: string): string {
  const match = TOKENS_CSS.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`));
  if (!match) throw new Error(`missing design token --${name}`);
  return match[1].trim();
}

function hexRgb(value: string): RGB {
  const hex = value.replace("#", "");
  expect(hex, `expected a 6-digit hex token, got ${value}`).toMatch(/^[0-9a-f]{6}$/i);
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

/** Resolve a token exactly as the browser would, including a simple color-mix. */
function resolveColor(name: string): RGB {
  const raw = tokenValue(name);
  const mix = raw.match(
    /^color-mix\(in srgb,\s*var\(--([\w-]+)\)\s+([\d.]+)%,\s*var\(--([\w-]+)\)\)$/,
  );
  if (!mix) return hexRgb(raw);
  const first = hexRgb(tokenValue(mix[1]));
  const second = hexRgb(tokenValue(mix[3]));
  const weight = Number(mix[2]) / 100;
  return first.map((channel, index) =>
    Math.round(channel * weight + second[index] * (1 - weight)),
  ) as RGB;
}

function relativeLuminance([red, green, blue]: RGB): number {
  const linear = [red, green, blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045
      ? value / 12.92
      : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(foreground: RGB, background: RGB): number {
  const light = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const dark = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (light + 0.05) / (dark + 0.05);
}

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

describe("design tokens", () => {
  it("keeps the binding muted value and gives small paper text AA contrast", () => {
    expect(tokenValue("color-muted")).toBe("#69756F");
    const ratio = contrastRatio(
      resolveColor("color-muted-text"),
      resolveColor("color-paper"),
    );
    expect(ratio, "--color-muted-text on --color-paper").toBeGreaterThanOrEqual(4.5);
  });
});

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

  function bottomNavUrls(html: string): URL[] {
    const nav = html.match(
      /<nav[^>]*data-testid="bottom-nav"[^>]*>[\s\S]*?<\/nav>/,
    );
    expect(nav).not.toBeNull();
    return [...(nav?.[0] ?? "").matchAll(/href="([^"]+)"/g)].map(
      (match) =>
        new URL(match[1].replaceAll("&amp;", "&"), "https://example.test"),
    );
  }

  it("keeps signed parameters off the public bottom-nav tabs", () => {
    const html = renderToStaticMarkup(
      createElement(SiteHeader, {
        locale: "en" as const,
        pathname: "/my",
        params: {
          token: "signed-abc",
          booking: "booking-42",
          category: "massage",
          city: "Oradea",
        },
      }),
    );
    const [catalog, search, bookings] = bottomNavUrls(html);
    expect(catalog.pathname).toBe("/");
    expect(search.pathname).toBe("/");
    for (const publicUrl of [catalog, search]) {
      expect(publicUrl.searchParams.get("token")).toBeNull();
      expect(publicUrl.searchParams.get("booking")).toBeNull();
      expect(publicUrl.searchParams.get("category")).toBe("massage");
      expect(publicUrl.searchParams.get("city")).toBe("Oradea");
      expect(publicUrl.searchParams.get("locale")).toBe("en");
    }
    expect(search.hash).toBe("#catalog-filters");
    expect(bookings.pathname).toBe("/my");
    expect(bookings.searchParams.get("token")).toBe("signed-abc");
    expect(bookings.searchParams.get("category")).toBeNull();
    expect(bookings.searchParams.get("city")).toBeNull();
  });

  it("uses an explicit bookings token for the tab on a signed path route", () => {
    const html = renderToStaticMarkup(
      createElement(SiteHeader, {
        locale: "ro" as const,
        pathname: "/review/review-token",
        params: { booking: "booking-42" },
        bookingParams: { token: "portal-token" },
      }),
    );
    const [catalog, search, bookings] = bottomNavUrls(html);
    for (const publicUrl of [catalog, search]) {
      expect(publicUrl.searchParams.get("token")).toBeNull();
      expect(publicUrl.searchParams.get("booking")).toBeNull();
      expect(publicUrl.searchParams.get("locale")).toBe("ro");
    }
    expect(bookings.searchParams.get("token")).toBe("portal-token");
    expect(bookings.searchParams.get("booking")).toBeNull();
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
