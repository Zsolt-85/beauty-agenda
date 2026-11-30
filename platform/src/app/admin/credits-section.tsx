/** Read-only credit ledger counts from the server-computed metrics object. */

import type { AdminMetrics } from "@/lib/admin";
import styles from "./page.module.css";
import AdminSection, { adminText } from "./sections";

interface CreditsSectionProps {
  metrics: AdminMetrics;
}

export default function CreditsSection({ metrics }: CreditsSectionProps) {
  return (
    <AdminSection
      id="admin-credits"
      title={adminText("admin.nav.credits")}
      description={adminText("admin.credits.lead")}
    >
      <dl className={styles.creditGrid}>
        <div>
          <dt>{adminText("admin.metrics.credits")}</dt>
          <dd>{metrics.credits}</dd>
        </div>
        <div>
          <dt>{adminText("admin.metrics.creditsVoided")}</dt>
          <dd>{metrics.creditsVoided}</dd>
        </div>
      </dl>
    </AdminSection>
  );
}
