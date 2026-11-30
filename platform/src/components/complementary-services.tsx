import type { Profile } from "@/lib/db/types";
import { interpolate, t, type Locale } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./complementary-services.module.css";

/**
 * The discovery surface, framed as the originating provider's recommendation.
 * Shared by provider profiles and (from Task 6) the booking confirmation
 * screen. It is not the catalog: same-category providers are excluded here but
 * remain fully visible in the open catalog.
 */
export default function ComplementaryServices({
  profile,
  suggestions,
  locale = "ro",
  titleKey = "profile.complementary.title",
}: {
  profile: Profile;
  suggestions: Profile[];
  locale?: Locale;
  /** The confirmation screen uses the booking-specific wording of the same recommendation. */
  titleKey?: string;
}) {
  return (
    <section className={styles.section} aria-labelledby="complementary-heading">
      <h2 id="complementary-heading">
        {interpolate(t(locale, titleKey), {
          provider: profile.business_name,
        })}
      </h2>
      <p className={styles.note}>{t(locale, "profile.complementary.note")}</p>
      {suggestions.length === 0 ? (
        <p className={styles.note}>{t(locale, "profile.complementary.empty")}</p>
      ) : (
        <ul className={styles.list}>
          {suggestions.map((suggestion) => (
            <li key={suggestion.id} data-testid="complementary-suggestion">
              <a href={localeHref(`/p/${suggestion.slug}`, locale)}>
                {suggestion.business_name}
              </a>{" "}
              — {suggestion.category}, {suggestion.city}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
