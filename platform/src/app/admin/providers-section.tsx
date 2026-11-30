/** Providers table and its lifecycle actions. Presentation only. */

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import type { Profile } from "@/lib/db/types";
import styles from "./page.module.css";
import AdminSection, {
  adminText,
  formatAdminDate,
  statusText,
  statusTone,
  type PendingAction,
} from "./sections";

interface ProvidersSectionProps {
  profiles: Profile[];
  busy: boolean;
  onAsk: (action: PendingAction) => void;
}

export default function ProvidersSection({
  profiles,
  busy,
  onAsk,
}: ProvidersSectionProps) {
  return (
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
            {profiles.map((profile) => (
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
                        onAsk({
                          kind: "approve",
                          name: profile.business_name,
                          profileId: profile.id,
                        })
                      }
                    >
                      {adminText("admin.action.approve")}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        onAsk({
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
                        onAsk({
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
  );
}
