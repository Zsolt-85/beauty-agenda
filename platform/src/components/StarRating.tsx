"use client";

import { interpolate, t, type Locale } from "@/lib/i18n/messages";
import styles from "./StarRating.module.css";

export interface StarRatingProps {
  /** `null` means the client has not chosen a rating yet. */
  value: number | null;
  onChange: (value: number) => void;
  locale: Locale;
}

const STARS = [1, 2, 3, 4, 5] as const;

/** Native radio group: no default choice, arrow keys and Tab work unaided. */
export default function StarRating({ value, onChange, locale }: StarRatingProps) {
  return (
    <div
      className={styles.group}
      role="radiogroup"
      aria-label={t(locale, "review.rating")}
      data-testid="star-rating"
    >
      {STARS.map((star) => (
        <label key={star} className={styles.option} data-testid="review-star">
          <input
            className={styles.input}
            type="radio"
            name="review-rating"
            value={star}
            checked={value === star}
            onChange={() => onChange(star)}
            aria-label={interpolate(t(locale, "review.stars"), {
              count: String(star),
            })}
          />
          <svg className={styles.star} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 1.8l2.5 5.1 5.6.8-4.05 3.95.96 5.6L10 14.45l-5.01 2.7.96-5.6L1.9 7.7l5.6-.8L10 1.8z" />
          </svg>
          <span className={styles.value} aria-hidden="true">
            {star}
          </span>
        </label>
      ))}
    </div>
  );
}
