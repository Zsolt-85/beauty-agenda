"use client";

import { useState, type FormEvent } from "react";
import type { AdminMetrics } from "@/lib/admin";
import type {
  AdminAction,
  AvailabilityException,
  AvailabilityRule,
  Booking,
  ComplementaryService,
  Profile,
  Service,
} from "@/lib/db/types";
import MetricsPanel from "./metrics";

interface AdminPayload {
  profiles: Profile[];
  adminActions: AdminAction[];
  services: Service[];
  availabilityRules: AvailabilityRule[];
  availabilityExceptions: AvailabilityException[];
  complementaryServices: ComplementaryService[];
  bookings: Booking[];
  metrics: AdminMetrics;
}

const COMPLEMENTARY_CATEGORIES = [
  "massage",
  "nails",
  "facial",
  "reflexology",
  "physiotherapy",
  "brows",
];

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/**
 * Admin console. The secret is typed by the operator and sent as a header on
 * every admin request; it is never stored in a cookie, URL or browser bundle.
 * Each approval/edition is recorded in `admin_actions` by the API.
 */
export default function AdminPage() {
  const [secret, setSecret] = useState("");
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState("");

  async function errorMessage(response: Response): Promise<string> {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    return body?.error ?? `Request failed (${response.status}).`;
  }

  async function load(value: string = secret): Promise<void> {
    setError(null);
    const response = await fetch("/api/admin", {
      headers: { "x-admin-secret": value },
    });
    if (!response.ok) {
      setData(null);
      setError(await errorMessage(response));
      return;
    }
    setData((await response.json()) as AdminPayload);
  }

  async function post(body: Record<string, unknown>): Promise<void> {
    setError(null);
    setNotice(null);
    const response = await fetch("/api/admin", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-admin-secret": secret,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      setError(await errorMessage(response));
      return;
    }
    setNotice("Saved.");
    await load();
  }

  function handleSecretSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void load();
  }

  const activeProfiles = (data?.profiles ?? []).filter(
    (profile) => profile.status === "active",
  );
  const profileId = selectedProfileId || activeProfiles[0]?.id || "";
  const categoryOptions = [
    ...new Set([
      ...COMPLEMENTARY_CATEGORIES,
      ...(data?.complementaryServices ?? []).flatMap((pair) => [
        pair.category,
        pair.suggested_category,
      ]),
      ...(data?.profiles ?? []).map((profile) => profile.category),
    ]),
  ].sort();
  const providerNames = new Map(
    (data?.profiles ?? []).map((profile) => [profile.id, profile.business_name]),
  );

  return (
    <main>
      <h1>Admin console</h1>

      <form onSubmit={handleSecretSubmit}>
        <div>
          <label htmlFor="admin-secret">Admin secret</label>
          <input
            id="admin-secret"
            name="adminSecret"
            type="password"
            autoComplete="off"
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
          />
        </div>
        <button type="submit">Load profiles</button>
      </form>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}

      {data && (
        <>
          <MetricsPanel metrics={data.metrics} />

          <section>
            <h2>Profiles</h2>
            <table>
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Owner</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th>Status</th>
                  <th>Trial ends</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.profiles.map((profile) => (
                  <tr key={profile.id}>
                    <td>{profile.business_name}</td>
                    <td>{profile.owner_name}</td>
                    <td>{profile.phone_e164}</td>
                    <td>{profile.city}</td>
                    <td>{profile.status}</td>
                    <td>{profile.trial_ends_at ?? "—"}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() =>
                          void post({ action: "approve", profileId: profile.id })
                        }
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void post({ action: "pause", profileId: profile.id })
                        }
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void post({ action: "activate", profileId: profile.id })
                        }
                      >
                        Activate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section>
            <h2>Bookings</h2>
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Provider</th>
                  <th>Starts</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {data.bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>{booking.client_id}</td>
                    <td>{providerNames.get(booking.profile_id) ?? booking.profile_id}</td>
                    <td>{booking.start_at}</td>
                    <td>{booking.status}</td>
                    <td>
                      {booking.status === "confirmed" && (
                        <button
                          type="button"
                          onClick={() =>
                            void post({ action: "complete", bookingId: booking.id })
                          }
                        >
                          Mark completed
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section>
            <h2>Approved provider profile editing</h2>
            <div>
              <label htmlFor="edit-profile">Provider</label>
              <select
                id="edit-profile"
                value={profileId}
                onChange={(event) => setSelectedProfileId(event.target.value)}
              >
                {activeProfiles.length === 0 && <option value="">No approved providers</option>}
                {activeProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.business_name}
                  </option>
                ))}
              </select>
            </div>

            <fieldset>
              <legend>Service</legend>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void post({
                    action: "addService",
                    profileId,
                    name: String(form.get("name") ?? ""),
                    description: String(form.get("description") ?? "") || null,
                    durationMin: Number(form.get("durationMin")),
                    priceDisplay: String(form.get("priceDisplay") ?? ""),
                  });
                }}
              >
                <div>
                  <label htmlFor="service-name">Service name</label>
                  <input id="service-name" name="name" required />
                </div>
                <div>
                  <label htmlFor="service-description">Description</label>
                  <textarea id="service-description" name="description" rows={2} />
                </div>
                <div>
                  <label htmlFor="service-duration">Duration (minutes)</label>
                  <input id="service-duration" name="durationMin" type="number" min="1" required />
                </div>
                <div>
                  <label htmlFor="service-price">Price (display only)</label>
                  <input id="service-price" name="priceDisplay" required />
                </div>
                <button type="submit" disabled={!profileId}>
                  Add service
                </button>
              </form>
            </fieldset>

            <fieldset>
              <legend>Availability rule</legend>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void post({
                    action: "addAvailabilityRule",
                    profileId,
                    weekday: Number(form.get("weekday")),
                    startTime: String(form.get("startTime") ?? ""),
                    endTime: String(form.get("endTime") ?? ""),
                    slotMinutes: Number(form.get("slotMinutes")),
                  });
                }}
              >
                <div>
                  <label htmlFor="rule-weekday">Weekday</label>
                  <select id="rule-weekday" name="weekday" defaultValue="1">
                    {WEEKDAYS.map((day, index) => (
                      <option key={day} value={index}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rule-start">Start time</label>
                  <input id="rule-start" name="startTime" type="time" required />
                </div>
                <div>
                  <label htmlFor="rule-end">End time</label>
                  <input id="rule-end" name="endTime" type="time" required />
                </div>
                <div>
                  <label htmlFor="rule-slot">Slot minutes</label>
                  <input id="rule-slot" name="slotMinutes" type="number" min="1" required />
                </div>
                <button type="submit" disabled={!profileId}>
                  Add rule
                </button>
              </form>
            </fieldset>

            <fieldset>
              <legend>Availability exception</legend>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void post({
                    action: "addAvailabilityException",
                    profileId,
                    date: String(form.get("date") ?? ""),
                    startTime: String(form.get("startTime") ?? "") || null,
                    endTime: String(form.get("endTime") ?? "") || null,
                    reason: String(form.get("reason") ?? "") || null,
                  });
                }}
              >
                <div>
                  <label htmlFor="exception-date">Date</label>
                  <input id="exception-date" name="date" type="date" required />
                </div>
                <div>
                  <label htmlFor="exception-start">Start time</label>
                  <input id="exception-start" name="startTime" type="time" />
                </div>
                <div>
                  <label htmlFor="exception-end">End time</label>
                  <input id="exception-end" name="endTime" type="time" />
                </div>
                <div>
                  <label htmlFor="exception-reason">Reason</label>
                  <input id="exception-reason" name="reason" />
                </div>
                <button type="submit" disabled={!profileId}>
                  Add exception
                </button>
              </form>
            </fieldset>
          </section>

          <section data-testid="complementary-editor">
            <h2>Complementary services map</h2>
            <p>
              Category pairings used for discovery suggestions. This is one
              curated map for everyone, not a paid or per-client placement.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void post({
                  action: "addComplementary",
                  category: String(form.get("category") ?? ""),
                  suggestedCategory: String(form.get("suggestedCategory") ?? ""),
                });
              }}
            >
              <div>
                <label htmlFor="complementary-category">Source category</label>
                <select id="complementary-category" name="category" required>
                  {categoryOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="complementary-suggested">Suggested category</label>
                <select
                  id="complementary-suggested"
                  name="suggestedCategory"
                  required
                >
                  {categoryOptions.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit">Add suggestion</button>
            </form>
            <ul>
              {data.complementaryServices.map((pair) => (
                <li key={pair.id}>
                  {pair.category} → {pair.suggested_category}{" "}
                  <button
                    type="button"
                    onClick={() =>
                      void post({ action: "removeComplementary", id: pair.id })
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2>Admin actions</h2>
            <ul>
              {data.adminActions.map((action) => (
                <li key={action.id}>
                  {action.action} → {action.target} ({action.actor})
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
