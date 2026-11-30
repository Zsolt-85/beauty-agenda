import type { Profile, Service } from "@/lib/db/types";
import { IMG } from "@/lib/images";
import {
  interpolate,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import Badge from "./ui/Badge";
import Rating from "./ui/Rating";
import styles from "./ProviderCard.module.css";

/** Generic illustrative imagery; no provider photo field exists in v1. */
const MOSAIC = [IMG.massage, IMG.nails, IMG.facial];

/** Same provider always gets the same three photos, in the same order. */
function mosaicFor(profile: Profile): string[] {
  const seed = [...profile.id].reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  return Array.from(
    { length: 3 },
    (_, index) => MOSAIC[(seed + index) % MOSAIC.length],
  );
}

/**
 * One catalog entry. Business names, categories, cities and service names are
 * shown exactly as the provider wrote them; only the surrounding labels are
 * translated. Prices are plain text — there is no payment input on this page.
 */
export default function ProviderCard({
  profile,
  services,
  rating,
  reviewCount = 0,
  locale,
}: {
  profile: Profile;
  services: Service[];
  rating: number | null;
  reviewCount?: number;
  locale: Locale;
}) {
  const href = localeHref(`/p/${profile.slug}`, locale);
  const imageAlt = interpolate(t(locale, "catalog.card.imageAlt"), {
    provider: profile.business_name,
  });
  const ratingLabel = interpolate(t(locale, "catalog.card.ratingLabel"), {
    rating: (rating ?? 0).toFixed(1),
    count: String(reviewCount),
  });

  return (
    <li className={styles.card} data-testid="catalog-profile">
      <div className={styles.mosaic}>
        {mosaicFor(profile).map((src, index) => (
          <img
            key={src}
            className={index === 0 ? styles.leadImage : undefined}
            src={src}
            alt={index === 0 ? imageAlt : ""}
            width={index === 0 ? 240 : 120}
            height={index === 0 ? 200 : 100}
            loading="lazy"
          />
        ))}
      </div>
      <div className={styles.body}>
        <a className={styles.name} href={href}>
          {profile.business_name}
        </a>
        {rating !== null && (
          <span className={styles.rating} data-testid="rating">
            <Rating
              value={rating}
              count={reviewCount}
              label={ratingLabel}
              locale={locale}
            />
          </span>
        )}
        <p className={styles.meta}>
          <svg className={styles.pin} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 2a6 6 0 0 0-6 6c0 4.2 6 10 6 10s6-5.8 6-10a6 6 0 0 0-6-6zm0 8.5A2.5 2.5 0 1 1 10 5.5a2.5 2.5 0 0 1 0 5z" />
          </svg>
          <span>{profile.city}</span>
          <Badge tone="neutral">{profile.category}</Badge>
        </p>
        {services.length > 0 && (
          <ul className={styles.services}>
            {services.slice(0, 3).map((service) => (
              <li key={service.id}>
                <span data-testid="service-name">{service.name}</span>
                <span className={styles.price} data-testid="service-price">
                  {service.price_display}
                </span>
              </li>
            ))}
          </ul>
        )}
        <a className={styles.link} href={href}>
          {t(locale, "catalog.card.link")}
        </a>
      </div>
    </li>
  );
}
