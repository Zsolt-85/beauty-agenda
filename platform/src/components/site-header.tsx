import {
  interpolate,
  LOCALES,
  t,
  type Locale,
} from "@/lib/i18n/messages";

/**
 * Translated site chrome. Locale travels in the URL (`?locale=…`) so every
 * page can be a server component and a shared link keeps its language. Active
 * filters are preserved when the visitor switches language. Provider content
 * never passes through `t()`.
 */
export default function SiteHeader({
  locale,
  pathname = "/",
  params = {},
}: {
  locale: Locale;
  pathname?: string;
  params?: Record<string, string>;
}) {
  const linkFor = (target: Locale) => {
    const query = new URLSearchParams(params);
    query.set("locale", target);
    return `${pathname}?${query.toString()}`;
  };

  return (
    <header>
      <nav aria-label={t(locale, "nav.main")}>
        <a href={`/?locale=${locale}`}>{t(locale, "nav.catalog")}</a>{" "}
        <a href={`/register?locale=${locale}`}>{t(locale, "nav.register")}</a>
      </nav>
      <nav aria-label={t(locale, "nav.language")} data-testid="language-switcher">
        {LOCALES.map((target) => (
          <a
            key={target}
            href={linkFor(target)}
            hrefLang={target}
            aria-current={target === locale ? "page" : undefined}
          >
            {target.toUpperCase()}
          </a>
        ))}
      </nav>
    </header>
  );
}

export function countLabel(locale: Locale, count: number): string {
  return interpolate(t(locale, "catalog.count"), { count: String(count) });
}
