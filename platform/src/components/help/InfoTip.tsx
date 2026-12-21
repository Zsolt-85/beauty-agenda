import styles from "./help.module.css";

/** A small inline question balloon with a plain-language explanation. */
export default function InfoTip({ text }: { text: string }) {
  return (
    <span className={styles.tip} aria-hidden="true" title={text} tabIndex={0}>
      ?
      <span className={styles.bubble} aria-hidden="true">{text}</span>
    </span>
  );
}
