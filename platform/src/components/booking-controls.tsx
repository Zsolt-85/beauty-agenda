"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { t, type Locale } from "@/lib/i18n/messages";
import { BUSINESS_TIME_ZONE, type Slot } from "@/lib/availability";

/**
 * Cancel/reschedule controls on /my. every action goes through the signed
 * booking token to the server route; the browser never writes to Supabase.
 */
export default function BookingControls({
  token,
  bookingId,
  slots,
  locale,
}: {
  token: string;
  bookingId: string;
  slots: Slot[];
  locale: Locale;
}) {
  const router = useRouter();
  const [startAt, setStartAt] = useState(slots[0]?.start ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  async function act(action: "cancel" | "reschedule") {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          action,
          ...(action === "reschedule" ? { startAt } : {}),
        }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? t(locale, "booking.error.generic"));
        return;
      }
      router.refresh();
    } catch {
      setError(t(locale, "booking.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="booking-controls">
      <button type="button" onClick={() => act("cancel")} disabled={busy || !hydrated}>
        {t(locale, "my.cancel")}
      </button>
      {slots.length > 0 && (
        <>
          <label htmlFor={`reschedule-${bookingId}`}>
            {t(locale, "my.reschedule")}
          </label>
          <select
            id={`reschedule-${bookingId}`}
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
          >
            {slots.map((slot) => (
              <option key={slot.start} value={slot.start}>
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
          <button
            type="button"
            onClick={() => act("reschedule")}
            disabled={busy || !hydrated || !startAt}
          >
            {t(locale, "my.reschedule")}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
