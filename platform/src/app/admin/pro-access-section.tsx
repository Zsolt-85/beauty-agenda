"use client";

import { useState } from "react";
import type { Profile, ProviderAccessCode } from "@/lib/db/types";
import { formatDateTime } from "@/lib/format";
import styles from "./page.module.css";
import AdminSection, { adminText } from "./sections";

/** Admin-only issuance of Pro links and one-time 30-day access codes. */
export default function ProAccessSection({
  profiles,
  codes,
  busy,
  secret,
  onIssued,
}: {
  profiles: Profile[];
  codes: ProviderAccessCode[];
  busy: boolean;
  secret: string;
  onIssued: () => void;
}) {
  const [profileId, setProfileId] = useState(profiles[0]?.id ?? "");
  const [link, setLink] = useState("");

  async function issue(action: "make_access_code" | "make_pro_link") {
    const response = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-secret": secret },
      body: JSON.stringify({ action, profileId }),
    });
    if (!response.ok) return;
    const body = await response.json();
    if (action === "make_pro_link") {
      const fullUrl = `${window.location.origin}${body.url ?? `/pro?token=${body.token ?? ""}`}`;
      setLink(fullUrl);
      void navigator.clipboard?.writeText(fullUrl).catch(() => {});
    }
    onIssued();
  }

  return (
    <AdminSection
      id="admin-pro-access"
      title={adminText("admin.nav.proAccess")}
      description={adminText("admin.proAccess.lead")}
    >
      <div className={styles.tableWrap}>
        <div className={styles.editorGrid}>
          <label>
            {adminText("admin.proAccess.provider")}
            <select
              data-testid="admin-pro-provider"
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
            >
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.business_name}
                </option>
              ))}
            </select>
          </label>
          <button data-testid="admin-make-code" disabled={busy || !profileId} onClick={() => void issue("make_access_code")}>
            {adminText("admin.proAccess.makeCode")}
          </button>
          <button data-testid="admin-make-link" disabled={busy || !profileId} onClick={() => void issue("make_pro_link")}>
            {adminText("admin.proAccess.makeLink")}
          </button>
        </div>
        {link && (
          <label className={styles.field}>
            {adminText("admin.proAccess.link")}
            <input data-testid="admin-pro-link" readOnly value={link} onFocus={(event) => event.target.select()} />
          </label>
        )}
        <div data-testid="admin-code-list" className={styles.tableWrap}>
          {codes.length === 0 ? (
            <p>{adminText("admin.proAccess.noCodes")}</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{adminText("admin.proAccess.codes")}</th>
                  <th>{adminText("admin.col.provider")}</th>
                  <th>{adminText("admin.col.starts")}</th>
                  <th>{adminText("admin.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((code) => (
                  <tr key={code.id}>
                    <td><code>{code.code}</code></td>
                    <td>{profiles.find((p) => p.id === code.profile_id)?.business_name ?? "—"}</td>
                    <td>{formatDateTime(code.created_at, "en")}</td>
                    <td>{code.redeemed_at ? "Redeemed" : "Unused"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AdminSection>
  );
}
