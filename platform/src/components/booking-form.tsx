"use client";

import { useState, type FormEvent } from "react";
import ComplementaryServices from "@/components/complementary-services";
import { BUSINESS_TIME_ZONE, type Slot } from "@/lib/availability";
import type { Profile, Service } from "@/lib/db/types";
import { t, type Locale } from "@/lib/i18n/messages";

interface Confirmation {
  signedLink: string;
  whatsappText: string;
  whatsappUrl: string;
}

/**
 * The only client-side part of booking: it posts to the server route, never to
 * Supabase. Prices are display-only text on the profile; no card, deposit,
 * invoice or payment field exists here.
 */
export default function BookingForm({
  profile,
  services,
  slots,
  suggestions,
  locale,
}: {
  profile: Profile;
  services: Service[];
  slots: Slot[];
  suggestions: Profile[];
  locale: Locale;
}) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [startAt, setStartAt] = useState(slots[0]?.start ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          serviceId,
          startAt,
          name,
          phone,
          email,
          locale,
        }),
      });
      const payload = (await response.json()) as Confirmation & {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error ?? t(locale, "booking.error.generic"));
        return;
      }
      setConfirmation(payload);
    } catch {
      setError(t(locale, "booking.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <section data-testid="booking-confirmation">
        <h2>{t(locale, "booking.confirmation")}</h2>
        <p>
          <a data-testid="booking-signed-link" href={confirmation.signedLink}>
            {t(locale, "booking.link")}
          </a>
        </p>
        <p data-testid="booking-whatsapp-text">{confirmation.whatsappText}</p>
        <p>
          <a
            data-testid="booking-whatsapp-link"
            href={confirmation.whatsappUrl}
            target="_blank"
            rel="noreferrer"
          >
            {t(locale, "booking.whatsapp")}
          </a>
        </p>
        <ComplementaryServices
          profile={profile}
          suggestions={suggestions}
          locale={locale}
          titleKey="booking.complementary.title"
        />
      </section>
    );
  }

  return (
    <form data-testid="booking-form" onSubmit={submit}>
      <div>
        <label htmlFor="booking-service">{t(locale, "booking.form.service")}</label>
        <select
          id="booking-service"
          value={serviceId}
          onChange={(event) => setServiceId(event.target.value)}
          required
        >
          {services.length === 0 && <option value="">—</option>}
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="booking-slot">{t(locale, "booking.form.slot")}</label>
        <select
          id="booking-slot"
          value={startAt}
          onChange={(event) => setStartAt(event.target.value)}
          required
        >
          {slots.length === 0 && <option value="">—</option>}
          {slots.map((slot) => (
            <option key={slot.start} value={slot.start} data-testid="booking-slot-option">
              {new Date(slot.start).toLocaleString("en-GB", {
                timeZone: BUSINESS_TIME_ZONE,
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="booking-name">{t(locale, "booking.form.name")}</label>
        <input
          id="booking-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="booking-phone">{t(locale, "booking.form.phone")}</label>
        <input
          id="booking-phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="booking-email">{t(locale, "booking.form.email")}</label>
        <input
          id="booking-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy || !serviceId || !startAt}>
        {t(locale, "booking.form.submit")}
      </button>
    </form>
  );
}
