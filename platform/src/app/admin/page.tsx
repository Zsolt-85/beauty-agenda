"use client";

import { useState, type FormEvent } from "react";
import Alert from "@/components/ui/Alert";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Modal from "@/components/ui/Modal";
import type { AdminMetrics } from "@/lib/admin";
import type {
  AdminAction,
  AvailabilityException,
  AvailabilityRule,
  Booking,
  ComplementaryService,
  Profile,
  Service,
} from "@/lib/db/types";
import { interpolate } from "@/lib/i18n/messages";
import MetricsPanel from "./metrics";
import AdminSection, {
  AdminRail,
  actionLabel,
  adminText,
  displayReference,
  formatAdminDate,
  formatAuditTarget,
  statusText,
} from "./sections";
import styles from "./page.module.css";

interface AdminPayload {
  profiles: Profile[];
  adminActions: AdminAction[];
  services: Service[];
  availabilityRules: AvailabilityRule[];
  availabilityExceptions: AvailabilityException[];
  complementaryServices: ComplementaryService[];
  bookings: Booking[];
  metrics: AdminMetrics;
}

interface PendingAction {
  kind: "pause" | "activate" | "complete";
  /** Provider name or masked client reference, used in the confirmation copy. */
  name: string;
  profileId?: string;
  bookingId?: string;
}

const COMPLEMENTARY_CATEGORIES = [
  "massage",
  "nails",
  "facial",
  "reflexology",
  "physiotherapy",
  "brows",
];

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const AUDIT_LIMIT = 20;

function statusTone(status: string): BadgeTone {
  if (status === "active" || status === "confirmed" || status === "completed") {
    return "success";
  }
  if (status === "paused" || status === "cancelled") return "neutral";
  return "accent";
}

/**
 * Admin console. The secret is typed by the operator and sent as a header on
 * every admin request; it is never stored in a cookie, URL or browser bundle.
 * Each approval/edition is recorded in `admin_actions` by the API.
 *
 * This component owns presentation only: every request below keeps the same
 * endpoint, header, action name and payload shape as before the restyle.
 */
export default function AdminPage() {
  const [secret, setSecret] = useState("");
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);

  async function errorMessage(response: Response): Promise<string> {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return (
      body?.error ??
      adminText("admin.error.status", { status: String(response.status) })
    );
  }

  async function load(value: string = secret): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/admin", {
        headers: { "x-admin-secret": value },
      });
      if (!response.ok) {
        setData(null);
        setError(await errorMessage(response));
        return;
      }
      setData((await response.json()) as AdminPayload);
    } catch {
      setError(adminText("admin.error.request"));
    } finally {
      setBusy(false);
    }
  }

  async function post(body: Record<string, unknown>): Promise<void> {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-admin-secret": secret,
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        setError(await errorMessage(response));
        return;
      }
      setNotice(adminText("admin.saved"));
      await load();
    } catch {
      setError(adminText("admin.error.request"));
    } finally {
      setBusy(false);
    }
  }

  function handleSecretSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void load();
  }

  function ask(action: PendingAction) {
    if (!busy) setPending(action);
  }

  async function confirmPending() {
    if (!pending || busy) return;
    const body: Record<string, unknown> =
      pending.kind === "complete"
        ? { action: "complete", bookingId: pending.bookingId }
        : { action: pending.kind, profileId: pending.profileId };
    setPending(null);
    await post(body);
  }

  const activeProfiles = (data?.profiles ?? []).filter(
    (profile) => profile.status === "active",
  );
  const profileId = selectedProfileId || activeProfiles[0]?.id || "";
  const categoryOptions = [
    ...new Set([
      ...COMPLEMENTARY_CATEGORIES,
      ...(data?.complementaryServices ?? []).flatMap((pair) => [
        pair.category,
        pair.suggested_category,
      ]),
      ...(data?.profiles ?? []).map((profile) => profile.category),
    ]),
  ].sort();
  const providerNames = new Map(
    (data?.profiles ?? []).map((profile) => [profile.id, profile.business_name]),
  );
  const recentActions = data ? [...data.adminActions].slice(-AUDIT_LIMIT).reverse() : [];

  const confirmCopy = pending
    ? {
        title: adminText(`admin.confirm.${pending.kind}.title`),
        body: interpolate(adminText(`admin.confirm.${pending.kind}.body`), {
          name: pending.name,
          ref: pending.name,
        }),
        action: adminText(`admin.confirm.${pending.kind}.action`),
      }
    : null;

  return (
    <main className={styles.page}>
      <header className={styles.pageHead}>
        <h1>{adminText("admin.title")}</h1>
        <p>{adminText("admin.subtitle")}</p>
      </header>

      <div className={styles.layout}>
        <AdminRail />

        <div className={styles.content} aria-busy={busy}>
          <form className={styles.secretForm} onSubmit={handleSecretSubmit}>
            <Field id="admin-secret" label={adminText("admin.secret.label")}>
              <input
                id="admin-secret"
                name="adminSecret"
                type="password"
                autoComplete="off"
                value={secret}
                onChange={(event) => setSecret(event.target.value)}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              {adminText("admin.secret.load")}
            </Button>
          </form>

          {busy && <p className={styles.busy} role="status">{adminText("admin.busy")}</p>}
          {error && <Alert tone="error" role="alert">{error}</Alert>}
          {notice && <Alert tone="success" role="status">{notice}</Alert>}

          {data && (
            <>
              <AdminSection
                id="admin-overview"
                title={adminText("admin.nav.overview")}
                description={adminText("admin.overview.lead")}
              >
                <MetricsPanel metrics={data.metrics} />
              </AdminSection>

              <AdminSection
                id="admin-providers"
                title={adminText("admin.nav.providers")}
                description={adminText("admin.providers.lead")}
              >
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <caption>{adminText("admin.table.providers")}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{adminText("admin.col.business")}</th>
                        <th scope="col">{adminText("admin.col.owner")}</th>
                        <th scope="col">{adminText("admin.col.phone")}</th>
                        <th scope="col">{adminText("admin.col.city")}</th>
                        <th scope="col">{adminText("admin.col.status")}</th>
                        <th scope="col">{adminText("admin.col.trialEnds")}</th>
                        <th scope="col">{adminText("admin.col.actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.profiles.map((profile) => (
                        <tr key={profile.id}>
                          <td>{profile.business_name}</td>
                          <td>{profile.owner_name}</td>
                          <td>{profile.phone_e164}</td>
                          <td>{profile.city}</td>
                          <td>
                            <Badge tone={statusTone(profile.status)}>
                              {statusText(profile.status)}
                            </Badge>
                          </td>
                          <td>{formatAdminDate(profile.trial_ends_at)}</td>
                          <td>
                            <div className={styles.actionsCell}>
                              <Button
                                variant="secondary"
                                disabled={busy}
                                onClick={() =>
                                  void post({ action: "approve", profileId: profile.id })
                                }
                              >
                                {adminText("admin.action.approve")}
                              </Button>
                              <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  ask({
                                    kind: "pause",
                                    name: profile.business_name,
                                    profileId: profile.id,
                                  })
                                }
                              >
                                {adminText("admin.action.pause")}
                              </Button>
                              <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  ask({
                                    kind: "activate",
                                    name: profile.business_name,
                                    profileId: profile.id,
                                  })
                                }
                              >
                                {adminText("admin.action.activate")}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminSection>

              <AdminSection
                id="admin-bookings"
                title={adminText("admin.nav.bookings")}
                description={adminText("admin.bookings.lead")}
              >
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <caption>{adminText("admin.table.bookings")}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{adminText("admin.col.client")}</th>
                        <th scope="col">{adminText("admin.col.provider")}</th>
                        <th scope="col">{adminText("admin.col.starts")}</th>
                        <th scope="col">{adminText("admin.col.status")}</th>
                        <th scope="col">{adminText("admin.col.actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.bookings.map((booking) => (
                        <tr key={booking.id}>
                          <td>
                            {interpolate(adminText("admin.client.ref"), {
                              ref: displayReference(booking.client_id),
                            })}
                          </td>
                          <td>
                            {providerNames.get(booking.profile_id) ??
                              displayReference(booking.profile_id)}
                          </td>
                          <td>{formatAdminDate(booking.start_at)}</td>
                          <td>
                            <Badge tone={statusTone(booking.status)}>
                              {statusText(booking.status)}
                            </Badge>
                          </td>
                          <td>
                            {booking.status === "confirmed" && (
                              <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  ask({
                                    kind: "complete",
                                    name: displayReference(booking.client_id),
                                    bookingId: booking.id,
                                  })
                                }
                              >
                                {adminText("admin.action.complete")}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminSection>

              <AdminSection
                id="admin-services"
                title={adminText("admin.nav.services")}
                description={adminText("admin.services.lead")}
              >
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <caption>{adminText("admin.table.services")}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{adminText("admin.col.provider")}</th>
                        <th scope="col">{adminText("admin.col.service")}</th>
                        <th scope="col">{adminText("admin.col.duration")}</th>
                        <th scope="col">{adminText("admin.col.price")}</th>
                        <th scope="col">{adminText("admin.col.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.services.map((service) => (
                        <tr key={service.id}>
                          <td>
                            {providerNames.get(service.profile_id) ??
                              displayReference(service.profile_id)}
                          </td>
                          <td>{service.name}</td>
                          <td>
                            {interpolate(adminText("admin.col.minutes"), {
                              count: String(service.duration_min),
                            })}
                          </td>
                          <td>{service.price_display}</td>
                          <td>
                            <Badge tone={service.active ? "success" : "neutral"}>
                              {statusText(service.active ? "active" : "paused")}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={styles.editor}>
                  <h3 className={styles.editorHeading}>
                    {adminText("admin.services.editor")}
                  </h3>
                  <div className={styles.fieldRow}>
                    <Field
                      id="edit-profile"
                      label={adminText("admin.services.provider")}
                    >
                      <select
                        id="edit-profile"
                        value={profileId}
                        onChange={(event) => setSelectedProfileId(event.target.value)}
                      >
                        {activeProfiles.length === 0 && (
                          <option value="">{adminText("admin.services.noProviders")}</option>
                        )}
                        {activeProfiles.map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {profile.business_name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className={styles.formGrid}>
                    <fieldset className={styles.fieldset}>
                      <legend>{adminText("admin.services.fieldset.service")}</legend>
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          const form = new FormData(event.currentTarget);
                          void post({
                            action: "addService",
                            profileId,
                            name: String(form.get("name") ?? ""),
                            description: String(form.get("description") ?? "") || null,
                            durationMin: Number(form.get("durationMin")),
                            priceDisplay: String(form.get("priceDisplay") ?? ""),
                          });
                        }}
                      >
                        <Field
                          id="service-name"
                          label={adminText("admin.services.name")}
                        >
                          <input id="service-name" name="name" required />
                        </Field>
                        <Field
                          id="service-description"
                          label={adminText("admin.services.description")}
                        >
                          <textarea id="service-description" name="description" rows={2} />
                        </Field>
                        <Field
                          id="service-duration"
                          label={adminText("admin.services.duration")}
                        >
                          <input
                            id="service-duration"
                            name="durationMin"
                            type="number"
                            min="1"
                            required
                          />
                        </Field>
                        <Field
                          id="service-price"
                          label={adminText("admin.services.price")}
                        >
                          <input id="service-price" name="priceDisplay" required />
                        </Field>
                        <Button type="submit" disabled={busy || !profileId}>
                          {adminText("admin.services.addService")}
                        </Button>
                      </form>
                    </fieldset>

                    <fieldset className={styles.fieldset}>
                      <legend>{adminText("admin.services.fieldset.rule")}</legend>
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          const form = new FormData(event.currentTarget);
                          void post({
                            action: "addAvailabilityRule",
                            profileId,
                            weekday: Number(form.get("weekday")),
                            startTime: String(form.get("startTime") ?? ""),
                            endTime: String(form.get("endTime") ?? ""),
                            slotMinutes: Number(form.get("slotMinutes")),
                          });
                        }}
                      >
                        <Field
                          id="rule-weekday"
                          label={adminText("admin.services.weekday")}
                        >
                          <select id="rule-weekday" name="weekday" defaultValue="1">
                            {WEEKDAYS.map((_, index) => (
                              <option key={index} value={index}>
                                {adminText(`weekday.${index}`)}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field
                          id="rule-start"
                          label={adminText("admin.services.start")}
                        >
                          <input id="rule-start" name="startTime" type="time" required />
                        </Field>
                        <Field
                          id="rule-end"
                          label={adminText("admin.services.end")}
                        >
                          <input id="rule-end" name="endTime" type="time" required />
                        </Field>
                        <Field
                          id="rule-slot"
                          label={adminText("admin.services.slotMinutes")}
                        >
                          <input
                            id="rule-slot"
                            name="slotMinutes"
                            type="number"
                            min="1"
                            required
                          />
                        </Field>
                        <Button type="submit" disabled={busy || !profileId}>
                          {adminText("admin.services.addRule")}
                        </Button>
                      </form>
                    </fieldset>

                    <fieldset className={styles.fieldset}>
                      <legend>{adminText("admin.services.fieldset.exception")}</legend>
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          const form = new FormData(event.currentTarget);
                          void post({
                            action: "addAvailabilityException",
                            profileId,
                            date: String(form.get("date") ?? ""),
                            startTime: String(form.get("startTime") ?? "") || null,
                            endTime: String(form.get("endTime") ?? "") || null,
                            reason: String(form.get("reason") ?? "") || null,
                          });
                        }}
                      >
                        <Field
                          id="exception-date"
                          label={adminText("admin.services.date")}
                        >
                          <input id="exception-date" name="date" type="date" required />
                        </Field>
                        <Field
                          id="exception-start"
                          label={adminText("admin.services.start")}
                        >
                          <input id="exception-start" name="startTime" type="time" />
                        </Field>
                        <Field
                          id="exception-end"
                          label={adminText("admin.services.end")}
                        >
                          <input id="exception-end" name="endTime" type="time" />
                        </Field>
                        <Field
                          id="exception-reason"
                          label={adminText("admin.services.reason")}
                        >
                          <input id="exception-reason" name="reason" />
                        </Field>
                        <Button type="submit" disabled={busy || !profileId}>
                          {adminText("admin.services.addException")}
                        </Button>
                      </form>
                    </fieldset>
                  </div>

                  <section
                    data-testid="complementary-editor"
                    className={styles.subPanel}
                    aria-labelledby="complementary-heading"
                  >
                    <h3 id="complementary-heading">
                      {adminText("admin.complementary.title")}
                    </h3>
                    <p className={styles.note}>
                      {adminText("admin.complementary.lead")}
                    </p>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        void post({
                          action: "addComplementary",
                          category: String(form.get("category") ?? ""),
                          suggestedCategory: String(form.get("suggestedCategory") ?? ""),
                        });
                      }}
                    >
                      <Field
                        id="complementary-category"
                        label={adminText("admin.complementary.source")}
                      >
                        <select id="complementary-category" name="category" required>
                          {categoryOptions.map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        id="complementary-suggested"
                        label={adminText("admin.complementary.suggested")}
                      >
                        <select id="complementary-suggested" name="suggestedCategory" required>
                          {categoryOptions.map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Button type="submit" disabled={busy}>
                        {adminText("admin.complementary.add")}
                      </Button>
                    </form>
                    <ul className={styles.list}>
                      {data.complementaryServices.map((pair, index) => (
                        <li
                          key={
                            pair.id ??
                            `${pair.category}-${pair.suggested_category}-${index}`
                          }
                        >
                          <span>
                            {pair.category} → {pair.suggested_category}
                          </span>
                          <Button
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              void post({
                                action: "removeComplementary",
                                id: pair.id,
                              })
                            }
                          >
                            {adminText("admin.action.remove")}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              </AdminSection>

              <AdminSection
                id="admin-credits"
                title={adminText("admin.nav.credits")}
                description={adminText("admin.credits.lead")}
              >
                <dl className={styles.creditGrid}>
                  <div>
                    <dt>{adminText("admin.metrics.credits")}</dt>
                    <dd>{data.metrics.credits}</dd>
                  </div>
                  <div>
                    <dt>{adminText("admin.metrics.creditsVoided")}</dt>
                    <dd>{data.metrics.creditsVoided}</dd>
                  </div>
                </dl>
              </AdminSection>

              <AdminSection
                id="admin-audit"
                title={adminText("admin.nav.audit")}
                description={adminText("admin.audit.lead")}
              >
                <p className={styles.note}>
                  {interpolate(adminText("admin.audit.limit"), {
                    count: String(recentActions.length),
                    total: String(data.adminActions.length),
                  })}
                </p>
                <ul className={`${styles.list} ${styles.auditList}`} data-testid="admin-audit-list">
                  {recentActions.map((action) => (
                    <li
                      key={action.id}
                      className={styles.auditItem}
                      data-testid="admin-audit-item"
                    >
                      <span className={styles.auditAction}>
                        {actionLabel(action.action)}
                      </span>
                      <span className={styles.auditTarget}>
                        {formatAuditTarget(action.target, providerNames)}
                      </span>
                      <span className={styles.auditMeta}>
                        {action.actor} · {formatAdminDate(action.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              </AdminSection>
            </>
          )}
        </div>
      </div>

      <Modal
        open={pending !== null && confirmCopy !== null}
        onClose={() => setPending(null)}
        title={confirmCopy?.title ?? ""}
        closeLabel={adminText("common.close")}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setPending(null)}
            >
              {adminText("admin.confirm.keep")}
            </Button>
            <Button disabled={busy} onClick={() => void confirmPending()}>
              {confirmCopy?.action ?? ""}
            </Button>
          </>
        }
      >
        {confirmCopy && <p>{confirmCopy.body}</p>}
      </Modal>
    </main>
  );
}
