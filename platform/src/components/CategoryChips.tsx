import { t, type Locale } from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./CategoryChips.module.css";

export interface CategoryChipsProps {
  values: string[];
  selected: string;
  locale: Locale;
  /** Other query parameters (e.g. city) kept when a chip is chosen. */
  params?: Record<string, string>;
}

/** Category shortcuts over the same `?category=` contract as the search form. */
export default function CategoryChips({
  values,
  selected,
  locale,
  params = {},
}: CategoryChipsProps) {
  const active = selected.trim().toLowerCase();
  const chips = [
    { value: "", label: t(locale, "catalog.filter.all") },
    ...values.map((value) => ({ value, label: value })),
  ];

  return (
    <nav
      className={styles.chips}
      aria-label={t(locale, "catalog.chips.label")}
      data-testid="catalog-chips"
    >
      {chips.map(({ value, label }) => {
        const query = { ...params };
        if (value) query.category = value;
        else delete query.category;
        const isActive = value.toLowerCase() === active;
        return (
          <a
            key={value || "all"}
            className={styles.chip}
            href={localeHref("/", locale, query)}
            aria-current={isActive ? "page" : undefined}
          >
            {label}
          </a>
        );
      })}
    </nav>
  );
}
