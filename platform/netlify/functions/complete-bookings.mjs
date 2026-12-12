/**
 * Netlify Scheduled Function — runs hourly on published deploys.
 *
 * It is deliberately a thin adapter: all completion and credit logic lives in
 * the app's `/api/cron/complete` route, which is protected by CRON_SECRET.
 * This avoids duplicating business rules or handing a second runtime the
 * service-role key. Netlify provides URL automatically for the live site.
 */
export const config = { schedule: "@hourly" };

export default async function completeBookings() {
  const siteUrl = process.env.URL || process.env.DEPLOY_PRIME_URL;
  if (!siteUrl) throw new Error("Missing Netlify URL environment variable");

  const response = await fetch(`${siteUrl.replace(/\/$/, "")}/api/cron/complete`, {
    method: "GET",
    headers: { "x-cron-secret": process.env.CRON_SECRET ?? "" },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Completion cron failed: ${response.status} ${body.slice(0, 200)}`);
  }

  const result = await response.json().catch(() => ({}));
  console.log("[cron] completed bookings:", result.completed ?? 0);
}
