import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AdminSection, {
  ADMIN_SECTIONS,
  AdminRail,
  adminText,
  displayReference,
  formatAdminDate,
} from "../src/app/admin/sections";
import Field from "../src/components/ui/Field";
import { dictionary, LOCALES } from "../src/lib/i18n/messages";

describe("admin console sections", () => {
  it("renders a labelled section with its heading and content", () => {
    const html = renderToStaticMarkup(
      createElement(AdminSection, {
        id: "admin-providers",
        title: "Providers",
        description: "Approve providers",
        children: createElement("p", null, "Body"),
      }),
    );
    expect(html).toContain('<section');
    expect(html).toContain('id="admin-providers"');
    expect(html).toContain('aria-labelledby="admin-providers-heading"');
    expect(html).toContain('id="admin-providers-heading"');
    expect(html).toContain("Providers");
    expect(html).toContain("Body");
  });

  it("exposes a rail of seven labelled navigation links", () => {
    const html = renderToStaticMarkup(createElement(AdminRail));
    const labels = ADMIN_SECTIONS.map((section) => adminText(section.labelKey));
    expect(labels).toEqual([
      "Overview",
      "Providers",
      "Bookings",
      "Services",
      "Credits",
      "Pro access",
      "Audit",
    ]);
    expect(html).toContain('aria-label="Admin sections"');
    for (const label of labels) {
      expect(html).toContain(`>${label}</a>`);
    }
    expect([...html.matchAll(/<a /g)]).toHaveLength(7);
  });

  it("formats ISO dates and masks UUID references instead of showing them", () => {
    expect(formatAdminDate("2030-01-01T10:00:00.000Z")).toContain("2030");
    expect(formatAdminDate("2030-01-01T10:00:00.000Z")).not.toContain("T10:00");
    const id = "a0000000-0000-4000-8000-000000000001";
    const masked = displayReference(id);
    expect(masked).not.toBe(id);
    expect(masked).toContain("0001");
  });

  it("keeps the admin copy in every catalogue so no component holds UI text", () => {
    for (const locale of LOCALES) {
      const keys = Object.keys(dictionary(locale));
      for (const key of [
        "admin.title",
        "admin.nav.audit",
        "admin.table.providers",
        "admin.confirm.pause.action",
        "admin.audit.limit",
        "my.status.unknown",
        "register.error.phone",
      ]) {
        expect(keys, `${key} missing in ${locale}`).toContain(key);
      }
    }
    // Admin stays English for v1 in every locale.
    expect(adminText("admin.nav.providers")).toBe("Providers");
  });
});

describe("Field description wiring", () => {
  it("describes the control with the error node only when both hint and error exist", () => {
    const html = renderToStaticMarkup(
      createElement(Field, {
        id: "proofUrl",
        label: "Proof URL",
        hint: "A hint",
        error: "An error",
        children: createElement("input", { id: "proofUrl" }),
      }),
    );
    expect(html).toContain('aria-describedby="proofUrl-error"');
    expect(html).not.toContain("proofUrl-hint");
    expect(html).toContain('id="proofUrl-error"');
  });

  it("describes the control with the hint when there is no error", () => {
    const html = renderToStaticMarkup(
      createElement(Field, {
        id: "phone",
        label: "Phone",
        hint: "A hint",
        children: createElement("input", { id: "phone" }),
      }),
    );
    expect(html).toContain('aria-describedby="phone-hint"');
    expect(html).toContain('id="phone-hint"');
  });
});
