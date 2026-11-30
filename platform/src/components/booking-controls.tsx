"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import DayStrip, { type BookingDay } from "@/components/DayStrip";
import SlotList, { type SlotOption } from "@/components/SlotList";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { BUSINESS_TIME_ZONE, type Slot } from "@/lib/availability";
import { businessDayKey, formatDateTime } from "@/lib/format";
import { interpolate, t, type Locale } from "@/lib/i18n/messages";
import styles from "./booking-modal.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Cancel/reschedule controls on /my. every action goes through the signed
 * booking token to the server route; the browser never writes to Supabase.
 * The pickers are the same DayStrip/SlotList used by the booking dialog.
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
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [startAt, setStartAt] = useState(slots[0]?.start ?? "");
  const [selectedDay, setSelectedDay] = useState(() =>
    slots[0] ? businessDayKey(slots[0].start) : businessDayKey(new Date()),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { days, byDay } = useMemo(() => {
    const grouped = new Map<string, Slot[]>();
    for (const slot of slots) {
      const key = businessDayKey(slot.start);
      grouped.set(key, [...(grouped.get(key) ?? []), slot]);
    }
    const available = [...grouped.keys()].sort();
    const todayKey = businessDayKey(new Date());
    const first = available[0];
    const startKey =
      first &&
      Date.parse(`${first}T00:00:00Z`) >
        Date.parse(`${todayKey}T00:00:00Z`) + 6 * DAY_MS
        ? first
        : todayKey;
    const strip: BookingDay[] = [];
    for (let index = 0; index < 7; index += 1) {
      const date = new Date(Date.parse(`${startKey}T00:00:00Z`) + index * DAY_MS);
      const key = businessDayKey(date);
      strip.push({
        date: key,
        weekday: formatDateTime(date, locale, { weekday: "short" }),
        day: formatDateTime(date, locale, { day: "2-digit" }),
        label: formatDateTime(date, locale, {
          weekday: "long",
          day: "numeric",
          month: "long",
        }),
        disabled: (grouped.get(key)?.length ?? 0) === 0,
      });
    }
    return { days: strip, byDay: grouped };
  }, [slots, locale]);

  const slotOptions: SlotOption[] = (byDay.get(selectedDay) ?? []).map((slot) => ({
    start: slot.start,
    label: formatDateTime(slot.start, locale, {
      hour: "2-digit",
      minute: "2-digit",
    }),
    price: "",
  }));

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
      setConfirmingCancel(false);
      setRescheduling(false);
      router.refresh();
    } catch {
      setError(t(locale, "booking.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  function selectDay(date: string) {
    setSelectedDay(date);
    setStartAt(byDay.get(date)?.[0]?.start ?? "");
  }

  return (
    <div data-testid="booking-controls" className={styles.actions}>
      {confirmingCancel ? (
        <div className={styles.section} role="group" aria-label={t(locale, "my.cancel")}>
          <p>{t(locale, "my.cancel.confirm")}</p>
          <div className={styles.actions}>
            <Button onClick={() => act("cancel")} disabled={busy || !hydrated}>
              {t(locale, "my.cancel.confirmAction")}
            </Button>
            <Button
              variant="outline"
              onClick={() => setConfirmingCancel(false)}
              disabled={busy}
            >
              {t(locale, "my.cancel.keep")}
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          <Button
            variant="outline"
            onClick={() => setConfirmingCancel(true)}
            disabled={busy || !hydrated}
          >
            {t(locale, "my.cancel")}
          </Button>
          {slots.length > 0 && (
            <Button
              variant="secondary"
              aria-expanded={rescheduling}
              onClick={() => setRescheduling((open) => !open)}
              disabled={busy || !hydrated}
            >
              {t(locale, "my.reschedule")}
            </Button>
          )}
        </div>
      )}

      {rescheduling && !confirmingCancel && (
        <section
          className={styles.section}
          aria-labelledby={`reschedule-heading-${bookingId}`}
        >
          <h4 id={`reschedule-heading-${bookingId}`}>
            {t(locale, "my.reschedule.choose")}
          </h4>
          <DayStrip days={days} selected={selectedDay} onSelect={selectDay} />
          <p className={styles.timezone}>
            {interpolate(t(locale, "booking.timezone"), { zone: BUSINESS_TIME_ZONE })}
          </p>
          {slotOptions.length > 0 ? (
            <SlotList slots={slotOptions} selected={startAt} onSelect={setStartAt} />
          ) : (
            <p className={styles.empty}>{t(locale, "my.noSlots")}</p>
          )}
          <div className={styles.actions}>
            <Button
              onClick={() => act("reschedule")}
              disabled={busy || !hydrated || !startAt}
            >
              {t(locale, "my.reschedule.confirm")}
            </Button>
          </div>
        </section>
      )}

      {error && (
        <Alert tone="error" role="alert">
          {error}
        </Alert>
      )}
    </div>
  );
}
