"use client";

import { t, type Locale } from "@/lib/i18n/messages";
import type { HelpPage } from "./HelpButton";
import styles from "./help.module.css";

/** Three short, numbered steps for the current view. */
export default function HelpPanel({ locale, page }: { locale: Locale; page: HelpPage }) {
  return (
    <div className={styles.panel} data-testid="help-panel">
      <ol className={styles.steps}>
        {[1, 2, 3].map((step) => (
          <li key={step}>{t(locale, `help.${page}.${step}`)}</li>
        ))}
      </ol>
    </div>
  );
}
