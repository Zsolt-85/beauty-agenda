import { expect, test } from "./fixtures";
import { signClientToken, signProviderToken } from "../../src/lib/signed-links";

const PROFILE = "a0000000-0000-4000-8000-000000000001";
const OTHER = "a0000000-0000-4000-8000-000000000002";
const CLIENT = "11111111-2222-4333-8444-555555555555";
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "e2e-admin-secret";

function providerHeader() {
  return {
    "x-provider-token": signProviderToken(
      PROFILE,
      new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    ),
  };
}

test("a client token cannot unlock the pro desk", async ({ request }) => {
  const token = signClientToken(
    CLIENT,
    "bookings",
    new Date(Date.now() + 24 * 60 * 60 * 1000),
  );
  const response = await request.get("/api/provider", {
    headers: { "x-provider-token": token },
  });
  expect(response.status()).toBe(401);
});

test("a provider token reads only its own state and stats", async ({ request }) => {
  const response = await request.get("/api/provider", { headers: providerHeader() });
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.profile.id).toBe(PROFILE);
  expect(body.accessUntil).toBeTruthy();
  expect(body.stats).toHaveProperty("occupancyPercent");
  expect(body.services.length).toBeGreaterThan(0);
});

test("an invalid code cannot change access", async ({ request }) => {
  const before = await request.get("/api/provider", { headers: providerHeader() });
  const response = await request.post("/api/provider", {
    headers: providerHeader(),
    data: { action: "redeem", code: "BA-30-0000" },
  });
  expect(response.status()).toBe(422);
  const after = await request.get("/api/provider", { headers: providerHeader() });
  expect((await after.json()).accessUntil).toBe((await before.json()).accessUntil);
});

test("a provider cannot edit another profile even if the body claims it", async ({ request }) => {
  const response = await request.post("/api/provider", {
    headers: providerHeader(),
    data: {
      action: "addService",
      profileId: OTHER,
      input: { name: "Hacked", description: "", duration_min: 60, price_display: "100 lei" },
    },
  });
  expect(response.status()).toBe(200);

  const own = await (await request.get("/api/provider", { headers: providerHeader() })).json();
  expect(own.services.map((row: { name: string }) => row.name)).toContain("Hacked");

  const admin = await request.get("/api/admin", {
    headers: { "x-admin-secret": ADMIN_SECRET },
  });
  const data = await admin.json();
  expect(
    data.services.some(
      (row: { name: string; profile_id: string }) => row.name === "Hacked" && row.profile_id === OTHER,
    ),
  ).toBe(false);
});

test("admin issues a link and a code that a provider can redeem", async ({ request }) => {
  const codeResponse = await request.post("/api/admin", {
    headers: { "x-admin-secret": ADMIN_SECRET },
    data: { action: "make_access_code", profileId: PROFILE },
  });
  expect(codeResponse.status()).toBe(200);
  const { code } = await codeResponse.json();
  expect(code).toMatch(/^BA-30-[A-Z2-9]{4}$/);

  const linkResponse = await request.post("/api/admin", {
    headers: { "x-admin-secret": ADMIN_SECRET },
    data: { action: "make_pro_link", profileId: PROFILE },
  });
  expect(linkResponse.status()).toBe(200);
  expect((await linkResponse.json()).token).toContain(".");

  const redeem = await request.post("/api/provider", {
    headers: providerHeader(),
    data: { action: "redeem", code },
  });
  expect(redeem.status()).toBe(200);
  const { accessUntil } = await redeem.json();
  const expected = new Date(Date.now() + 37 * 24 * 60 * 60 * 1000).toISOString();
  expect(new Date(accessUntil).getTime()).toBeGreaterThanOrEqual(new Date(expected).getTime() - 60000);
});

test("admin console issues a code and a pro link from the Pro access section", async ({ page }) => {
  await page.goto("/admin");
  await page.getByLabel("Admin secret").fill(ADMIN_SECRET);
  await page.getByRole("button", { name: "Load profiles" }).click();
  await page.getByRole("link", { name: "Pro access" }).click();

  await page.getByTestId("admin-pro-provider").selectOption(PROFILE);
  await page.getByTestId("admin-make-code").click();
  await expect(page.getByTestId("admin-code-list")).toContainText(/BA-30-[A-Z2-9]{4}/);

  await page.getByTestId("admin-make-link").click();
  await expect(page.getByTestId("admin-pro-link")).toHaveValue(
    /^https?:\/\/[^/]+\/pro\?token=.+\..+$/,
  );

  await page.getByRole("link", { name: "Audit" }).click();
  await expect(page.getByTestId("admin-audit-list")).toContainText("Issued Pro access code");
  await expect(page.getByTestId("admin-audit-list")).toContainText("Issued Pro link");
});

test("rejects blank required fields without changing the profile", async ({ request }) => {
  const before = await (await request.get("/api/provider", { headers: providerHeader() })).json();
  const response = await request.post("/api/provider", {
    headers: providerHeader(),
    data: {
      action: "saveProfile",
      businessName: "",
      ownerName: "Maya",
      phone: "+40770441923",
      category: "massage",
      city: "",
    },
  });
  expect(response.status()).toBe(422);
  const after = await (await request.get("/api/provider", { headers: providerHeader() })).json();
  expect(after.profile.city).toBe(before.profile.city);
  expect(after.profile.business_name).toBe(before.profile.business_name);
});

test("rejects an invalid phone and an unknown category", async ({ request }) => {
  const base = {
    action: "saveProfile",
    businessName: "Restore by Maya",
    ownerName: "Maya",
    phone: "+40770441923",
    category: "massage",
    city: "Oradea",
  };
  expect(
    (await request.post("/api/provider", { headers: providerHeader(), data: { ...base, phone: "123" } })).status(),
  ).toBe(422);
  expect(
    (await request.post("/api/provider", { headers: providerHeader(), data: { ...base, category: "unknown" } })).status(),
  ).toBe(422);
});

test("saves location and registered name through the provider API", async ({ request }) => {
  const response = await request.post("/api/provider", {
    headers: providerHeader(),
    data: {
      action: "saveProfile",
      businessName: "Maya Studio",
      ownerName: "Maya Pop",
      phone: "0770441923",
      category: "facial",
      city: "Cluj-Napoca",
      address: "Str. Mihai Viteazu 12",
      legalName: "Maya Wellness SRL",
      description: "Îngrijire blândă",
      phoneDisplay: "0040 770 441 923",
      whatsapp: "https://wa.me/40770441923",
      facebook: "https://facebook.com/maya",
    },
  });
  expect(response.status()).toBe(200);
  const desk = await (await request.get("/api/provider", { headers: providerHeader() })).json();
  expect(desk.profile).toMatchObject({
    business_name: "Maya Studio",
    owner_name: "Maya Pop",
    phone_e164: "+40770441923",
    category: "facial",
    city: "Cluj-Napoca",
    address: "Str. Mihai Viteazu 12",
    legal_name: "Maya Wellness SRL",
    description: "Îngrijire blândă",
  });
  expect(desk.profile.contact).toMatchObject({
    phoneDisplay: "0040 770 441 923",
    whatsapp: "https://wa.me/40770441923",
    facebook: "https://facebook.com/maya",
  });
});
