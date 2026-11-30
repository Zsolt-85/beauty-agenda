"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import ComplementaryServices from "@/components/complementary-services";
import DayStrip, { type BookingDay } from "@/components/DayStrip";
import SlotList, { type SlotOption } from "@/components/SlotList";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import { BUSINESS_TIME_ZONE, type Slot } from "@/lib/availability";
import type { Profile, Service } from "@/lib/db/types";
import { formatDateTime } from "@/lib/format";
import { IMG } from "@/lib/images";
import {
  interpolate,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import styles from "./booking-modal.module.css";

interface Confirmation {
  signedLink: string;
  whatsappText: string;
  whatsappUrl: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Stable numeric calendar keys; never shown to the user. */
const DAY_KEY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dayKey(value: Date | string): string {
  return DAY_KEY_FORMAT.format(typeof value === "string" ? new Date(value) : value);
}

/**
 * The only client-side part of booking: it posts to the server route, never to
 * Supabase. One service per booking, display-only prices, no card/deposit field.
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
  const [selectedDay, setSelectedDay] = useState(() =>
    slots[0] ? dayKey(slots[0].start) : dayKey(new Date()),
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const timeHeadingRef = useRef<HTMLHeadingElement>(null);
  const confirmationRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const { days, byDay, availableDays } = useMemo(() => {
    const grouped = new Map<string, Slot[]>();
    for (const slot of slots) {
      const key = dayKey(slot.start);
      grouped.set(key, [...(grouped.get(key) ?? []), slot]);
    }
    const available = [...grouped.keys()].sort();
    const todayKey = dayKey(new Date());
    const first = available[0];
    // Keep seven days in the strip and always include the first bookable one.
    const startKey =
      first && Date.parse(`${first}T00:00:00Z`) > Date.parse(`${todayKey}T00:00:00Z`) + 6 * DAY_MS
        ? first
        : todayKey;
    const strip: BookingDay[] = [];
    for (let index = 0; index < 7; index += 1) {
      const date = new Date(Date.parse(`${startKey}T00:00:00Z`) + index * DAY_MS);
      const key = dayKey(date);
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
    return { days: strip, byDay: grouped, availableDays: available };
  }, [slots, locale]);

  const chosenService = services.find((service) => service.id === serviceId);
  const image =
    profile.category === "nails"
      ? IMG.nails
      : profile.category === "facial"
        ? IMG.facial
        : IMG.massage;
  const daySlots = byDay.get(selectedDay) ?? [];
  const slotOptions: SlotOption[] = daySlots.map((slot) => ({
    start: slot.start,
    label: formatDateTime(slot.start, locale, { hour: "2-digit", minute: "2-digit" }),
    price: chosenService?.price_display ?? "",
  }));
  const nextAvailable = availableDays.find((key) => key !== selectedDay);

  useEffect(() => {
    if (confirmation && open) confirmationRef.current?.focus();
  }, [confirmation, open]);

  function selectDay(date: string) {
    setSelectedDay(date);
    setStartAt(byDay.get(date)?.[0]?.start ?? "");
  }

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

  async function copyLink() {
    try {
      await navigator.clipboard?.writeText(confirmation?.signedLink ?? "");
      setCopied(true);
    } catch {
      // Clipboard is optional; the signed link above stays selectable.
    }
  }

  return (
    <>
      <div className={styles.closed}>
        <Button ref={triggerRef} data-testid="booking-open" onClick={() => setOpen(true)}>
          {t(locale, "booking.reopen")}
        </Button>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t(locale, "booking.title")}
        closeLabel={t(locale, "common.close")}
        restoreFocusTo={triggerRef}
      >
        {confirmation ? (
          <section
            ref={confirmationRef}
            tabIndex={-1}
            className={styles.confirmation}
            data-testid="booking-confirmation"
            aria-live="polite"
          >
            <h3>{t(locale, "booking.confirmation")}</h3>
            <dl className={styles.summaryList}>
              <div>
                <dt>{t(locale, "booking.confirmation.provider")}</dt>
                <dd>{profile.business_name}</dd>
              </div>
              <div>
                <dt>{t(locale, "booking.confirmation.service")}</dt>
                <dd>{chosenService?.name}</dd>
              </div>
              <div>
                <dt>{t(locale, "booking.confirmation.when")}</dt>
                <dd>{formatDateTime(startAt, locale)}</dd>
              </div>
            </dl>
            <p className={styles.payNote}>{t(locale, "booking.confirmation.pay")}</p>
            <div className={styles.links}>
              <a data-testid="booking-signed-link" href={confirmation.signedLink}>
                {t(locale, "booking.link")}
              </a>
              <Button variant="outline" onClick={copyLink}>
                {copied ? t(locale, "booking.copied") : t(locale, "booking.copy")}
              </Button>
              <p data-testid="booking-whatsapp-text">{confirmation.whatsappText}</p>
              <a
                data-testid="booking-whatsapp-link"
                href={confirmation.whatsappUrl}
                target="_blank"
                rel="noreferrer"
              >
                {t(locale, "booking.whatsapp")}
              </a>
            </div>
            <ComplementaryServices
              profile={profile}
              suggestions={suggestions}
              locale={locale}
              titleKey="booking.complementary.title"
            />
          </section>
        ) : (
          <form data-testid="booking-form" onSubmit={submit}>
            <section className={styles.section} aria-labelledby="booking-summary-heading">
              <p className={styles.step}>
                {interpolate(t(locale, "booking.step"), { current: "1" })}
              </p>
              <h3 id="booking-summary-heading">{t(locale, "booking.summary.title")}</h3>
              <div className={styles.summary}>
                <img
                  className={styles.summaryImage}
                  src={image}
                  alt={t(locale, "booking.summary.imageAlt")}
                  width={96}
                  height={72}
                />
                <dl className={styles.summaryList}>
                  <div>
                    <dt>{t(locale, "booking.confirmation.provider")}</dt>
                    <dd>{profile.business_name}</dd>
                  </div>
                  <div>
                    <dt>{t(locale, "booking.confirmation.service")}</dt>
                    <dd>{chosenService?.name}</dd>
                  </div>
                  <div>
                    <dt>{t(locale, "profile.duration")}</dt>
                    <dd>
                      {interpolate(t(locale, "profile.minutes"), {
                        count: String(chosenService?.duration_min ?? 0),
                      })}
                    </dd>
                  </div>
                  <div>
                    <dt>{t(locale, "profile.price")}</dt>
                    <dd>{chosenService?.price_display}</dd>
                  </div>
                </dl>
              </div>
              <Field id="booking-service" label={t(locale, "booking.form.service")}>
                <select
                  id="booking-service"
                  className={styles.input}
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
              </Field>
              <div className={styles.actions}>
                <Button onClick={() => timeHeadingRef.current?.focus()}>
                  {t(locale, "booking.summary.next")}
                </Button>
              </div>
            </section>

            <section className={styles.section} aria-labelledby="booking-time-heading">
              <p className={styles.step}>
                {interpolate(t(locale, "booking.step"), { current: "2" })}
              </p>
              <h3 id="booking-time-heading" ref={timeHeadingRef} tabIndex={-1}>
                {t(locale, "booking.step2.title")}
              </h3>
              <DayStrip days={days} selected={selectedDay} onSelect={selectDay} />
              <p className={styles.timezone} data-testid="booking-timezone">
                {interpolate(t(locale, "booking.timezone"), { zone: BUSINESS_TIME_ZONE })}
              </p>
              {slotOptions.length > 0 ? (
                <SlotList slots={slotOptions} selected={startAt} onSelect={setStartAt} />
              ) : (
                <div className={styles.empty}>
                  <p>{t(locale, "booking.step2.empty")}</p>
                  {nextAvailable && (
                    <Button onClick={() => selectDay(nextAvailable)}>
                      {t(locale, "booking.day.nextAvailable")}
                    </Button>
                  )}
                </div>
              )}
              {/* Native control keeps generated values and the existing
                  labelled-selectOption/testid contract while the designed rows
                  above are the only ones exposed to AT and keyboard users. */}
              <div className={styles.nativeSelect} aria-hidden="true">
                <label htmlFor="booking-slot">{t(locale, "booking.form.slot")}</label>
                <select
                  id="booking-slot"
                  tabIndex={-1}
                  value={startAt}
                  onChange={(event) => {
                    const start = event.target.value;
                    setStartAt(start);
                    if (start) setSelectedDay(dayKey(start));
                  }}
                  required
                >
                  {slots.length === 0 && <option value="">—</option>}
                  {slots.map((slot) => (
                    <option
                      key={slot.start}
                      value={slot.start}
                      data-testid="booking-slot-option"
                    >
                      {formatDateTime(slot.start, locale, {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            <section className={styles.section} aria-labelledby="booking-details-heading">
              <p className={styles.step}>
                {interpolate(t(locale, "booking.step"), { current: "3" })}
              </p>
              <h3 id="booking-details-heading" tabIndex={-1}>
                {t(locale, "booking.step3.title")}
              </h3>
              <div className={styles.fields}>
                <Field id="booking-name" label={t(locale, "booking.form.name")}>
                  <input
                    id="booking-name"
                    className={styles.input}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    required
                  />
                </Field>
                <Field
                  id="booking-phone"
                  label={t(locale, "booking.form.phone")}
                  hint={t(locale, "booking.form.phone.hint")}
                >
                  <input
                    id="booking-phone"
                    className={styles.input}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    required
                  />
                </Field>
                <Field id="booking-email" label={t(locale, "booking.form.email")}>
                  <input
                    id="booking-email"
                    className={styles.input}
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </Field>
              </div>
            </section>

            {error && (
              <Alert tone="error" role="alert">
                {error}
              </Alert>
            )}
            <div className={styles.actions}>
              <Button type="submit" disabled={busy || !serviceId || !startAt}>
                {t(locale, "booking.form.submit")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
