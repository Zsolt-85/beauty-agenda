import BookingControls from "@/components/booking-controls";
import SiteHeader from "@/components/site-header";
import { RouteError } from "@/lib/admin";
import { BUSINESS_TIME_ZONE, type Slot } from "@/lib/availability";
import { loadBookingPreview } from "@/lib/bookings";
import {
  loadClientBookings,
  loadPublicNames,
  type ClientBooking,
  type PortalNames,
} from "@/lib/client-portal";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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
  locale: "ro" | "hu" | "en";
}) {
  const { booking, eligibility, reviewLink } = entry;
  return (
    <li data-testid="my-booking">
      <p>
        {names.profiles.get(booking.profile_id) ?? booking.profile_id} ·{" "}
        {names.services.get(booking.service_id) ?? booking.service_id}
      </p>
      <p>
        {formatTime(booking.start_at)} · {booking.status}
      </p>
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
      <main>
        <SiteHeader locale={locale} pathname="/my" />
        <h1>{t(locale, "my.title")}</h1>
        <p role="alert">{message}</p>
      </main>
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
    <main data-testid="my-bookings">
      <SiteHeader locale={locale} pathname="/my" />
      <a href={`/?locale=${locale}`}>← {t(locale, "profile.back")}</a>
      <h1>{t(locale, "my.title")}</h1>

      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading">{t(locale, "my.upcoming")}</h2>
        {upcoming.length === 0 ? (
          <p>{t(locale, "my.noBookings")}</p>
        ) : (
          <ul>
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

      <section aria-labelledby="past-heading">
        <h2 id="past-heading">{t(locale, "my.past")}</h2>
        {past.length === 0 ? (
          <p>{t(locale, "my.noBookings")}</p>
        ) : (
          <ul>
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
  );
}
