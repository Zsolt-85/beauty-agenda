import { BRAND, wordmark } from "@/lib/brand";
import {
  interpolate,
  LOCALES,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import { localeHref, publicNavParams, signedNavParams } from "@/lib/links";
import BottomNav from "./BottomNav";
import HelpButton, { type HelpPage } from "./help/HelpButton";
import styles from "./site-header.module.css";

/**
 * Translated site chrome. Locale travels in the URL (`?locale=…`) so every
 * page can be a server component. Language links keep all params of the
 * current route (including signed tokens); the bottom tab bar deliberately
 * does not: public tabs receive safe filters only and the bookings tab alone
 * receives signed state. Provider content never passes through `t()`.
 */
function helpPageOf(pathname: string): HelpPage {
  if (pathname.startsWith("/p/")) return "profile";
  if (pathname.startsWith("/book/")) return "booking";
  if (pathname.startsWith("/my")) return "my";
  if (pathname.startsWith("/review/")) return "review";
  if (pathname.startsWith("/register")) return "register";
  if (pathname.startsWith("/pro")) return "pro";
  return "catalog";
}

export default function SiteHeader({
  locale,
  pathname = "/",
  params = {},
  bookingParams,
}: {
  locale: Locale;
  pathname?: string;
  params?: Record<string, string>;
  bookingParams?: Record<string, string>;
}) {
  const languageHref = (target: Locale) =>
    localeHref(pathname, target, params);

  return (
    <>
      <header className={styles.header}>
        <a
          className={styles.wordmark}
          href={localeHref("/", locale)}
          aria-label={wordmark()}
        >
          <span className={styles.first}>{BRAND.first}</span>
          <span className={styles.last}>{BRAND.last}</span>
        </a>
        <nav className={styles.nav} aria-label={t(locale, "nav.main")}>
          <a href={localeHref("/", locale)}>{t(locale, "nav.catalog")}</a>
          <a href={localeHref("/register", locale)}>{t(locale, "nav.register")}</a>
        </nav>
        <div className={styles.headerEnd}>
          <nav
            className={styles.langs}
            aria-label={t(locale, "nav.language")}
            data-testid="language-switcher"
          >
            {LOCALES.map((target) => (
              <a
                key={target}
                className={styles.lang}
                href={languageHref(target)}
                hrefLang={target}
                aria-current={target === locale ? "page" : undefined}
              >
                {target.toUpperCase()}
              </a>
            ))}
          </nav>
          <HelpButton locale={locale} page={helpPageOf(pathname)} />
        </div>
      </header>
      <BottomNav
        locale={locale}
        pathname={pathname}
        params={publicNavParams(params)}
        bookingParams={bookingParams ?? signedNavParams(params)}
      />
    </>
  );
}

export function countLabel(locale: Locale, count: number): string {
  return interpolate(t(locale, "catalog.count"), { count: String(count) });
}
