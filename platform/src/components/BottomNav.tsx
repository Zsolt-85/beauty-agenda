import { t, type Locale } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./BottomNav.module.css";

export interface BottomNavProps {
  locale: Locale;
  pathname?: string;
  params?: Record<string, string>;
}

/** Three mobile tabs. There is no account system, so "Bookings" is `/my`. */
export default function BottomNav({
  locale,
  pathname = "/",
  params = {},
}: BottomNavProps) {
  const tabHref = (path: string) => localeHref(path, locale, params);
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
        href={tabHref("/")}
        aria-current={onCatalog ? "page" : undefined}
      >
        {t(locale, "nav.catalogShort")}
      </a>
      <a className={styles.tab} href={`${tabHref("/")}#catalog-filters`}>
        {t(locale, "nav.search")}
      </a>
      <a
        className={styles.tab}
        href={tabHref("/my")}
        aria-current={onBookings ? "page" : undefined}
      >
        {t(locale, "nav.bookings")}
      </a>
    </nav>
  );
}
