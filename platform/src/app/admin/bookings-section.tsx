/** Bookings table. Client references stay masked; names come from providers. */

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { interpolate } from "@/lib/i18n/messages";
import type { Booking } from "@/lib/db/types";
import styles from "./page.module.css";
import AdminSection, {
  adminText,
  displayReference,
  formatAdminDate,
  statusText,
  statusTone,
  type PendingAction,
} from "./sections";

interface BookingsSectionProps {
  bookings: Booking[];
  providerNames: Map<string, string>;
  busy: boolean;
  onAsk: (action: PendingAction) => void;
}

export default function BookingsSection({
  bookings,
  providerNames,
  busy,
  onAsk,
}: BookingsSectionProps) {
  return (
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
            {bookings.map((booking) => (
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
                        onAsk({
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
  );
}
