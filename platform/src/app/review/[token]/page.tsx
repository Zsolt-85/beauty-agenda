import ReviewForm from "@/components/review-form";
import SiteHeader from "@/components/site-header";
import { RouteError } from "@/lib/admin";
import { loadPublicNames, loadReviewContext } from "@/lib/client-portal";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";

export const dynamic = "force-dynamic";

type Params = Promise<{ token: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The token in the path is review-purpose only. Eligibility is checked here
 * for display and again on POST /api/reviews — a stale or forged page can
 * never publish a review on its own.
 */
export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  // Next.js already decodes route params. Decoding again throws on a malformed
  // `%` escape before the guard below can render a friendly invalid-link page.
  const { token: rawToken } = await params;
  const search = await searchParams;
  const locale = isLocale(search.locale) ? search.locale : DEFAULT_LOCALE;
  const bookingId = typeof search.booking === "string" ? search.booking : undefined;

  let context;
  let names;
  try {
    [context, names] = await Promise.all([
      loadReviewContext(rawToken, bookingId),
      loadPublicNames(),
    ]);
  } catch (error) {
    const message =
      error instanceof RouteError && error.status >= 500
        ? t(locale, "catalog.error")
        : t(locale, "my.invalidLink");
    return (
      <main>
        <SiteHeader locale={locale} pathname={`/review/${rawToken}`} />
        <h1>{t(locale, "review.title")}</h1>
        <p role="alert">{message}</p>
      </main>
    );
  }

  const provider = names.profiles.get(context.booking.profile_id);

  return (
    <main data-testid="review-page">
      <SiteHeader locale={locale} pathname={`/review/${rawToken}`} />
      <h1>{t(locale, "review.title")}</h1>
      {provider && <p>{provider}</p>}
      {context.eligibility.eligible ? (
        <ReviewForm token={rawToken} bookingId={context.booking.id} locale={locale} />
      ) : (
        <p data-testid="review-not-eligible">
          {t(locale, "review.notEligible")} {context.eligibility.reason}
        </p>
      )}
    </main>
  );
}
