import { notFound } from "next/navigation";
import BookingForm from "@/components/booking-form";
import SiteHeader from "@/components/site-header";
import { loadBookingPreview } from "@/lib/bookings";
import { complementaryProfiles, groupByProfile, loadCatalog } from "@/lib/catalog";
import { DEFAULT_LOCALE, isLocale, t } from "@/lib/i18n/messages";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Booking starts from the public catalog view (anon client, RLS) and adds a
 * server-only availability preview: only slot times are sent to the browser,
 * never another client's booking or phone number.
 */
export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ profileId: string }>;
  searchParams: SearchParams;
}) {
  const { profileId } = await params;
  const search = await searchParams;
  const locale = isLocale(search.locale) ? search.locale : DEFAULT_LOCALE;

  let data;
  let slots;
  try {
    [data, slots] = await Promise.all([
      loadCatalog(),
      loadBookingPreview(profileId),
    ]);
  } catch {
    return (
      <main>
        <SiteHeader locale={locale} pathname={`/book/${profileId}`} />
        <p role="alert">{t(locale, "catalog.error")}</p>
      </main>
    );
  }

  const profile = data.profiles.find((row) => row.id === profileId);
  if (!profile) notFound();

  const services = groupByProfile(data.services).get(profile.id) ?? [];
  const suggestions = complementaryProfiles(profile, data);

  return (
    <main>
      <SiteHeader locale={locale} pathname={`/book/${profileId}`} />
      <a href={`/p/${profile.slug}?locale=${locale}`}>
        ← {t(locale, "booking.back")}
      </a>
      <h1>{t(locale, "booking.title")}</h1>
      <p>{profile.business_name}</p>
      <BookingForm
        profile={profile}
        services={services}
        slots={slots}
        suggestions={suggestions}
        locale={locale}
      />
    </main>
  );
}
