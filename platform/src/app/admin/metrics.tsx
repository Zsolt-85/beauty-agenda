/**
 * Minimal read-only pilot metrics. The numbers come from the server-computed
 * AdminMetrics object; this component never reads Supabase or holds secrets.
 * Its classes come from the shared token-based admin stylesheet.
 */

import type { AdminMetrics } from "@/lib/admin";
import { adminText } from "./sections";
import styles from "./page.module.css";

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function MetricsPanel({ metrics }: { metrics: AdminMetrics }) {
  return (
    <section
      data-testid="admin-metrics"
      aria-labelledby="metrics-heading"
      className={styles.panel}
    >
      <h3 id="metrics-heading" className={styles.panelTitle}>
        {adminText("admin.metrics.title")}
      </h3>
      <dl className={styles.metricsList}>
        <Metric
          label={adminText("admin.metrics.providersLive")}
          value={metrics.providersLive}
        />
        <Metric
          label={adminText("admin.metrics.activeClients")}
          value={metrics.activeClients}
        />
        <Metric label={adminText("admin.metrics.bookings")} value={metrics.bookings} />
        <Metric
          label={adminText("admin.metrics.crossBookings")}
          value={metrics.crossBookings}
        />
        <Metric
          label={adminText("admin.metrics.crossBookingRate")}
          value={`${Math.round(metrics.crossBookingRate * 100)}%`}
        />
        <Metric
          label={adminText("admin.metrics.credits")}
          value={metrics.credits}
        />
        <Metric
          label={adminText("admin.metrics.creditsVoided")}
          value={metrics.creditsVoided}
        />
      </dl>
    </section>
  );
}
