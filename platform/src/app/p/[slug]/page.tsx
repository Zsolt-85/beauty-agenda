import { notFound } from "next/navigation";
import ComplementaryServices from "@/components/complementary-services";
import SiteHeader from "@/components/site-header";
import {
  complementaryProfiles,
  groupByProfile,
  loadCatalog,
} from "@/lib/catalog";
import { DEFAULT_LOCALE, interpolate, isLocale, t } from "@/lib/i18n/messages";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Maya's three pre-existing client messages, ported verbatim from the old
 * brochure site. They are explicitly NOT platform reviews: no rating, no
 * verified-review count, and they stay in RO as written by the clients.
 * Task 9 replaces these placeholders with the final approved wording.
 */
const LEGACY_TESTIMONIALS = [
  {
    author: "Clientă TBD-1",
    service: "Masaj de relaxare",
    text: "TBD — aici vine primul mesaj real de la o clientă (ex. cum s-a simțit după ședință).",
  },
  {
    author: "Clientă TBD-2",
    service: "Masaj terapeutic",
    text: "TBD — aici vine al doilea mesaj real de la o clientă.",
  },
  {
    author: "Clientă TBD-3",
    service: "Masaj facial japonez",
    text: "TBD — aici vine al treilea mesaj real de la o clientă.",
  },
];

export default async function ProviderProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const search = await searchParams;
  const locale = isLocale(search.locale) ? search.locale : DEFAULT_LOCALE;

  let data;
  try {
    data = await loadCatalog();
  } catch {
    return (
      <main>
        <SiteHeader locale={locale} pathname={`/p/${slug}`} />
        <p role="alert">{t(locale, "catalog.error")}</p>
      </main>
    );
  }

  const profile = data.profiles.find((row) => row.slug === slug);
  if (!profile) notFound();

  const services = groupByProfile(data.services).get(profile.id) ?? [];
  const rules = groupByProfile(data.availabilityRules).get(profile.id) ?? [];
  const reviews = groupByProfile(data.reviews).get(profile.id) ?? [];
  const suggestions = complementaryProfiles(profile, data);

  return (
    <main>
      <SiteHeader locale={locale} pathname={`/p/${slug}`} />
      <a href={`/?locale=${locale}`}>← {t(locale, "profile.back")}</a>
      <h1>{profile.business_name}</h1>
      <p>
        {t(locale, "profile.category")}: {profile.category} ·{" "}
        {t(locale, "profile.city")}: {profile.city}
      </p>
      {profile.description && <p>{profile.description}</p>}
      <p>
        <a href={`/book/${profile.id}?locale=${locale}`}>{t(locale, "profile.book")}</a>
      </p>

      <section aria-labelledby="services-heading">
        <h2 id="services-heading">{t(locale, "profile.services")}</h2>
        {services.length === 0 ? (
          <p>{t(locale, "profile.noServices")}</p>
        ) : (
          <ul>
            {services.map((service) => (
              <li key={service.id}>
                <h3 data-testid="service-name">{service.name}</h3>
                {service.description && <p>{service.description}</p>}
                <p>
                  {t(locale, "profile.duration")}:{" "}
                  {interpolate(t(locale, "profile.minutes"), {
                    count: String(service.duration_min),
                  })}{" "}
                  · {t(locale, "profile.price")}:{" "}
                  <span data-testid="service-price">{service.price_display}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="availability-heading">
        <h2 id="availability-heading">{t(locale, "profile.availability")}</h2>
        {rules.length === 0 ? (
          <p>{t(locale, "profile.noAvailability")}</p>
        ) : (
          <ul>
            {rules.map((rule) => (
              <li key={rule.id} data-testid="availability-rule">
                {t(locale, `weekday.${rule.weekday}`)}: {rule.start_time}–{rule.end_time} ·{" "}
                {interpolate(t(locale, "profile.minutes"), {
                  count: String(rule.slot_minutes),
                })}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reviews-heading">
        <h2 id="reviews-heading">{t(locale, "profile.reviews")}</h2>
        {reviews.length === 0 ? (
          <p>{t(locale, "profile.noReviews")}</p>
        ) : (
          <ul>
            {reviews.map((review) => (
              <li key={review.id} data-testid="platform-review">
                <span data-testid="rating">
                  {interpolate(t(locale, "profile.rating"), {
                    rating: String(review.rating),
                  })}
                </span>
                {review.text && <blockquote>{review.text}</blockquote>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {profile.slug === "restore-by-maya" && (
        <section aria-labelledby="legacy-heading" data-testid="legacy-testimonials">
          <h2 id="legacy-heading">{t(locale, "profile.legacy.title")}</h2>
          <p>{t(locale, "profile.legacy.note")}</p>
          <ul>
            {LEGACY_TESTIMONIALS.map((testimonial) => (
              <li key={testimonial.author}>
                <p>
                  {testimonial.author} · {testimonial.service}
                </p>
                <blockquote>{testimonial.text}</blockquote>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ComplementaryServices
        profile={profile}
        suggestions={suggestions}
        locale={locale}
      />
    </main>
  );
}
