import styles from "./booking-modal.module.css";

/** A generated slot as shown to a client. Prices are display-only text. */
export interface SlotOption {
  /** ISO instant posted to `/api/bookings`. */
  start: string;
  /** Localized time, e.g. "14:00". */
  label: string;
  /** Provider-authored display price, never a payment amount. */
  price: string;
}

export interface SlotListProps {
  slots: SlotOption[];
  onSelect: (start: string) => void;
  /** ISO instant of the currently chosen slot, if any. */
  selected?: string;
}

/** Time rows with a quiet selected state; reused by rescheduling. */
export default function SlotList({ slots, onSelect, selected }: SlotListProps) {
  if (slots.length === 0) return null;

  return (
    <ul className={styles.slotList} data-testid="slot-list">
      {slots.map((slot) => {
        const isSelected = slot.start === selected;
        return (
          <li key={slot.start}>
            <button
              type="button"
              className={`${styles.slot} ${isSelected ? styles.slotSelected : ""}`}
              data-testid="booking-slot-row"
              aria-pressed={isSelected}
              onClick={() => onSelect(slot.start)}
            >
              <span className={styles.time}>{slot.label}</span>
              <span className={styles.price}>{slot.price}</span>
              <svg
                className={styles.chevron}
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  d="M7 4l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
