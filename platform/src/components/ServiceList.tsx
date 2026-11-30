import type { Service } from "@/lib/db/types";
import { interpolate, t, type Locale } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./ServiceList.module.css";

/**
 * The provider's bookable services. Prices are display-only text; the single
 * control per row opens the booking screen — there are no payment fields here.
 * The provider id comes from the services themselves, so the list needs no
 * extra prop to build its links.
 */
export default function ServiceList({
  services,
  locale,
}: {
  services: Service[];
  locale: Locale;
}) {
  if (services.length === 0) return <p>{t(locale, "profile.noServices")}</p>;

  const bookHref = localeHref(`/book/${services[0].profile_id}`, locale);

  return (
    <ul className={styles.list}>
      {services.map((service) => (
        <li key={service.id} className={styles.row}>
          <div className={styles.details}>
            <h3 className={styles.name} data-testid="service-name">
              {service.name}
            </h3>
            {service.description && (
              <p className={styles.description}>{service.description}</p>
            )}
            <p className={styles.meta}>
              <span data-testid="service-duration">
                {interpolate(t(locale, "profile.minutes"), {
                  count: String(service.duration_min),
                })}
              </span>
              <span className={styles.dot} aria-hidden="true">
                ·
              </span>
              <span className={styles.price} data-testid="service-price">
                {service.price_display}
              </span>
            </p>
          </div>
          <a className={styles.book} href={bookHref} data-testid="service-book">
            {t(locale, "profile.service.reserve")}
          </a>
        </li>
      ))}
    </ul>
  );
}
