import { BRAND, wordmark } from "@/lib/brand";
import {
  interpolate,
  LOCALES,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import BottomNav from "./BottomNav";
import styles from "./site-header.module.css";

/**
 * Translated site chrome. Locale travels in the URL (`?locale=…`) so every
 * page can be a server component and a shared link keeps its language. Every
 * passed parameter — including signed tokens — is preserved on language links.
 * Provider content never passes through `t()`.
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
    <>
      <header className={styles.header}>
        <a
          className={styles.wordmark}
          href={`/?locale=${locale}`}
          aria-label={wordmark()}
        >
          <span className={styles.first}>{BRAND.first}</span>
          <span className={styles.last}>{BRAND.last}</span>
        </a>
        <nav className={styles.nav} aria-label={t(locale, "nav.main")}>
          <a href={`/?locale=${locale}`}>{t(locale, "nav.catalog")}</a>
          <a href={`/register?locale=${locale}`}>{t(locale, "nav.register")}</a>
        </nav>
        <nav
          className={styles.langs}
          aria-label={t(locale, "nav.language")}
          data-testid="language-switcher"
        >
          {LOCALES.map((target) => (
            <a
              key={target}
              className={styles.lang}
              href={linkFor(target)}
              hrefLang={target}
              aria-current={target === locale ? "page" : undefined}
            >
              {target.toUpperCase()}
            </a>
          ))}
        </nav>
      </header>
      <BottomNav locale={locale} pathname={pathname} params={params} />
    </>
  );
}

export function countLabel(locale: Locale, count: number): string {
  return interpolate(t(locale, "catalog.count"), { count: String(count) });
}
