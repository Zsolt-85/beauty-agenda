import { expect, test, type APIRequestContext } from "./fixtures";

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const adminHeaders = { "x-admin-secret": ADMIN_SECRET };

interface AdminRow {
  id: string;
  business_name: string;
  status: "pending" | "active" | "paused";
  phone_e164: string;
  trial_ends_at: string | null;
  [key: string]: unknown;
}

interface AdminPayload {
  profiles: AdminRow[];
  adminActions: Array<{ action: string; target: string }>;
  services: Array<{
    profile_id: string;
    name: string;
    duration_min: number;
    price_display: string;
  }>;
  availabilityRules: Array<{
    profile_id: string;
    weekday: number;
    start_time: string;
    end_time: string;
    slot_minutes: number;
  }>;
  availabilityExceptions: Array<{
    profile_id: string;
    date: string;
    start_time: string | null;
    end_time: string | null;
    reason: string | null;
  }>;
}

async function adminState(request: APIRequestContext): Promise<AdminPayload> {
  const response = await request.get("/api/admin", { headers: adminHeaders });
  expect(response.status(), "admin GET should succeed with the shared secret").toBe(
    200,
  );
  return (await response.json()) as AdminPayload;
}

function profileNamed(profiles: AdminRow[], businessName: string): AdminRow {
  const profile = profiles.find((row) => row.business_name === businessName);
  expect(profile, `missing profile ${businessName}`).toBeDefined();
  return profile!;
}

async function openAdminConsole(page: import("@playwright/test").Page) {
  await page.goto("/admin");
  await page.getByLabel("Admin secret").fill(ADMIN_SECRET);
  await page.getByRole("button", { name: "Load profiles" }).click();
}

test("admin actions require the shared secret and registration validates the phone", async ({
  request,
}) => {
  expect((await request.get("/api/admin")).status()).toBe(401);
  expect(
    (
      await request.post("/api/admin", {
        headers: { "x-admin-secret": "wrong-secret" },
        data: { action: "approve", profileId: "a0000000-0000-4000-8000-000000000001" },
      })
    ).status(),
  ).toBe(401);

  const badPhone = await request.post("/api/admin", {
    data: {
      action: "register",
      businessName: "Bad Phone",
      ownerName: "Test Owner",
      phone: "+1 555 0100",
      category: "massage",
      city: "Oradea",
      proofUrl: "https://example.com/proof.pdf",
    },
  });
  expect(badPhone.status()).toBe(400);
  expect((await badPhone.json()).error).toMatch(/Romanian mobile/i);
});

test("the registration screen has localized chrome, a tel phone and a proof example", async ({
  page,
}) => {
  await page.goto("/register?locale=en");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByTestId("language-switcher")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Become a provider",
  );
  await expect(page.getByText(/stays private until an admin approves it/i)).toBeVisible();

  const phone = page.getByLabel("Phone");
  await expect(phone).toHaveAttribute("type", "tel");
  await expect(phone).toHaveAttribute("aria-describedby", /phone-hint/);
  await expect(page.getByText(/Instagram or Facebook/i)).toBeVisible();
  await expect(page.getByLabel(/card|payment|invoice|deposit|fee/i)).toHaveCount(0);
});

test("registration marks its six required fields with a star", async ({ page }) => {
  await page.goto("/register?locale=en");
  await expect(page.locator('label[for] span[aria-hidden="true"]', { hasText: "*" })).toHaveCount(6);
});

test("registration is pending and invisible until an admin approves it", async ({
  page,
  request,
}) => {
  const businessName = "Test Massage Oradea";

  // Public registration form: phone and proof URL are exactly as specified.
  await page.goto("/register?locale=en");
  await expect(page.getByLabel(/card|payment|invoice|deposit|fee/i)).toHaveCount(0);
  await page.getByLabel("Business name").fill(businessName);
  await page.getByLabel("Owner name").fill("Test Owner");
  await page.getByLabel("Phone").fill("0770 441 923");
  await page.getByLabel("Category").selectOption("massage");
  await page.getByLabel("City").fill("Oradea");
  await page.getByLabel("Proof URL").fill("https://example.com/proof.pdf");
  await page.getByRole("button", { name: "Submit registration" }).click();

  // The success state names the next step (manual review, then approval) and
  // never invents a response-time promise.
  const success = page.getByTestId("register-success");
  await expect(success).toBeVisible();
  await expect(success).toContainText(/approval/i);
  await expect(success).not.toContainText(
    /\b\d+\s*(?:business\s+)?(?:days?|hours?|weeks?)\b/i,
  );

  // The stored row exists but is pending, with a normalized E.164 phone.
  let state = await adminState(request);
  let profile = profileNamed(state.profiles, businessName);
  expect(profile.status).toBe("pending");
  expect(profile.phone_e164).toBe("+40770441923");
  expect(profile.proof_url).toBe("https://example.com/proof.pdf");

  // Extra card/fee fields are ignored rather than persisted.
  const sneaky = await request.post("/api/admin", {
    data: {
      action: "register",
      businessName: "No Card Fields",
      ownerName: "Test Owner",
      phone: "0770 441 923",
      category: "massage",
      city: "Oradea",
      proofUrl: "https://example.com/proof.pdf",
      cardNumber: "4111111111111111",
      feeUsd: 20,
      status: "active",
    },
  });
  expect(sneaky.status()).toBe(201);
  state = await adminState(request);
  const sneakyRow = profileNamed(state.profiles, "No Card Fields");
  expect(sneakyRow.status).toBe("pending");
  expect(sneakyRow).not.toHaveProperty("cardNumber");
  expect(sneakyRow).not.toHaveProperty("feeUsd");

  // A pending profile is not in the public catalog.
  await page.goto("/");
  await expect(page.getByText(businessName)).toHaveCount(0);

  // Admin approves from the console.
  await openAdminConsole(page);
  await expect(page.getByLabel("Admin secret")).toHaveValue(ADMIN_SECRET);
  const row = page.getByRole("row").filter({ hasText: businessName });
  const trialWindowStart = Date.now();
  await row.getByRole("button", { name: "Approve", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Approve provider" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  const trialWindowEnd = Date.now();

  state = await adminState(request);
  profile = profileNamed(state.profiles, businessName);
  expect(profile.status).toBe("active");
  const trialEndsAt = Date.parse(profile.trial_ends_at ?? "");
  expect(Number.isNaN(trialEndsAt)).toBe(false);
  expect(trialEndsAt).toBeGreaterThanOrEqual(
    trialWindowStart + THIRTY_DAYS_MS - 5_000,
  );
  expect(trialEndsAt).toBeLessThanOrEqual(trialWindowEnd + THIRTY_DAYS_MS + 5_000);
  expect(
    state.adminActions.some(
      (action) => action.action === "approve" && action.target === profile.id,
    ),
  ).toBe(true);

  // Now it is public.
  await page.goto("/");
  await expect(page.getByText(businessName)).toBeVisible();
});

test("an approved provider can add services and availability rules", async ({
  page,
  request,
}) => {
  const businessName = "Test Nails Oradea";
  const registration = await request.post("/api/admin", {
    data: {
      action: "register",
      businessName,
      ownerName: "Test Owner",
      phone: "0740 111 222",
      category: "nails",
      city: "Oradea",
      proofUrl: "https://example.com/nails-proof.pdf",
    },
  });
  expect(registration.status()).toBe(201);
  let state = await adminState(request);
  const profile = profileNamed(state.profiles, businessName);
  expect(profile.status).toBe("pending");

  const approval = await request.post("/api/admin", {
    headers: adminHeaders,
    data: { action: "approve", profileId: profile.id },
  });
  expect(approval.status()).toBe(200);

  await openAdminConsole(page);
  await expect(page.getByLabel(/card|payment|invoice|deposit/i)).toHaveCount(0);
  await page
    .locator("section#admin-services")
    .getByLabel("Provider", { exact: true })
    .selectOption({ label: businessName });

  const service = page.getByRole("group", { name: "Service" });
  await service.getByLabel("Service name").fill("Gel manicure");
  await service.getByLabel("Description").fill("Display-only service description.");
  await service.getByLabel("Duration (minutes)").fill("45");
  await service.getByLabel("Price (display only)").fill("90 lei");
  await service.getByRole("button", { name: "Add service" }).click();

  const rule = page.getByRole("group", { name: "Availability rule" });
  await rule.getByLabel("Weekday").selectOption("1");
  await rule.getByLabel("Start time").fill("10:00");
  await rule.getByLabel("End time").fill("18:00");
  await rule.getByLabel("Slot minutes").fill("45");
  await rule.getByRole("button", { name: "Add rule" }).click();

  const exception = page.getByRole("group", { name: "Availability exception" });
  await exception.getByLabel("Date").fill("2030-01-01");
  await exception.getByRole("button", { name: "Add exception" }).click();

  state = await adminState(request);
  expect(
    state.services.find(
      (row) =>
        row.profile_id === profile.id &&
        row.name === "Gel manicure" &&
        row.duration_min === 45 &&
        row.price_display === "90 lei",
    ),
  ).toBeDefined();
  expect(
    state.availabilityRules.find(
      (row) =>
        row.profile_id === profile.id &&
        row.weekday === 1 &&
        row.start_time === "10:00" &&
        row.end_time === "18:00" &&
        row.slot_minutes === 45,
    ),
  ).toBeDefined();
  expect(
    state.availabilityExceptions.find(
      (row) =>
        row.profile_id === profile.id &&
        row.date === "2030-01-01" &&
        row.start_time === null &&
        row.end_time === null,
    ),
  ).toBeDefined();
  expect(
    state.adminActions.some((action) => action.target === profile.id),
  ).toBe(true);
});
