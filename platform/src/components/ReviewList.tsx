import type { Review } from "@/lib/db/types";
import { formatDateTime } from "@/lib/format";
import { interpolate, t, type Locale } from "@/lib/i18n/messages";
import Rating from "./ui/Rating";
import styles from "./ReviewList.module.css";

export interface LegacyContent {
  note?: string;
  testimonials: Array<{
    author?: string;
    date?: string;
    service?: string;
    text?: string;
  }>;
}

/**
 * Verified platform reviews carry a star and a date. Provider-authored legacy
 * messages are a separate, clearly labelled block: they are not reviews, they
 * carry no rating and they never contribute to the platform score.
 */
export default function ReviewList({
  reviews,
  legacy,
  locale,
}: {
  reviews: Review[];
  legacy: LegacyContent;
  locale: Locale;
}) {
  return (
    <>
      <section
        className={styles.section}
        aria-labelledby="verified-reviews-heading"
        data-testid="verified-reviews"
      >
        <h2 id="verified-reviews-heading">{t(locale, "profile.reviews")}</h2>
        {reviews.length === 0 ? (
          <p className={styles.empty}>{t(locale, "profile.noReviews")}</p>
        ) : (
          <ul className={styles.list}>
            {reviews.map((review) => {
              const label = interpolate(t(locale, "catalog.card.ratingLabel"), {
                rating: String(review.rating),
                count: "1",
              });
              return (
                <li key={review.id} className={styles.review} data-testid="platform-review">
                  <span className={styles.rating} data-testid="rating">
                    <Rating value={review.rating} locale={locale} label={label} />
                    <span className={styles.ratingValue} aria-hidden="true">
                      {interpolate(t(locale, "profile.rating"), {
                        rating: String(review.rating),
                      })}
                    </span>
                  </span>
                  {review.text && <blockquote>{review.text}</blockquote>}
                  <p className={styles.byline}>
                    {formatDateTime(review.created_at, locale, {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {legacy.testimonials.length > 0 && (
        <section
          className={`${styles.section} ${styles.legacy}`}
          aria-labelledby="legacy-heading"
          data-testid="legacy-testimonials"
        >
          <h2 id="legacy-heading">{t(locale, "profile.legacy.title")}</h2>
          <p className={styles.note}>{t(locale, "profile.legacy.note")}</p>
          {legacy.note && <p data-testid="legacy-note">{legacy.note}</p>}
          <ul className={styles.list}>
            {legacy.testimonials.map((testimonial, index) => (
              <li
                key={`${testimonial.author ?? "client"}-${index}`}
                className={styles.review}
              >
                <p className={styles.byline}>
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
    </>
  );
}
