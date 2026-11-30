/** Capped, newest-first audit trail with human-readable targets and dates. */

import { interpolate } from "@/lib/i18n/messages";
import type { AdminAction } from "@/lib/db/types";
import styles from "./page.module.css";
import AdminSection, {
  actionLabel,
  adminText,
  formatAdminDate,
  formatAuditTarget,
} from "./sections";

const AUDIT_LIMIT = 20;

interface AuditSectionProps {
  actions: AdminAction[];
  providerNames: Map<string, string>;
}

export default function AuditSection({ actions, providerNames }: AuditSectionProps) {
  const recent = [...actions].slice(-AUDIT_LIMIT).reverse();
  return (
    <AdminSection
      id="admin-audit"
      title={adminText("admin.nav.audit")}
      description={adminText("admin.audit.lead")}
    >
      <p className={styles.note}>
        {interpolate(adminText("admin.audit.limit"), {
          count: String(recent.length),
          total: String(actions.length),
        })}
      </p>
      <ul
        className={`${styles.list} ${styles.auditList}`}
        data-testid="admin-audit-list"
      >
        {recent.map((action) => (
          <li
            key={action.id}
            className={styles.auditItem}
            data-testid="admin-audit-item"
          >
            <span className={styles.auditAction}>{actionLabel(action.action)}</span>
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
  );
}
