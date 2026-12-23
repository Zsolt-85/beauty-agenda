import { BUSINESS_TIME_ZONE } from "@/lib/availability";
import type { AvailabilityRule, Profile, Service } from "@/lib/db/types";
import {
  interpolate,
  t,
  type Locale,
} from "@/lib/i18n/messages";
import { localeHref } from "@/lib/links";
import Badge from "./ui/Badge";
import styles from "./ProviderRail.module.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAY_NUMBER: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function minuteOfDay(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

/** Open/closed is computed in the business zone, never in the visitor's zone. */
function isOpenNow(rules: AvailabilityRule[], now: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  const weekday = WEEKDAY_NUMBER[part("weekday")];
  const minute = minuteOfDay(`${part("hour")}:${part("minute")}`);

  return rules.some(
    (rule) =>
      rule.weekday === weekday &&
      minute >= minuteOfDay(rule.start_time) &&
      minute < minuteOfDay(rule.end_time),
  );
}

/**
 * The sticky profile rail. When the professional has published a salon
 * address, it is shown and used for the map search; otherwise the map link
 * searches the city + category area and says so.
 */
export default function ProviderRail({
  profile,
  services,
  rules,
  locale,
}: {
  profile: Profile;
  services: Service[];
  rules: AvailabilityRule[];
  locale: Locale;
}) {
  const bookHref = localeHref(`/book/${profile.id}`, locale);
  const mapQuery = encodeURIComponent(
    profile.address ? `${profile.city} ${profile.address}` : `${profile.city} ${profile.category}`,
  );
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  const open = isOpenNow(rules, new Date());

  return (
    <aside className={styles.rail} aria-label={t(locale, "profile.book")} data-testid="provider-rail">
      <div className={styles.map} aria-hidden="true">
        <svg className={styles.pin} viewBox="0 0 20 20">
          <path d="M10 2a6 6 0 0 0-6 6c0 4.2 6 10 6 10s6-5.8 6-10a6 6 0 0 0-6-6zm0 8.5A2.5 2.5 0 1 1 10 5.5a2.5 2.5 0 0 1 0 5z" />
        </svg>
      </div>

      <p className={styles.area}>
        <span>{profile.city}</span>
        <Badge>{profile.category}</Badge>
      </p>
      {profile.address && (
        <p className={styles.address} data-testid="profile-address">
          {profile.address}
        </p>
      )}
      <a
        className={styles.mapLink}
        href={mapHref}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="area-map-link"
      >
        {t(locale, "profile.map.area")}
      </a>
      <p className={styles.note}>
        {t(locale, profile.address ? "profile.map.addressNote" : "profile.map.note")}
      </p>

      <section className={styles.hours} aria-labelledby="rail-hours-heading">
        <h2 id="rail-hours-heading">{t(locale, "profile.hours")}</h2>
        <p className={styles.status} data-testid="opening-status">
          <Badge tone={open ? "success" : "neutral"}>
            {t(locale, open ? "profile.open" : "profile.closed")}
          </Badge>
        </p>
        <ul className={styles.hoursList} data-testid="opening-hours">
          {WEEKDAYS.map((_, weekday) => {
            const dayRules = rules.filter((rule) => rule.weekday === weekday);
            return (
              <li
                key={weekday}
                data-testid={dayRules.length > 0 ? "availability-rule" : undefined}
              >
                <span>{t(locale, `weekday.${weekday}`)}</span>
                <span>
                  {dayRules.length > 0
                    ? dayRules
                        .map((rule) => `${rule.start_time}–${rule.end_time}`)
                        .join(", ")
                    : t(locale, "profile.hours.closed")}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className={styles.serviceCount}>
        {interpolate(t(locale, "profile.service.count"), {
          count: String(services.length),
        })}
      </p>
      <a className={styles.cta} href={bookHref}>
        {t(locale, "profile.book")}
      </a>

      <a className={styles.mobileBar} href={bookHref} data-testid="mobile-book-bar">
        {t(locale, "profile.service.reserve")}
      </a>
    </aside>
  );
}
