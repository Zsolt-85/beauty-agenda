import { expect, test as base } from "@playwright/test";

const REST_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";

export { expect };
export type { APIRequestContext, Page } from "@playwright/test";

/**
 * One shared, automatic reset for every e2e spec. The harness restores its
 * seeded fixtures on `/__e2e/reset`; running this as an auto fixture keeps one
 * spec's bookings, reviews or admin mutations from changing another spec's
 * result, whatever order Playwright picks.
 */
export const test = base.extend<{ resetFixtures: void }>({
  resetFixtures: [
    async ({ request }, use) => {
      const response = await request.post(`${REST_BASE}/__e2e/reset`);
      expect(response.status(), "reset harness fixtures").toBe(200);
      await use();
    },
    { auto: true },
  ],
});
