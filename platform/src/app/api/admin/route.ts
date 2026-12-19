/**
 * HTTP adapter for registration and admin actions.
 *
 * Registration is public and never accepts money, card or fee data. Every
 * privileged action requires the `x-admin-secret` header, checked here before
 * any service-role write. RLS is not widened to make these routes work.
 *
 * The business functions (registerProvider, approveProfile, pauseProfile,
 * activateProfile) live in `src/lib/admin.ts`: Next.js forbids named exports
 * other than HTTP handlers/config from a route module.
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  RouteError,
  activateProfile,
  addAvailabilityException,
  addAvailabilityRule,
  addComplementaryService,
  addService,
  approveProfile,
  getAdminState,
  makeAccessCode,
  makeProLink,
  markBookingComplete,
  pauseProfile,
  registerProvider,
  removeComplementaryService,
} from "@/lib/admin";
import type { RegisterProviderInput } from "@/lib/db/types";

export const runtime = "nodejs";

function secretMatches(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function requireAdmin(request: NextRequest): void {
  const expected = process.env.ADMIN_SECRET;
  if (!expected) throw new RouteError("Admin access is not configured", 503);
  const provided = request.headers.get("x-admin-secret") ?? "";
  if (!provided || !secretMatches(provided, expected)) {
    throw new RouteError("Invalid admin secret", 401);
  }
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof RouteError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("[/api/admin] unexpected error", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

function profileIdOf(body: Record<string, unknown>): string {
  if (typeof body.profileId !== "string" || !body.profileId.trim()) {
    throw new RouteError("Profile ID is required");
  }
  return body.profileId.trim();
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    requireAdmin(request);
    return NextResponse.json(await getAdminState());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      throw new RouteError("Request body must be JSON");
    }

    switch (body.action) {
      case "register":
        return NextResponse.json(
          await registerProvider(body as unknown as RegisterProviderInput),
          { status: 201 },
        );

      case "approve":
        requireAdmin(request);
        return NextResponse.json(await approveProfile(profileIdOf(body)));

      case "pause":
        requireAdmin(request);
        return NextResponse.json(await pauseProfile(profileIdOf(body)));

      case "activate":
        requireAdmin(request);
        return NextResponse.json(await activateProfile(profileIdOf(body)));

      case "complete":
        requireAdmin(request);
        if (typeof body.bookingId !== "string" || !body.bookingId.trim()) {
          throw new RouteError("Booking ID is required");
        }
        return NextResponse.json(await markBookingComplete(body.bookingId.trim()));

      case "make_access_code":
        requireAdmin(request);
        return NextResponse.json(await makeAccessCode(profileIdOf(body)));

      case "make_pro_link":
        requireAdmin(request);
        return NextResponse.json(await makeProLink(profileIdOf(body)));

      case "addService":
        requireAdmin(request);
        return NextResponse.json(await addService(body), { status: 201 });

      case "addAvailabilityRule":
        requireAdmin(request);
        return NextResponse.json(await addAvailabilityRule(body), { status: 201 });

      case "addAvailabilityException":
        requireAdmin(request);
        return NextResponse.json(await addAvailabilityException(body), { status: 201 });

      case "addComplementary":
        requireAdmin(request);
        return NextResponse.json(await addComplementaryService(body), { status: 201 });

      case "removeComplementary":
        requireAdmin(request);
        return NextResponse.json(await removeComplementaryService(body));

      default:
        throw new RouteError(`Unknown action: ${String(body.action)}`);
    }
  } catch (error) {
    return errorResponse(error);
  }
}
