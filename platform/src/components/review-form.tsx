"use client";

import { useEffect, useState, type FormEvent } from "react";
import StarRating from "@/components/StarRating";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { interpolate, t, type Locale } from "@/lib/i18n/messages";
import styles from "@/app/review/[token]/page.module.css";

const MIN_MESSAGE = 10;

/**
 * The only client-side part of reviewing: it posts to the server route, which
 * re-checks the signed token and eligibility. There is no delete control —
 * verified reviews are permanent on the platform. The 10-character minimum is
 * a client-side guard only; the API is unchanged.
 */
export default function ReviewForm({
  token,
  bookingId,
  locale,
  profileHref,
}: {
  token: string;
  bookingId: string;
  locale: Locale;
  profileHref: string;
}) {
  const [rating, setRating] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  // Server-rendered HTML must not submit natively before React attaches the
  // handler: that would GET the page again and lose the signed link's locale.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const length = text.trim().length;
  const tooShort = text.length > 0 && length < MIN_MESSAGE;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating === null || length < MIN_MESSAGE) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, bookingId, rating, text }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? t(locale, "review.notEligible"));
        return;
      }
      setDone(true);
    } catch {
      setError(t(locale, "review.notEligible"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <section className={styles.success} data-testid="review-success" role="status">
        <Alert tone="success">{t(locale, "review.thanks")}</Alert>
        <a className={styles.findLink} href={profileHref}>
          {t(locale, "review.profileLink")}
        </a>
      </section>
    );
  }

  return (
    <form className={styles.form} data-testid="review-form" onSubmit={submit}>
      <div>
        <p className={styles.label}>{t(locale, "review.rating")}</p>
        <StarRating value={rating} onChange={setRating} locale={locale} />
      </div>
      <Field
        id="review-text"
        label={t(locale, "review.text")}
        hint={interpolate(t(locale, "review.text.hint"), {
          min: String(MIN_MESSAGE),
        })}
        error={
          tooShort
            ? interpolate(t(locale, "review.text.short"), {
                min: String(MIN_MESSAGE),
              })
            : undefined
        }
      >
        <textarea
          id="review-text"
          rows={4}
          value={text}
          aria-invalid={tooShort}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <p className={styles.counter} data-testid="review-counter" aria-live="polite">
        {interpolate(t(locale, "review.counter"), {
          count: String(length),
          min: String(MIN_MESSAGE),
        })}
      </p>
      {error && (
        <Alert tone="error" role="alert">
          {error}
        </Alert>
      )}
      <div className={styles.actions}>
        <Button
          type="submit"
          disabled={busy || !hydrated || rating === null || length < MIN_MESSAGE}
        >
          {t(locale, "review.submit")}
        </Button>
      </div>
    </form>
  );
}
