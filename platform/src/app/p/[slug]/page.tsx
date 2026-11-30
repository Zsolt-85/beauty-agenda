import { notFound } from "next/navigation";
import ComplementaryServices from "@/components/complementary-services";
import ProviderRail from "@/components/ProviderRail";
import ReviewList from "@/components/ReviewList";
import ServiceList from "@/components/ServiceList";
import SiteHeader from "@/components/site-header";
import Rating from "@/components/ui/Rating";
import {
  averageRating,
  complementaryProfiles,
  groupByProfile,
  loadCatalog,
} from "@/lib/catalog";
import type { BrochureContent } from "@/lib/db/types";
import { IMG } from "@/lib/images";
import {
  DEFAULT_LOCALE,
  interpolate,
  isLocale,
  t,
} from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./page.module.css";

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

/** Generic illustrative imagery chosen by category; no provider photo field exists. */
function mosaicImages(category: string): string[] {
  const all = [IMG.massage, IMG.nails, IMG.facial];
  const key = category.toLowerCase();
  const lead =
    key === "nails" ? IMG.nails : key === "facial" ? IMG.facial : IMG.massage;
  return [lead, ...all.filter((src) => src !== lead)].slice(0, 3);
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
  const pathname = `/p/${slug}`;

  let data;
  try {
    data = await loadCatalog();
  } catch {
    return (
      <main className={styles.page}>
        <SiteHeader locale={locale} pathname={pathname} />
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
  const rating = averageRating(data.reviews, profile.id);
  const imageAlt = interpolate(t(locale, "catalog.card.imageAlt"), {
    provider: profile.business_name,
  });

  return (
    <main className={styles.page}>
      <SiteHeader locale={locale} pathname={pathname} />

      <a className={styles.back} href={localeHref("/", locale)}>
        {t(locale, "profile.back")}
      </a>

      <div className={styles.mosaic} data-testid="profile-mosaic">
        {mosaicImages(profile.category).map((src, index) => (
          <img
            key={src}
            src={src}
            alt={index === 0 ? imageAlt : ""}
            width={index === 0 ? 320 : 200}
            height={index === 0 ? 260 : 130}
            loading={index === 0 ? undefined : "lazy"}
            fetchPriority={index === 0 ? "high" : undefined}
          />
        ))}
      </div>
      <p className={styles.imageNote} data-testid="profile-images-note">
        {t(locale, "profile.images.note")}
      </p>

      <h1 className={styles.name}>{profile.business_name}</h1>
      <p className={styles.meta}>
        {rating !== null && (
          <Rating
            value={rating}
            count={reviews.length}
            label={interpolate(t(locale, "catalog.card.ratingLabel"), {
              rating: rating.toFixed(1),
              count: String(reviews.length),
            })}
            locale={locale}
          />
        )}
        <span>{profile.city}</span>
        <span aria-hidden="true">·</span>
        <span>{profile.category}</span>
      </p>
      {profile.description && <p className={styles.description}>{profile.description}</p>}

      {brochure?.hero && (
        <section
          className={styles.brochure}
          aria-labelledby="brochure-hero-heading"
          data-testid="maya-hero"
        >
          {brochure.hero.kicker && <p className={styles.kicker}>{brochure.hero.kicker}</p>}
          <h2 id="brochure-hero-heading">{(brochure.hero.heading ?? []).join(" ")}</h2>
          {brochure.hero.sub && <p>{brochure.hero.sub}</p>}
          {(brochure.hero.chips ?? []).length > 0 && (
            <ul className={styles.chips}>
              {(brochure.hero.chips ?? []).map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {brochure?.about && (
        <section
          className={styles.brochure}
          aria-labelledby="brochure-about-heading"
          data-testid="maya-about"
        >
          <h2 id="brochure-about-heading">{brochure.about.title}</h2>
          {brochure.about.text && <p>{brochure.about.text}</p>}
          {(brochure.about.details ?? []).length > 0 && (
            <ul className={styles.details}>
              {(brochure.about.details ?? []).map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
          {brochure.about.closing && <p>{brochure.about.closing}</p>}
        </section>
      )}

      <div className={styles.columns}>
        <div className={styles.main}>
          <section aria-labelledby="services-heading">
            <h2 id="services-heading">{t(locale, "profile.services")}</h2>
            <p className={styles.lead}>{t(locale, "profile.services.lead")}</p>
            <ServiceList services={services} locale={locale} />
          </section>

          <ReviewList
            reviews={reviews}
            legacy={{ note: brochure?.legacyNote, testimonials: legacy }}
            locale={locale}
          />

          <ComplementaryServices
            profile={profile}
            suggestions={suggestions}
            locale={locale}
          />
        </div>

        <ProviderRail
          profile={profile}
          services={services}
          rules={rules}
          locale={locale}
        />
      </div>
    </main>
  );
}
