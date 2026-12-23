import { cloneElement, isValidElement, type ReactNode } from "react";
import styles from "./Field.module.css";

export interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Visual required marker; the control's `required` attribute carries a11y. */
  required?: boolean;
  children: ReactNode;
}

export default function Field({ id, label, hint, error, required, children }: FieldProps) {
  // Associate the visible hint/error with its control automatically: every
  // Field child is a single labelled input, select or textarea.
  // Only one description node is rendered: the error replaces the hint. Point
  // aria-describedby at the node that actually exists in the DOM.
  const describedBy = error
    ? `${id}-error`
    : hint
      ? `${id}-hint`
      : undefined;
  const control =
    describedBy && isValidElement<{ "aria-describedby"?: string }>(children)
      ? cloneElement(children, {
          "aria-describedby": [children.props["aria-describedby"], describedBy]
            .filter(Boolean)
            .join(" "),
        })
      : children;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required && (
          <span className={styles.star} aria-hidden="true">
            {" "}*
          </span>
        )}
      </label>
      {control}
      {error ? (
        <p className={styles.error} id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className={styles.hint} id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
