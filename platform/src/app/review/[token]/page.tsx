import ReviewForm from "@/components/review-form";
import SiteHeader from "@/components/site-header";
import Alert from "@/components/ui/Alert";
import { RouteError } from "@/lib/admin";
import { BUSINESS_TIME_ZONE } from "@/lib/availability";
import { loadPublicNames, loadReviewContext } from "@/lib/client-portal";
import { formatDateTime } from "@/lib/format";
import {
  DEFAULT_LOCALE,
  interpolate,
  isLocale,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import { signClientToken, verifyClientTokenForPurpose } from "@/lib/signed-links";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

type Params = Promise<{ token: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Domain eligibility reasons are data; the page only renders translated keys. */
const REASON_KEYS: Record<string, string> = {
  "Only a completed booking can be reviewed.": "review.reason.notCompleted",
  "Only the client who made the booking can review it.": "review.reason.notOwner",
  "This booking already has a review.": "review.reason.alreadyReviewed",
};

function eligibilityText(reason: string, locale: Locale): string {
  const key = REASON_KEYS[reason];
  return t(locale, key ?? "review.notEligible");
}

/**
 * The path token is review-purpose only and `/my` correctly rejects it. The
 * mobile "Bookings" tab gets a freshly signed bookings-purpose token for the
 * same client instead, so tapping it from a review link is a valid entry.
 * Without a signing secret the tab falls back to `/my`'s honest link-required
 * state rather than leaking a token of the wrong purpose.
 */
function bookingsTokenFor(reviewToken: string): string {
  const claims = verifyClientTokenForPurpose(reviewToken, "review");
  if (!claims) return "";
  try {
    return signClientToken(claims.clientId, "bookings", claims.expiresAt);
  } catch {
    return "";
  }
}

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
  // Both the path token and ?booking= survive every language switch.
  const headerParams: Record<string, string> = bookingId ? { booking: bookingId } : {};
  const portalToken = bookingsTokenFor(rawToken);
  const bookingParams: Record<string, string> = portalToken ? { token: portalToken } : {};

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
      <>
        <SiteHeader
          locale={locale}
          pathname={`/review/${rawToken}`}
          params={headerParams}
          bookingParams={bookingParams}
        />
        <main className={styles.page}>
          <h1>{t(locale, "review.title")}</h1>
          <Alert tone="error" role="alert">{message}</Alert>
        </main>
      </>
    );
  }

  const profileName =
    names.profiles.get(context.booking.profile_id) ?? t(locale, "my.name.unknown");
  const serviceName =
    names.services.get(context.booking.service_id) ?? t(locale, "my.service.unknown");
  const slug = names.slugs.get(context.booking.profile_id);
  const profileHref = slug
    ? localeHref(`/p/${slug}`, locale)
    : localeHref("/", locale);

  return (
    <>
      <SiteHeader
        locale={locale}
        pathname={`/review/${rawToken}`}
        params={headerParams}
        bookingParams={bookingParams}
      />
      <main className={styles.page} data-testid="review-page">
        <h1>{t(locale, "review.title")}</h1>
        <section
          className={styles.context}
          aria-labelledby="review-context-heading"
          data-testid="review-context"
        >
          <h2 id="review-context-heading">{t(locale, "review.appointment")}</h2>
          <dl className={styles.summary}>
            <div>
              <dt>{t(locale, "booking.confirmation.provider")}</dt>
              <dd>{profileName}</dd>
            </div>
            <div>
              <dt>{t(locale, "booking.confirmation.service")}</dt>
              <dd>{serviceName}</dd>
            </div>
            <div>
              <dt>{t(locale, "booking.confirmation.when")}</dt>
              <dd>{formatDateTime(context.booking.start_at, locale)}</dd>
            </div>
          </dl>
          <p className={styles.timezone}>
            {interpolate(t(locale, "booking.timezone"), { zone: BUSINESS_TIME_ZONE })}
          </p>
        </section>
        {context.eligibility.eligible ? (
          <ReviewForm
            token={rawToken}
            bookingId={context.booking.id}
            locale={locale}
            profileHref={profileHref}
          />
        ) : (
          <Alert tone="info" role="status">
            <p data-testid="review-not-eligible">
              {eligibilityText(context.eligibility.reason, locale)}
            </p>
          </Alert>
        )}
      </main>
    </>
  );
}
