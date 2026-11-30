/** Services catalogue, approved-provider forms and the complementarity map. */

import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { interpolate } from "@/lib/i18n/messages";
import type {
  ComplementaryService,
  Profile,
  Service,
} from "@/lib/db/types";
import styles from "./page.module.css";
import AdminSection, {
  adminText,
  displayReference,
  statusText,
  type PendingAction,
} from "./sections";

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface ServicesSectionProps {
  services: Service[];
  activeProfiles: Profile[];
  complementaryServices: ComplementaryService[];
  providerNames: Map<string, string>;
  categoryOptions: string[];
  profileId: string;
  busy: boolean;
  onSelectProfile: (profileId: string) => void;
  onPost: (body: Record<string, unknown>) => void;
  onAsk: (action: PendingAction) => void;
}

export default function ServicesSection({
  services,
  activeProfiles,
  complementaryServices,
  providerNames,
  categoryOptions,
  profileId,
  busy,
  onSelectProfile,
  onPost,
  onAsk,
}: ServicesSectionProps) {
  return (
    <AdminSection
      id="admin-services"
      title={adminText("admin.nav.services")}
      description={adminText("admin.services.lead")}
    >
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <caption>{adminText("admin.table.services")}</caption>
          <thead>
            <tr>
              <th scope="col">{adminText("admin.col.provider")}</th>
              <th scope="col">{adminText("admin.col.service")}</th>
              <th scope="col">{adminText("admin.col.duration")}</th>
              <th scope="col">{adminText("admin.col.price")}</th>
              <th scope="col">{adminText("admin.col.status")}</th>
            </tr>
          </thead>
          <tbody>
            {services.map((service) => (
              <tr key={service.id}>
                <td>
                  {providerNames.get(service.profile_id) ??
                    displayReference(service.profile_id)}
                </td>
                <td>{service.name}</td>
                <td>
                  {interpolate(adminText("admin.col.minutes"), {
                    count: String(service.duration_min),
                  })}
                </td>
                <td>{service.price_display}</td>
                <td>
                  <Badge tone={service.active ? "success" : "neutral"}>
                    {statusText(service.active ? "active" : "paused")}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.editor}>
        <h3 className={styles.editorHeading}>{adminText("admin.services.editor")}</h3>
        <div className={styles.fieldRow}>
          <Field id="edit-profile" label={adminText("admin.services.provider")}>
            <select
              id="edit-profile"
              value={profileId}
              onChange={(event) => onSelectProfile(event.target.value)}
            >
              {activeProfiles.length === 0 && (
                <option value="">{adminText("admin.services.noProviders")}</option>
              )}
              {activeProfiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.business_name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className={styles.formGrid}>
          <fieldset className={styles.fieldset}>
            <legend>{adminText("admin.services.fieldset.service")}</legend>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                onPost({
                  action: "addService",
                  profileId,
                  name: String(form.get("name") ?? ""),
                  description: String(form.get("description") ?? "") || null,
                  durationMin: Number(form.get("durationMin")),
                  priceDisplay: String(form.get("priceDisplay") ?? ""),
                });
              }}
            >
              <Field id="service-name" label={adminText("admin.services.name")}>
                <input id="service-name" name="name" required />
              </Field>
              <Field
                id="service-description"
                label={adminText("admin.services.description")}
              >
                <textarea id="service-description" name="description" rows={2} />
              </Field>
              <Field id="service-duration" label={adminText("admin.services.duration")}>
                <input
                  id="service-duration"
                  name="durationMin"
                  type="number"
                  min="1"
                  required
                />
              </Field>
              <Field id="service-price" label={adminText("admin.services.price")}>
                <input id="service-price" name="priceDisplay" required />
              </Field>
              <Button type="submit" disabled={busy || !profileId}>
                {adminText("admin.services.addService")}
              </Button>
            </form>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend>{adminText("admin.services.fieldset.rule")}</legend>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                onPost({
                  action: "addAvailabilityRule",
                  profileId,
                  weekday: Number(form.get("weekday")),
                  startTime: String(form.get("startTime") ?? ""),
                  endTime: String(form.get("endTime") ?? ""),
                  slotMinutes: Number(form.get("slotMinutes")),
                });
              }}
            >
              <Field id="rule-weekday" label={adminText("admin.services.weekday")}>
                <select id="rule-weekday" name="weekday" defaultValue="1">
                  {WEEKDAYS.map((_, index) => (
                    <option key={index} value={index}>
                      {adminText(`weekday.${index}`)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="rule-start" label={adminText("admin.services.start")}>
                <input id="rule-start" name="startTime" type="time" required />
              </Field>
              <Field id="rule-end" label={adminText("admin.services.end")}>
                <input id="rule-end" name="endTime" type="time" required />
              </Field>
              <Field id="rule-slot" label={adminText("admin.services.slotMinutes")}>
                <input
                  id="rule-slot"
                  name="slotMinutes"
                  type="number"
                  min="1"
                  required
                />
              </Field>
              <Button type="submit" disabled={busy || !profileId}>
                {adminText("admin.services.addRule")}
              </Button>
            </form>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend>{adminText("admin.services.fieldset.exception")}</legend>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                onPost({
                  action: "addAvailabilityException",
                  profileId,
                  date: String(form.get("date") ?? ""),
                  startTime: String(form.get("startTime") ?? "") || null,
                  endTime: String(form.get("endTime") ?? "") || null,
                  reason: String(form.get("reason") ?? "") || null,
                });
              }}
            >
              <Field id="exception-date" label={adminText("admin.services.date")}>
                <input id="exception-date" name="date" type="date" required />
              </Field>
              <Field id="exception-start" label={adminText("admin.services.start")}>
                <input id="exception-start" name="startTime" type="time" />
              </Field>
              <Field id="exception-end" label={adminText("admin.services.end")}>
                <input id="exception-end" name="endTime" type="time" />
              </Field>
              <Field id="exception-reason" label={adminText("admin.services.reason")}>
                <input id="exception-reason" name="reason" />
              </Field>
              <Button type="submit" disabled={busy || !profileId}>
                {adminText("admin.services.addException")}
              </Button>
            </form>
          </fieldset>
        </div>

        <section
          data-testid="complementary-editor"
          className={styles.subPanel}
          aria-labelledby="complementary-heading"
        >
          <h3 id="complementary-heading">{adminText("admin.complementary.title")}</h3>
          <p className={styles.note}>{adminText("admin.complementary.lead")}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              onPost({
                action: "addComplementary",
                category: String(form.get("category") ?? ""),
                suggestedCategory: String(form.get("suggestedCategory") ?? ""),
              });
            }}
          >
            <Field
              id="complementary-category"
              label={adminText("admin.complementary.source")}
            >
              <select id="complementary-category" name="category" required>
                {categoryOptions.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id="complementary-suggested"
              label={adminText("admin.complementary.suggested")}
            >
              <select id="complementary-suggested" name="suggestedCategory" required>
                {categoryOptions.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </Field>
            <Button type="submit" disabled={busy}>
              {adminText("admin.complementary.add")}
            </Button>
          </form>
          <ul className={styles.list}>
            {complementaryServices.map((pair, index) => (
              <li
                key={pair.id ?? `${pair.category}-${pair.suggested_category}-${index}`}
              >
                <span>
                  {pair.category} → {pair.suggested_category}
                </span>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    onAsk({
                      kind: "remove",
                      name: `${pair.category} → ${pair.suggested_category}`,
                      suggestionId: pair.id,
                    })
                  }
                >
                  {adminText("admin.action.remove")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminSection>
  );
}
