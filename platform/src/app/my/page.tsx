import BookingControls from "@/components/booking-controls";
import SiteHeader from "@/components/site-header";
import Alert from "@/components/ui/Alert";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { RouteError } from "@/lib/admin";
import { BUSINESS_TIME_ZONE, type Slot } from "@/lib/availability";
import { loadBookingPreview } from "@/lib/bookings";
import {
  loadClientBookings,
  loadPublicNames,
  type ClientBooking,
  type PortalNames,
} from "@/lib/client-portal";
import { formatDateTime } from "@/lib/format";
import {
  DEFAULT_LOCALE,
  interpolate,
  isLocale,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const STATUS_KEYS: Record<string, string> = {
  confirmed: "my.status.confirmed",
  completed: "my.status.completed",
  cancelled: "my.status.cancelled",
};

function statusLabel(status: string, locale: Locale): { label: string; tone: BadgeTone } {
  const key = STATUS_KEYS[status];
  return {
    label: key ? t(locale, key) : t(locale, "my.status.unknown"),
    tone: status === "confirmed" ? "success" : status === "cancelled" ? "neutral" : "accent",
  };
}

function EmptyBookings({ locale }: { locale: Locale }) {
  return (
    <EmptyState
      title={t(locale, "my.noBookings")}
      action={
        <a className={styles.findLink} href={localeHref("/", locale)}>
          {t(locale, "my.findProvider")}
        </a>
      }
    />
  );
}

function BookingCard({
  entry,
  token,
  names,
  slots,
  locale,
}: {
  entry: ClientBooking;
  token: string;
  names: PortalNames;
  slots: Slot[];
  locale: Locale;
}) {
  const { booking, eligibility, reviewLink } = entry;
  const provider = names.profiles.get(booking.profile_id) ?? t(locale, "my.name.unknown");
  const service = names.services.get(booking.service_id) ?? t(locale, "my.service.unknown");
  const status = statusLabel(booking.status, locale);

  return (
    <li className={styles.card} data-testid="my-booking">
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>
          {provider} · {service}
        </h3>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <p className={styles.when}>{formatDateTime(booking.start_at, locale)}</p>
      {eligibility.eligible && reviewLink && (
        <p>
          <a data-testid="review-link" href={reviewLink}>
            {t(locale, "my.review")}
          </a>
        </p>
      )}
      {booking.status === "confirmed" && (
        <BookingControls
          token={token}
          bookingId={booking.id}
          slots={slots}
          locale={locale}
        />
      )}
    </li>
  );
}

/**
 * Phone-only clients have no account: the signed WhatsApp link from the
 * booking confirmation is the only way in. Its purpose must be "bookings";
 * a review-purpose token cannot reach this page.
 */
export default async function MyBookingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const search = await searchParams;
  const locale = isLocale(search.locale) ? search.locale : DEFAULT_LOCALE;
  const token = typeof search.token === "string" ? search.token : "";
  // Every language link keeps the signed token that unlocked this page.
  const headerParams: Record<string, string> = token ? { token } : {};

  let data;
  let names;
  let slotsByBooking = new Map<string, Slot[]>();
  try {
    [data, names] = await Promise.all([
      loadClientBookings(token, locale),
      loadPublicNames(),
    ]);
    const confirmed = data.bookings.filter(
      (entry) => entry.booking.status === "confirmed",
    );
    const previews = await Promise.all(
      confirmed.map((entry) => loadBookingPreview(entry.booking.profile_id)),
    );
    confirmed.forEach((entry, index) => {
      slotsByBooking.set(entry.booking.id, previews[index]);
    });
  } catch (error) {
    const message =
      error instanceof RouteError && error.status >= 500
        ? t(locale, "catalog.error")
        : t(locale, "my.invalidLink");
    return (
      <>
        <SiteHeader locale={locale} pathname="/my" params={headerParams} />
        <main className={styles.page}>
          <h1>{t(locale, "my.title")}</h1>
          <Alert tone="error" role="alert">{message}</Alert>
        </main>
      </>
    );
  }

  const now = Date.now();
  const upcoming = data.bookings.filter(
    (entry) =>
      entry.booking.status === "confirmed" &&
      Date.parse(entry.booking.start_at) >= now,
  );
  const past = data.bookings.filter((entry) => !upcoming.includes(entry));

  return (
    <>
      <SiteHeader locale={locale} pathname="/my" params={headerParams} />
      <main className={styles.page} data-testid="my-bookings">
        <a className={styles.back} href={localeHref("/", locale)}>
          ← {t(locale, "profile.back")}
        </a>
        <h1>{t(locale, "my.title")}</h1>
        <p className={styles.timezone}>
          {interpolate(t(locale, "booking.timezone"), { zone: BUSINESS_TIME_ZONE })}
        </p>

        <section className={styles.section} aria-labelledby="upcoming-heading">
          <h2 id="upcoming-heading">{t(locale, "my.upcoming")}</h2>
          {upcoming.length === 0 ? (
            <EmptyBookings locale={locale} />
          ) : (
            <ul className={styles.list}>
              {upcoming.map((entry) => (
                <BookingCard
                  key={entry.booking.id}
                  entry={entry}
                  token={token}
                  names={names}
                  slots={slotsByBooking.get(entry.booking.id) ?? []}
                  locale={locale}
                />
              ))}
            </ul>
          )}
        </section>

        <section className={styles.section} aria-labelledby="past-heading">
          <h2 id="past-heading">{t(locale, "my.past")}</h2>
          {past.length === 0 ? (
            <EmptyBookings locale={locale} />
          ) : (
            <ul className={styles.list}>
              {past.map((entry) => (
                <BookingCard
                  key={entry.booking.id}
                  entry={entry}
                  token={token}
                  names={names}
                  slots={[]}
                  locale={locale}
                />
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
