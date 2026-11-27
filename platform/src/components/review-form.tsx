"use client";

import { useEffect, useState, type FormEvent } from "react";
import { t, type Locale } from "@/lib/i18n/messages";

const RATINGS = [5, 4, 3, 2, 1];

/**
 * The only client-side part of reviewing: it posts to the server route, which
 * re-checks the signed token and eligibility. There is no delete control —
 * verified reviews are permanent on the platform.
 */
export default function ReviewForm({
  token,
  bookingId,
  locale,
}: {
  token: string;
  bookingId: string;
  locale: Locale;
}) {
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  // Server-rendered HTML must not submit natively before React attaches the
  // handler: that would GET the page again and lose the signed link's locale.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token,
          bookingId,
          rating: Number(rating),
          text,
        }),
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
      <p data-testid="review-success" role="status">
        {t(locale, "review.thanks")}
      </p>
    );
  }

  return (
    <form data-testid="review-form" onSubmit={submit}>
      <div>
        <label htmlFor="review-rating">{t(locale, "review.rating")}</label>
        <select
          id="review-rating"
          value={rating}
          onChange={(event) => setRating(event.target.value)}
          required
        >
          {RATINGS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="review-text">{t(locale, "review.text")}</label>
        <textarea
          id="review-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy || !hydrated}>
        {t(locale, "review.submit")}
      </button>
    </form>
  );
}
