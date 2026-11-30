"use client";

import { useState, type FormEvent } from "react";
import styles from "@/app/register/page.module.css";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { t, type Locale } from "@/lib/i18n/messages";

/** Data values are stable API keys; only their labels are translated. */
const CATEGORIES = [
  "massage",
  "nails",
  "facial",
  "reflexology",
  "physiotherapy",
  "brows",
] as const;

/**
 * Public provider registration form. Only identity/catalog data is collected:
 * the platform has no card, deposit, invoice or fee fields anywhere.
 */
export default function ProviderForm({ locale }: { locale: Locale }) {
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitted(false);
    setBusy(true);

    const element = event.currentTarget;
    const form = new FormData(element);
    const payload = {
      action: "register",
      businessName: String(form.get("businessName") ?? ""),
      ownerName: String(form.get("ownerName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      category: String(form.get("category") ?? ""),
      city: String(form.get("city") ?? ""),
      proofUrl: String(form.get("proofUrl") ?? "") || null,
      description: String(form.get("description") ?? "") || null,
    };

    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("registration rejected");
      setSubmitted(true);
      element.reset();
    } catch {
      // Server errors stay in their own language; the UI never shows raw
      // domain text as chrome.
      setError(t(locale, "register.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.fields}>
        <Field id="businessName" label={t(locale, "register.form.businessName")}>
          <input id="businessName" name="businessName" autoComplete="organization" required />
        </Field>
        <Field id="ownerName" label={t(locale, "register.form.ownerName")}>
          <input id="ownerName" name="ownerName" autoComplete="name" required />
        </Field>
        <Field
          id="phone"
          label={t(locale, "register.form.phone")}
          hint={t(locale, "register.form.phone.hint")}
        >
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
          />
        </Field>
        <Field id="category" label={t(locale, "register.form.category")}>
          <select id="category" name="category" defaultValue="" required>
            <option value="" disabled>
              {t(locale, "register.form.category.choose")}
            </option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(locale, `register.category.${category}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="city" label={t(locale, "register.form.city")}>
          <input id="city" name="city" autoComplete="address-level2" required />
        </Field>
        <Field
          id="proofUrl"
          label={t(locale, "register.form.proofUrl")}
          hint={t(locale, "register.form.proofUrl.hint")}
        >
          <input id="proofUrl" name="proofUrl" type="url" inputMode="url" required />
        </Field>
        <Field id="description" label={t(locale, "register.form.description")}>
          <textarea id="description" name="description" rows={3} />
        </Field>
      </div>

      {submitted && (
        <Alert tone="success" role="status">
          <span data-testid="register-success">{t(locale, "register.success")}</span>
        </Alert>
      )}
      {error && <Alert tone="error" role="alert">{error}</Alert>}

      <div className={styles.actions}>
        <Button type="submit" disabled={busy}>
          {t(locale, "register.form.submit")}
        </Button>
      </div>
    </form>
  );
}
