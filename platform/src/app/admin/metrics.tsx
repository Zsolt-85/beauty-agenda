/**
 * Minimal read-only pilot metrics. The numbers come from the server-computed
 * AdminMetrics object; this component never reads Supabase or holds secrets.
 */

import type { AdminMetrics } from "@/lib/admin";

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
    <section data-testid="admin-metrics" aria-labelledby="metrics-heading">
      <h2 id="metrics-heading">Metrics</h2>
      <dl>
        <Metric label="Providers live" value={metrics.providersLive} />
        <Metric label="Active clients" value={metrics.activeClients} />
        <Metric label="Bookings" value={metrics.bookings} />
        <Metric label="Cross-bookings" value={metrics.crossBookings} />
        <Metric
          label="Cross-booking rate"
          value={`${Math.round(metrics.crossBookingRate * 100)}%`}
        />
        <Metric label="Credits outstanding" value={metrics.credits} />
        <Metric label="Credits voided" value={metrics.creditsVoided} />
      </dl>
    </section>
  );
}
