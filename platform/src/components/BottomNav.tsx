import { t, type Locale } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./BottomNav.module.css";

export interface BottomNavProps {
  locale: Locale;
  pathname?: string;
  /** Route state filtered down to safe public filters. */
  params?: Record<string, string>;
  /** Signed state for the bookings tab only. */
  bookingParams?: Record<string, string>;
}

/**
 * Three mobile tabs. There is no account system, so "Bookings" is `/my`.
 * Catalog and Search never receive signed parameters; only the bookings tab
 * does, so a review-purpose path token cannot leak into a public URL.
 */
export default function BottomNav({
  locale,
  pathname = "/",
  params = {},
  bookingParams = {},
}: BottomNavProps) {
  const publicHref = localeHref("/", locale, params);
  const bookingsHref = localeHref("/my", locale, bookingParams);
  const onCatalog = pathname === "/";
  const onBookings = pathname.startsWith("/my");

  return (
    <nav
      className={styles.bottomNav}
      aria-label={t(locale, "nav.main")}
      data-testid="bottom-nav"
    >
      <a
        className={styles.tab}
        href={publicHref}
        aria-current={onCatalog ? "page" : undefined}
      >
        {t(locale, "nav.catalogShort")}
      </a>
      <a className={styles.tab} href={`${publicHref}#catalog-filters`}>
        {t(locale, "nav.search")}
      </a>
      <a
        className={styles.tab}
        href={bookingsHref}
        aria-current={onBookings ? "page" : undefined}
      >
        {t(locale, "nav.bookings")}
      </a>
    </nav>
  );
}
