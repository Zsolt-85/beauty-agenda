import type { ReactNode } from "react";
import styles from "./Alert.module.css";

export type AlertTone = "info" | "success" | "error";

export interface AlertProps {
  children: ReactNode;
  tone?: AlertTone;
  role?: "status" | "alert";
}

export default function Alert({
  children,
  tone = "info",
  role = "status",
}: AlertProps) {
  return (
    <div className={`${styles.alert} ${styles[tone]}`} role={role}>
      {children}
    </div>
  );
}
