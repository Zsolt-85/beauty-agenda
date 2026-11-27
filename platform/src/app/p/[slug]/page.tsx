import { notFound } from "next/navigation";
import ComplementaryServices from "@/components/complementary-services";
import SiteHeader from "@/components/site-header";
import {
  complementaryProfiles,
  groupByProfile,
  loadCatalog,
} from "@/lib/catalog";
import type { BrochureContent } from "@/lib/db/types";
import { DEFAULT_LOCALE, interpolate, isLocale, t } from "@/lib/i18n/messages";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Only render strings from the JSONB column; ignore malformed or hostile shapes. */
function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.length > 0)
    : [];
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function parseBrochure(value: BrochureContent | null | undefined): BrochureContent | null {
  if (!value || typeof value !== "object") return null;
  const hero = value.hero;
  const about = value.about;
  const testimonials = value.legacyTestimonials;
  return {
    hero: hero
      ? {
          kicker: text(hero.kicker) ?? undefined,
          heading: strings(hero.heading),
          sub: text(hero.sub) ?? undefined,
          chips: strings(hero.chips),
        }
      : undefined,
    about: about
      ? {
          title: text(about.title) ?? undefined,
          text: text(about.text) ?? undefined,
          details: strings(about.details),
          closing: text(about.closing) ?? undefined,
        }
      : undefined,
    legacyNote: text(value.legacyNote) ?? undefined,
    legacyTestimonials: Array.isArray(testimonials)
      ? testimonials.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const row = item as Record<string, unknown>;
          return [
            {
              author: text(row.author) ?? undefined,
              date: text(row.date) ?? undefined,
              service: text(row.service) ?? undefined,
              text: text(row.text) ?? undefined,
            },
          ];
        })
      : [],
  };
}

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
  const brochure = parseBrochure(profile.brochure);
  const legacy = brochure?.legacyTestimonials ?? [];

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

      {brochure?.hero && (
        <section aria-labelledby="brochure-hero-heading" data-testid="maya-hero">
          {brochure.hero.kicker && <p>{brochure.hero.kicker}</p>}
          <h2 id="brochure-hero-heading">{(brochure.hero.heading ?? []).join(" ")}</h2>
          {brochure.hero.sub && <p>{brochure.hero.sub}</p>}
          {(brochure.hero.chips ?? []).length > 0 && (
            <ul>
              {(brochure.hero.chips ?? []).map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {brochure?.about && (
        <section aria-labelledby="brochure-about-heading" data-testid="maya-about">
          <h2 id="brochure-about-heading">{brochure.about.title}</h2>
          {brochure.about.text && <p>{brochure.about.text}</p>}
          {(brochure.about.details ?? []).length > 0 && (
            <ul>
              {(brochure.about.details ?? []).map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
          {brochure.about.closing && <p>{brochure.about.closing}</p>}
        </section>
      )}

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

      {legacy.length > 0 && (
        <section aria-labelledby="legacy-heading" data-testid="legacy-testimonials">
          <h2 id="legacy-heading">{t(locale, "profile.legacy.title")}</h2>
          <p>{t(locale, "profile.legacy.note")}</p>
          {brochure?.legacyNote && (
            <p data-testid="legacy-note">{brochure.legacyNote}</p>
          )}
          <ul>
            {legacy.map((testimonial, index) => (
              <li key={`${testimonial.author ?? "client"}-${index}`}>
                <p>
                  {[testimonial.author, testimonial.service, testimonial.date]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {testimonial.text && <blockquote>{testimonial.text}</blockquote>}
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
