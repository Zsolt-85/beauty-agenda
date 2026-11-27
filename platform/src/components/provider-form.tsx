"use client";

import { useState, type FormEvent } from "react";

/**
 * Public provider registration form. Only identity/catalog data is collected:
 * the platform has no card, deposit, invoice or fee fields anywhere.
 */
export default function ProviderForm() {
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
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "Registration failed. Please try again.");
      }
      setSubmitted(true);
      element.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="businessName">Business name</label>
        <input id="businessName" name="businessName" required />
      </div>
      <div>
        <label htmlFor="ownerName">Owner name</label>
        <input id="ownerName" name="ownerName" required />
      </div>
      <div>
        <label htmlFor="phone">Phone</label>
        <input id="phone" name="phone" type="tel" required />
      </div>
      <div>
        <label htmlFor="category">Category</label>
        <select id="category" name="category" defaultValue="" required>
          <option value="" disabled>
            Choose a category
          </option>
          <option value="massage">Massage</option>
          <option value="nails">Nails</option>
          <option value="facial">Facial</option>
          <option value="reflexology">Reflexology</option>
          <option value="physiotherapy">Physiotherapy</option>
          <option value="brows">Brows</option>
        </select>
      </div>
      <div>
        <label htmlFor="city">City</label>
        <input id="city" name="city" required />
      </div>
      <div>
        <label htmlFor="proofUrl">Proof URL</label>
        <input id="proofUrl" name="proofUrl" type="url" required />
      </div>
      <div>
        <label htmlFor="description">Description (optional)</label>
        <textarea id="description" name="description" rows={3} />
      </div>
      <button type="submit" disabled={busy}>
        Register
      </button>
      {submitted && (
        <p role="status">Registration submitted — your profile is pending approval.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
