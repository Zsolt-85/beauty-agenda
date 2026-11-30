import CategoryChips from "@/components/CategoryChips";
import ProviderCard from "@/components/ProviderCard";
import SiteHeader, { countLabel } from "@/components/site-header";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import {
  averageRating,
  groupByProfile,
  loadCatalog,
  matchesFilters,
  sortByRelevance,
} from "@/lib/catalog";
import { IMG } from "@/lib/images";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const locale = isLocale(params.locale) ? params.locale : DEFAULT_LOCALE;
  const category = first(params.category).trim();
  const city = first(params.city).trim();
  const headerParams = {
    ...(category ? { category } : {}),
    ...(city ? { city } : {}),
  };

  let data;
  try {
    data = await loadCatalog();
  } catch {
    return (
      <main className={styles.page}>
        <SiteHeader locale={locale} params={headerParams} />
        <h1>{t(locale, "catalog.title")}</h1>
        <p role="alert">{t(locale, "catalog.error")}</p>
      </main>
    );
  }

  const visible = sortByRelevance(
    data.profiles.filter((profile) => matchesFilters(profile, { category, city })),
    data,
    { category, city },
  );
  const servicesByProfile = groupByProfile(data.services);
  const reviewsByProfile = groupByProfile(data.reviews);
  const categories = [...new Set(data.profiles.map((profile) => profile.category))].sort();

  return (
    <main className={styles.page}>
      <SiteHeader locale={locale} params={headerParams} />

      <section className={styles.hero}>
        <div>
          <h1 className={styles.heroTitle}>{t(locale, "catalog.hero.title")}</h1>
          <p className={styles.heroSub}>{t(locale, "catalog.hero.subtitle")}</p>

          <form
            id="catalog-filters"
            role="search"
            method="get"
            data-testid="catalog-filters"
            className={styles.search}
          >
            <input type="hidden" name="locale" value={locale} />
            <div className={styles.segment}>
              <label htmlFor="category-filter">{t(locale, "catalog.filter.category")}</label>
              <select id="category-filter" name="category" defaultValue={category}>
                <option value="">{t(locale, "catalog.filter.all")}</option>
                {categories.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              <span className={styles.hint}>{t(locale, "catalog.search.serviceHint")}</span>
            </div>
            <div className={styles.segment}>
              <label htmlFor="city-filter">{t(locale, "catalog.filter.city")}</label>
              <input
                id="city-filter"
                name="city"
                defaultValue={city}
                placeholder={t(locale, "catalog.search.cityHint")}
              />
              <span className={styles.hint}>{t(locale, "catalog.search.cityHint")}</span>
            </div>
            <Button type="submit" className={styles.searchButton}>
              {t(locale, "catalog.filter.submit")}
            </Button>
          </form>
        </div>
        <img
          className={styles.heroImage}
          src={IMG.hero}
          alt={t(locale, "catalog.hero.imageAlt")}
          width={640}
          height={480}
          fetchPriority="high"
        />
      </section>

      <CategoryChips
        values={categories}
        selected={category}
        locale={locale}
        params={city ? { city } : {}}
      />

      {data.profiles.length === 0 ? (
        <div data-testid="catalog-empty">
          <EmptyState
            title={t(locale, "catalog.empty")}
            description={t(locale, "catalog.empty.next")}
          />
        </div>
      ) : visible.length === 0 ? (
        <div data-testid="catalog-no-matches">
          <EmptyState
            title={t(locale, "catalog.noMatches")}
            description={t(locale, "catalog.noMatches.next")}
          />
        </div>
      ) : (
        <>
          <div className={styles.resultsBar}>
            <p className={styles.count} data-testid="catalog-count">
              {countLabel(locale, visible.length)}
            </p>
            <p className={styles.resultsNote}>{t(locale, "catalog.subtitle")}</p>
          </div>
          <ul className={styles.grid} data-testid="catalog-grid">
            {visible.map((profile) => (
              <ProviderCard
                key={profile.id}
                profile={profile}
                services={servicesByProfile.get(profile.id) ?? []}
                rating={averageRating(data.reviews, profile.id)}
                reviewCount={reviewsByProfile.get(profile.id)?.length ?? 0}
                locale={locale}
              />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
