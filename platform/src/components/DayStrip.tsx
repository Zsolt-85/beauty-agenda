import styles from "./booking-modal.module.css";

/** One day in the booking strip. `date` is a business-zone `YYYY-MM-DD` key. */
export interface BookingDay {
  date: string;
  /** Short localized weekday, e.g. "Mon". */
  weekday: string;
  /** Localized day number, e.g. "30". */
  day: string;
  /** Full localized date used as the button's accessible name. */
  label: string;
  /** Past or unbookable days cannot be picked. */
  disabled: boolean;
}

export interface DayStripProps {
  days: BookingDay[];
  /** Date key of the selected day; matches one of `days[].date`. */
  selected: string;
  onSelect: (date: string) => void;
}

/** Seven-day picker shared by booking and (later) rescheduling. */
export default function DayStrip({ days, selected, onSelect }: DayStripProps) {
  return (
    <div className={styles.strip} data-testid="day-strip">
      {days.map((day) => {
        const isSelected = day.date === selected;
        return (
          <button
            key={day.date}
            type="button"
            className={styles.day}
            data-testid="booking-day"
            aria-label={day.label}
            aria-pressed={isSelected}
            disabled={day.disabled}
            onClick={() => onSelect(day.date)}
          >
            <span className={styles.weekday} aria-hidden="true">
              {day.weekday}
            </span>
            <span
              className={`${styles.circle} ${isSelected ? styles.circleSelected : ""}`}
              data-testid={isSelected ? "booking-day-selected" : undefined}
              aria-hidden="true"
            >
              {day.day}
            </span>
          </button>
        );
      })}
    </div>
  );
}
