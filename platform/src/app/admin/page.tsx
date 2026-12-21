"use client";

import { useState, type FormEvent } from "react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import HelpButton from "@/components/help/HelpButton";
import Modal from "@/components/ui/Modal";
import type { AdminMetrics } from "@/lib/admin";
import type {
  AdminAction,
  AvailabilityException,
  AvailabilityRule,
  Booking,
  ComplementaryService,
  Profile,
  ProviderAccessCode,
  Service,
} from "@/lib/db/types";
import { interpolate } from "@/lib/i18n/messages";
import AuditSection from "./audit-section";
import ProAccessSection from "./pro-access-section";
import BookingsSection from "./bookings-section";
import CreditsSection from "./credits-section";
import MetricsPanel from "./metrics";
import styles from "./page.module.css";
import AdminSection, {
  AdminRail,
  adminText,
  type PendingAction,
} from "./sections";
import ProvidersSection from "./providers-section";
import ServicesSection from "./services-section";

interface AdminPayload {
  profiles: Profile[];
  adminActions: AdminAction[];
  services: Service[];
  availabilityRules: AvailabilityRule[];
  availabilityExceptions: AvailabilityException[];
  complementaryServices: ComplementaryService[];
  bookings: Booking[];
  providerAccessCodes: ProviderAccessCode[];
  metrics: AdminMetrics;
}

const COMPLEMENTARY_CATEGORIES = [
  "massage",
  "nails",
  "facial",
  "reflexology",
  "physiotherapy",
  "brows",
];

/**
 * Admin console orchestration: secret handling, requests, confirmation state
 * and composition of the per-section presentational components. Every request
 * keeps the same endpoint, header, action name and payload shape as before the
 * redesign; sections are UI-only.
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
    let body: Record<string, unknown>;
    if (pending.kind === "complete") {
      body = { action: "complete", bookingId: pending.bookingId };
    } else if (pending.kind === "remove") {
      body = { action: "removeComplementary", id: pending.suggestionId };
    } else {
      body = { action: pending.kind, profileId: pending.profileId };
    }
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
        <HelpButton locale="en" page="admin" />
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

          {busy && (
            <p className={styles.busy} role="status">
              {adminText("admin.busy")}
            </p>
          )}
          {error && (
            <Alert tone="error" role="alert">
              {error}
            </Alert>
          )}
          {notice && (
            <Alert tone="success" role="status">
              {notice}
            </Alert>
          )}

          {data && (
            <>
              <AdminSection
                id="admin-overview"
                title={adminText("admin.nav.overview")}
                description={adminText("admin.overview.lead")}
              >
                <MetricsPanel metrics={data.metrics} />
              </AdminSection>

              <ProvidersSection
                profiles={data.profiles}
                busy={busy}
                onAsk={ask}
              />
              <BookingsSection
                bookings={data.bookings}
                providerNames={providerNames}
                busy={busy}
                onAsk={ask}
              />
              <ServicesSection
                services={data.services}
                activeProfiles={activeProfiles}
                complementaryServices={data.complementaryServices}
                providerNames={providerNames}
                categoryOptions={categoryOptions}
                profileId={profileId}
                busy={busy}
                onSelectProfile={setSelectedProfileId}
                onPost={(body) => void post(body)}
                onAsk={ask}
              />
              <CreditsSection metrics={data.metrics} />
              <ProAccessSection
                profiles={data.profiles}
                codes={data.providerAccessCodes ?? []}
                busy={busy}
                secret={secret}
                onIssued={() => void load()}
              />
              <AuditSection
                actions={data.adminActions}
                providerNames={providerNames}
              />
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
