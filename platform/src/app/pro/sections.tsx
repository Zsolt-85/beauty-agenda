"use client";

import { useState, type FormEvent } from "react";
import type { ProviderState } from "@/lib/provider";
import {
  interpolate,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import styles from "./pro.module.css";

export type ProAction = (action: string, input?: Record<string, unknown>) => Promise<void>;

function Card({
  title,
  testId,
  children,
}: {
  title: React.ReactNode;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.card} data-testid={testId}>
      <h2 className={styles.cardTitle}>{title}</h2>
      {children}
    </section>
  );
}

export function Countdown({
  locale,
  accessUntil,
}: {
  locale: Locale;
  accessUntil: string | null;
}) {
  const remaining = accessUntil
    ? Math.ceil((new Date(accessUntil).getTime() - Date.now()) / 86_400_000)
    : 0;
  const state = remaining <= 0 ? "locked" : remaining <= 7 ? "soon" : "active";
  const label =
    state === "locked"
      ? t(locale, "pro.countdown.locked")
      : remaining === 1
        ? t(locale, "pro.countdown.today")
        : interpolate(t(locale, "pro.countdown.days"), { count: String(remaining) });
  return (
    <div
      className={`${styles.countdown} ${styles[state]}`}
      data-testid="pro-countdown"
      data-state={state}
    >
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </div>
  );
}

const STAT_KEYS = [
  "bookings",
  "newClients",
  "returningClients",
  "cancellations",
  "occupancyPercent",
  "rating",
  "crossBookings",
  "creditsEarned",
] as const;

export function StatGrid({ locale, data }: { locale: Locale; data: ProviderState }) {
  return (
    <Card title={t(locale, "pro.stats.title")} testId="pro-stats">
      <p className={styles.muted}>{t(locale, "pro.stats.window")}</p>
      <div className={styles.statGrid}>
        {STAT_KEYS.map((key) => {
          const value = data.stats[key];
          const shown =
            key === "occupancyPercent" ? `${value}%` : key === "rating" ? (value ?? "—") : value;
          return (
            <div className={styles.stat} key={key}>
              <span className={styles.statValue}>{shown}</span>
              <span className={styles.statLabel}>
                {t(locale, `pro.stats.${key === "occupancyPercent" ? "occupancy" : key}`)}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function ServicesSection({
  locale,
  data,
  onAction,
}: {
  locale: Locale;
  data: ProviderState;
  onAction: ProAction;
}) {
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("60");
  const [price, setPrice] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    await onAction("addService", {
      name,
      durationMin: Number(duration),
      priceDisplay: price,
    });
    setName("");
    setPrice("");
  }

  return (
    <Card title={t(locale, "pro.services.title")} testId="pro-services">
      <ul className={styles.list}>
        {data.services.map((service) => (
          <li className={styles.listRow} key={service.id}>
            <div>
              <strong>{service.name}</strong>
              <span className={styles.muted}>
                {service.duration_min} min · {service.price_display}
              </span>
            </div>
            <button
              type="button"
              className={styles.quietButton}
              onClick={() =>
                onAction("setServiceActive", { id: service.id, active: !service.active })
              }
            >
              {service.active
                ? t(locale, "pro.services.deactivate")
                : t(locale, "pro.services.activate")}
            </button>
          </li>
        ))}
      </ul>
      <form className={styles.formRow} onSubmit={submit}>
        <label>
          {t(locale, "pro.services.name")}
          <input data-testid="pro-service-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          {t(locale, "pro.services.duration")}
          <input data-testid="pro-service-duration" type="number" min="1" value={duration} onChange={(e) => setDuration(e.target.value)} required />
        </label>
        <label>
          {t(locale, "pro.services.price")}
          <input data-testid="pro-service-price" value={price} onChange={(e) => setPrice(e.target.value)} required />
        </label>
        <button className={styles.primary} data-testid="pro-add-service" type="submit">
          {t(locale, "pro.services.add")}
        </button>
      </form>
    </Card>
  );
}

export function HoursSection({
  locale,
  data,
  onAction,
}: {
  locale: Locale;
  data: ProviderState;
  onAction: ProAction;
}) {
  const [weekday, setWeekday] = useState("1");
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("18:00");
  const [slot, setSlot] = useState("60");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");

  return (
    <Card title={t(locale, "pro.hours.title")} testId="pro-hours">
      <ul className={styles.list}>
        {data.rules.map((rule) => (
          <li className={styles.listRow} key={rule.id}>
            <span>
              {t(locale, `weekday.${rule.weekday}`)} · {rule.start_time}–{rule.end_time} · {rule.slot_minutes} min
            </span>
            <button type="button" className={styles.quietButton} onClick={() => onAction("deleteRule", { id: rule.id })}>
              {t(locale, "pro.hours.remove")}
            </button>
          </li>
        ))}
        {data.exceptions.map((exception) => (
          <li className={styles.listRow} key={exception.id}>
            <span>
              {exception.date} · {exception.reason ?? ""}
            </span>
            <button type="button" className={styles.quietButton} onClick={() => onAction("deleteException", { id: exception.id })}>
              {t(locale, "pro.hours.remove")}
            </button>
          </li>
        ))}
      </ul>
      <form
        className={styles.formRow}
        onSubmit={(event) => {
          event.preventDefault();
          onAction("addRule", {
            weekday: Number(weekday),
            startTime: start,
            endTime: end,
            slotMinutes: Number(slot),
          });
        }}
      >
        <label>
          {t(locale, "pro.hours.weekday")}
          <select value={weekday} onChange={(e) => setWeekday(e.target.value)}>
            {[0, 1, 2, 3, 4, 5, 6].map((day) => (
              <option key={day} value={day}>{t(locale, `weekday.${day}`)}</option>
            ))}
          </select>
        </label>
        <label>{t(locale, "pro.hours.start")}<input type="time" value={start} onChange={(e) => setStart(e.target.value)} required /></label>
        <label>{t(locale, "pro.hours.end")}<input type="time" value={end} onChange={(e) => setEnd(e.target.value)} required /></label>
        <label>{t(locale, "pro.hours.slot")}<input type="number" min="1" value={slot} onChange={(e) => setSlot(e.target.value)} required /></label>
        <button className={styles.primary} type="submit">{t(locale, "pro.hours.add")}</button>
      </form>
      <form
        className={styles.formRow}
        onSubmit={(event) => {
          event.preventDefault();
          onAction("addException", { date, reason });
          setDate("");
          setReason("");
        }}
      >
        <label>{t(locale, "pro.hours.exceptionDate")}<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <label>{t(locale, "pro.hours.reason")}<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <button className={styles.primary} type="submit">{t(locale, "pro.hours.addException")}</button>
      </form>
    </Card>
  );
}

export function ProfileSection({
  locale,
  data,
  onAction,
}: {
  locale: Locale;
  data: ProviderState;
  onAction: ProAction;
}) {
  const contact = data.profile.contact ?? {};
  const [description, setDescription] = useState(data.profile.description ?? "");
  const [phone, setPhone] = useState(contact.phoneDisplay ?? "");
  const [whatsapp, setWhatsapp] = useState(contact.whatsapp ?? "");
  const [facebook, setFacebook] = useState(contact.facebook ?? "");

  return (
    <Card title={t(locale, "pro.profile.title")} testId="pro-profile">
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          onAction("saveProfile", {
            description,
            phoneDisplay: phone,
            whatsapp,
            facebook,
          });
        }}
      >
        <label>
          {t(locale, "pro.profile.description")}
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>{t(locale, "pro.profile.phone")}<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>{t(locale, "pro.profile.whatsapp")}<input type="url" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="https://wa.me/…" /></label>
        <label>{t(locale, "pro.profile.facebook")}<input type="url" value={facebook} onChange={(e) => setFacebook(e.target.value)} placeholder="https://facebook.com/…" /></label>
        <button className={styles.primary} type="submit">{t(locale, "pro.profile.save")}</button>
      </form>
    </Card>
  );
}

export function ExtendCard({
  locale,
  onAction,
}: {
  locale: Locale;
  onAction: ProAction;
}) {
  const [code, setCode] = useState("");
  return (
    <Card title={t(locale, "pro.extend.title")} testId="pro-extend-card">
      <p className={styles.lead}>{t(locale, "pro.extend.lead")}</p>
      <ol className={styles.steps}>
        <li>{t(locale, "pro.extend.step1")}</li>
        <li>{t(locale, "pro.extend.step2")}</li>
        <li>{t(locale, "pro.extend.step3")}</li>
      </ol>
      <p className={styles.trust}>{t(locale, "pro.extend.trust")}</p>
      <form
        className={styles.formRow}
        onSubmit={(event) => {
          event.preventDefault();
          onAction("redeem", { code });
          setCode("");
        }}
      >
        <label>
          {t(locale, "pro.access.code")}
          <input data-testid="pro-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
        </label>
        <button className={styles.primary} data-testid="pro-redeem" type="submit">
          {t(locale, "pro.access.redeem")}
        </button>
      </form>
    </Card>
  );
}
