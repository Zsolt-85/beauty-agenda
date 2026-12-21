/**
 * Admin console layout primitives and presentation helpers.
 *
 * The console is English for v1, but every visible string still comes from the
 * one translation dictionary. `displayReference` and `formatAdminDate` keep
 * identifiers and ISO timestamps out of the rendered console without changing
 * what the API sends or stores.
 */

import type { ReactNode } from "react";
import type { BadgeTone } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/format";
import { interpolate, t } from "@/lib/i18n/messages";
import styles from "./page.module.css";

/**
 * A UI-only request for confirmation. The page maps the kind back to the same
 * admin action body the console has always POSTed.
 */
export interface PendingAction {
  kind: "approve" | "pause" | "activate" | "complete" | "remove";
  /** Provider name, masked client reference or category pairing for the copy. */
  name: string;
  profileId?: string;
  bookingId?: string;
  suggestionId?: string;
}

export const ADMIN_LOCALE = "en" as const;

/** Translate an admin string (or a shared key) for the English console. */
export function adminText(key: string, values?: Record<string, string>): string {
  const text = t(ADMIN_LOCALE, key);
  return values ? interpolate(text, values) : text;
}

export const ADMIN_SECTIONS = [
  { id: "admin-overview", labelKey: "admin.nav.overview" },
  { id: "admin-providers", labelKey: "admin.nav.providers" },
  { id: "admin-bookings", labelKey: "admin.nav.bookings" },
  { id: "admin-services", labelKey: "admin.nav.services" },
  { id: "admin-credits", labelKey: "admin.nav.credits" },
  { id: "admin-pro-access", labelKey: "admin.nav.proAccess" },
  { id: "admin-audit", labelKey: "admin.nav.audit" },
] as const;

export interface AdminSectionProps {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}

/** One labelled console section; every section has a rail link of the same id. */
export default function AdminSection({
  id,
  title,
  description,
  children,
}: AdminSectionProps) {
  return (
    <section
      id={id}
      className={styles.section}
      aria-labelledby={`${id}-heading`}
    >
      <div className={styles.sectionHead}>
        <h2 id={`${id}-heading`} className={styles.sectionTitle}>
          {title}
        </h2>
        {description && <p className={styles.sectionDescription}>{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Six labelled in-page links; becomes a horizontal rail on small screens. */
export function AdminRail() {
  return (
    <nav className={styles.rail} aria-label={adminText("admin.rail.label")}>
      <p className={styles.railTitle}>{adminText("admin.title")}</p>
      <ul className={styles.railList}>
        {ADMIN_SECTIONS.map((section) => (
          <li key={section.id}>
            <a className={styles.railLink} href={`#${section.id}`}>
              {adminText(section.labelKey)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Readable local date/time; null and malformed values get a neutral marker. */
export function formatAdminDate(value: string | null | undefined): string {
  if (!value || Number.isNaN(Date.parse(value))) {
    return adminText("admin.value.none");
  }
  return formatDateTime(value, ADMIN_LOCALE);
}

/** Mask a UUID to its last four characters instead of printing the whole id. */
export function displayReference(value: string | null | undefined): string {
  if (!value) return adminText("admin.value.none");
  const tail = value.replaceAll("-", "").slice(-4).toUpperCase();
  return tail ? `•••• ${tail}` : adminText("admin.value.none");
}

/** Turn an audit target into a provider name, a category pair or a masked ref. */
export function formatAuditTarget(
  target: string,
  providerNames: Map<string, string>,
): string {
  if (providerNames.has(target)) return providerNames.get(target)!;
  if (target.includes("->")) {
    const [from, to] = target.split("->");
    return `${from} → ${to}`;
  }
  return displayReference(target);
}

const ACTION_KEYS: Record<string, string> = {
  approve: "admin.audit.action.approve",
  pause: "admin.audit.action.pause",
  activate: "admin.audit.action.activate",
  complete: "admin.audit.action.complete",
  add_service: "admin.audit.action.add_service",
  add_availability_rule: "admin.audit.action.add_availability_rule",
  add_availability_exception: "admin.audit.action.add_availability_exception",
  add_complementary: "admin.audit.action.add_complementary",
  remove_complementary: "admin.audit.action.remove_complementary",
  make_access_code: "admin.audit.action.make_access_code",
  make_pro_link: "admin.audit.action.make_pro_link",
};

/** Human action name for the capped audit list. */
export function actionLabel(action: string): string {
  return adminText(ACTION_KEYS[action] ?? "admin.audit.action.unknown");
}

const KNOWN_STATUSES = new Set([
  "pending",
  "active",
  "paused",
  "confirmed",
  "completed",
  "cancelled",
]);

/** Status tokens become readable English labels without showing raw keys. */
export function statusText(status: string): string {
  return adminText(
    KNOWN_STATUSES.has(status) ? `admin.status.${status}` : "admin.status.unknown",
  );
}

/** Shared badge tone for profile, booking and service statuses. */
export function statusTone(status: string): BadgeTone {
  if (status === "active" || status === "confirmed" || status === "completed") {
    return "success";
  }
  if (status === "paused" || status === "cancelled") return "neutral";
  return "accent";
}
