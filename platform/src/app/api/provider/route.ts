/**
 * HTTP adapter for the Pro desk. Authorization comes only from the signed
 * provider link in `x-provider-token`; client tokens and forged body ids are
 * rejected before any database access.
 */

import { NextResponse, type NextRequest } from "next/server";
import { applyProviderAction, getProviderState } from "@/lib/provider";
import { RouteError } from "@/lib/route-error";
import { verifyProviderToken } from "@/lib/signed-links";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function profileIdOf(request: NextRequest): string {
  const token = request.headers.get("x-provider-token") ?? "";
  const claims = verifyProviderToken(token);
  if (!claims || claims.purpose !== "provider") {
    throw new RouteError("Invalid or expired provider link", 401);
  }
  return claims.profileId;
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof RouteError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("[/api/provider] unexpected error", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    return NextResponse.json(await getProviderState(profileIdOf(request)));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const profileId = profileIdOf(request);
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      throw new RouteError("Request body must be JSON");
    }
    if (typeof body.action !== "string") throw new RouteError("Action is required", 422);
    return NextResponse.json(await applyProviderAction(profileId, body.action, body));
  } catch (error) {
    return errorResponse(error);
  }
}
