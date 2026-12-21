"use client";

import { useRef, useState } from "react";
import Modal from "@/components/ui/Modal";
import { t, type Locale } from "@/lib/i18n/messages";
import HelpPanel from "./HelpPanel";
import styles from "./help.module.css";

export type HelpPage =
  | "catalog"
  | "profile"
  | "booking"
  | "my"
  | "review"
  | "register"
  | "admin"
  | "pro";

/** A header-level help affordance; never fixed to the bottom-right corner. */
export default function HelpButton({ locale, page }: { locale: Locale; page: HelpPage }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.button}
        data-testid="help-button"
        aria-label={t(locale, "help.open")}
        onClick={() => setOpen(true)}
      >
        ?
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t(locale, `help.title.${page}`)}
        closeLabel={t(locale, "common.close")}
        restoreFocusTo={trigger}
        footer={
          <button
            type="button"
            className={styles.gotIt}
            data-testid="help-got-it"
            onClick={() => setOpen(false)}
          >
            {t(locale, "help.gotIt")}
          </button>
        }
      >
        <HelpPanel locale={locale} page={page} />
      </Modal>
    </>
  );
}
