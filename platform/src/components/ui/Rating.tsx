import type { Locale } from "@/lib/i18n/messages";
import styles from "./Rating.module.css";

export interface RatingProps {
  value: number;
  count?: number;
  label?: string;
  locale?: Locale;
}

export default function Rating({
  value,
  count,
  label,
  locale = "en",
}: RatingProps) {
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return (
    <span className={styles.rating} aria-label={label ?? formatted}>
      <svg className={styles.star} viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 1.8l2.5 5.1 5.6.8-4.05 3.95.96 5.6L10 14.45l-5.01 2.7.96-5.6L1.9 7.7l5.6-.8L10 1.8z" />
      </svg>
      <span aria-hidden="true">{formatted}</span>
      {count !== undefined && <span className={styles.count}>({count})</span>}
    </span>
  );
}
