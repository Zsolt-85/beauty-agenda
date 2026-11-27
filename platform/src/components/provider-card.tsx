import type { Profile, Service } from "@/lib/db/types";
import {
  interpolate,
  t,
  type Locale,
} from "@/lib/i18n/messages";

/**
 * One catalog entry. Business names, categories, cities and service names are
 * shown exactly as the provider wrote them; only the surrounding labels are
 * translated.
 */
export default function ProviderCard({
  profile,
  services,
  rating,
  locale = "ro",
}: {
  profile: Profile;
  services: Service[];
  rating: number | null;
  locale?: Locale;
}) {
  const href = `/p/${profile.slug}?locale=${locale}`;

  return (
    <li data-testid="catalog-profile">
      <a href={href}>
        <strong>{profile.business_name}</strong>
      </a>
      <p>
        {t(locale, "profile.category")}: {profile.category} ·{" "}
        {t(locale, "profile.city")}: {profile.city}
      </p>
      {services.length > 0 && (
        <ul>
          {services.map((service) => (
            <li key={service.id} data-testid="service-name">
              {service.name} — <span data-testid="service-price">{service.price_display}</span>
            </li>
          ))}
        </ul>
      )}
      {rating !== null && (
        <span data-testid="rating">
          ★ {interpolate(t(locale, "profile.rating"), { rating: rating.toFixed(1) })}
        </span>
      )}
    </li>
  );
}
