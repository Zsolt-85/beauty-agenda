"use client";

import { useState, type FormEvent } from "react";
import styles from "@/app/register/page.module.css";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { t, type Locale } from "@/lib/i18n/messages";
import { normalizePhone } from "@/lib/phone";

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
  const [fieldErrors, setFieldErrors] = useState<{
    phone?: string;
    proofUrl?: string;
  }>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitted(false);
    setFieldErrors({});

    const element = event.currentTarget;
    const form = new FormData(element);
    const phone = String(form.get("phone") ?? "");
    const proofUrl = String(form.get("proofUrl") ?? "");

    // Validate with the same phone helper the API uses, so a rejected number
    // becomes an actionable field message instead of a generic failure.
    if (!normalizePhone(phone)) {
      setFieldErrors({ phone: t(locale, "register.error.phone") });
      return;
    }
    if (proofUrl) {
      try {
        const url = new URL(proofUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
      } catch {
        setFieldErrors({ proofUrl: t(locale, "register.error.proofUrl") });
        return;
      }
    }

    setBusy(true);
    const payload = {
      action: "register",
      businessName: String(form.get("businessName") ?? ""),
      ownerName: String(form.get("ownerName") ?? ""),
      phone,
      category: String(form.get("category") ?? ""),
      city: String(form.get("city") ?? ""),
      proofUrl: proofUrl || null,
      description: String(form.get("description") ?? "") || null,
    };

    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        const message = body?.error ?? "";
        if (/phone must be a romanian mobile number/i.test(message)) {
          setFieldErrors({ phone: t(locale, "register.error.phone") });
          return;
        }
        if (/proof url must be an http/i.test(message)) {
          setFieldErrors({ proofUrl: t(locale, "register.error.proofUrl") });
          return;
        }
        // Unknown server errors stay generic: raw domain text is never chrome.
        setError(t(locale, "register.error.generic"));
        return;
      }
      setSubmitted(true);
      element.reset();
    } catch {
      setError(t(locale, "register.error.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.fields}>
        <Field id="businessName" label={t(locale, "register.form.businessName")} required>
          <input id="businessName" name="businessName" autoComplete="organization" required />
        </Field>
        <Field id="ownerName" label={t(locale, "register.form.ownerName")} required>
          <input id="ownerName" name="ownerName" autoComplete="name" required />
        </Field>
        <Field
          id="phone"
          label={t(locale, "register.form.phone")}
          hint={t(locale, "register.form.phone.hint")}
          error={fieldErrors.phone}
          required
        >
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={Boolean(fieldErrors.phone)}
            required
          />
        </Field>
        <Field id="category" label={t(locale, "register.form.category")} required>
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
        <Field id="city" label={t(locale, "register.form.city")} required>
          <input id="city" name="city" autoComplete="address-level2" required />
        </Field>
        <Field
          id="proofUrl"
          label={t(locale, "register.form.proofUrl")}
          hint={t(locale, "register.form.proofUrl.hint")}
          error={fieldErrors.proofUrl}
          required
        >
          <input
            id="proofUrl"
            name="proofUrl"
            type="url"
            inputMode="url"
            aria-invalid={Boolean(fieldErrors.proofUrl)}
            required
          />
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
