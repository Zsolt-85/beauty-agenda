/**
 * GET/POST /api/cron/complete — hourly auto-completion sweep.
 *
 * The secret header is checked before any service-role work. No browser token,
 * admin secret or public anon key can reach this route; the scheduler supplies
 * CRON_SECRET out of band. The business logic lives in src/lib/completion.ts
 * (Next.js forbids named exports from a route module).
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { autoCompleteExpired } from "@/lib/completion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function secretMatches(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function authorize(request: Request): NextResponse | null {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ error: "Cron access is not configured" }, { status: 503 });
  }
  const provided = request.headers.get("x-cron-secret") ?? "";
  if (!provided || !secretMatches(provided, expected)) {
    return NextResponse.json({ error: "Invalid cron secret" }, { status: 401 });
  }
  return null;
}

async function handle(request: Request): Promise<NextResponse> {
  const denied = authorize(request);
  if (denied) return denied;
  try {
    const completed = await autoCompleteExpired(new Date());
    return NextResponse.json({ completed });
  } catch (error) {
    console.error("[/api/cron/complete] unexpected error", error);
    return NextResponse.json({ error: "Auto-completion failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
