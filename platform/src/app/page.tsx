import ProviderCard from "@/components/provider-card";
import SiteHeader, { countLabel } from "@/components/site-header";
import {
  averageRating,
  groupByProfile,
  loadCatalog,
  matchesFilters,
  sortByRelevance,
} from "@/lib/catalog";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";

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
      <main>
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

  const categories = [...new Set(data.profiles.map((profile) => profile.category))].sort();

  return (
    <main>
      <SiteHeader locale={locale} params={headerParams} />
      <h1>{t(locale, "catalog.title")}</h1>
      <p>{t(locale, "catalog.subtitle")}</p>

      <form role="search" method="get" data-testid="catalog-filters">
        <input type="hidden" name="locale" value={locale} />
        <div>
          <label htmlFor="category-filter">{t(locale, "catalog.filter.category")}</label>
          <select id="category-filter" name="category" defaultValue={category}>
            <option value="">{t(locale, "catalog.filter.all")}</option>
            {categories.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="city-filter">{t(locale, "catalog.filter.city")}</label>
          <input id="city-filter" name="city" defaultValue={city} />
        </div>
        <button type="submit">{t(locale, "catalog.filter.submit")}</button>
      </form>

      {data.profiles.length === 0 ? (
        <p role="status" data-testid="catalog-empty">
          {t(locale, "catalog.empty")}
        </p>
      ) : visible.length === 0 ? (
        <p role="status" data-testid="catalog-no-matches">
          {t(locale, "catalog.noMatches")}
        </p>
      ) : (
        <>
          <p data-testid="catalog-count">{countLabel(locale, visible.length)}</p>
          <ul data-testid="catalog-grid">
            {visible.map((profile) => (
              <ProviderCard
                key={profile.id}
                profile={profile}
                services={servicesByProfile.get(profile.id) ?? []}
                rating={averageRating(data.reviews, profile.id)}
                locale={locale}
              />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
