import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://127.0.0.1:${PORT}`;

// The harness (and therefore the Next process it starts) gets these values.
// They are test-only placeholders and are never bundled into the browser.
process.env.NEXT_PUBLIC_SUPABASE_URL ??= `http://127.0.0.1:54321`;
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "e2e-anon-key";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "e2e-service-role-key";
process.env.ADMIN_SECRET ??= "e2e-admin-secret";
process.env.LINK_SECRET ??= "e2e-link-secret";
process.env.CRON_SECRET ??= "e2e-cron-secret";

export default defineConfig({
  testDir: "./test",
  testMatch: "e2e/**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    channel: "chrome", // installed system Chrome; no browser download needed
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node test/e2e/harness.mjs",
    url: `${BASE_URL}/__e2e_ready`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
