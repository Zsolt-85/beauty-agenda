import { NextResponse } from "next/server";
import { RouteError } from "@/lib/admin";
import { createBooking, siteOriginFromRequest } from "@/lib/bookings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public booking creation. All validation and writes are server-side. */
export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new RouteError("A JSON booking object is required");
    }

    const result = await createBooking(
      body as Record<string, unknown>,
      siteOriginFromRequest(request),
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const status = error instanceof RouteError ? error.status : 500;
    const message =
      error instanceof Error ? error.message : "The booking could not be completed";
    return NextResponse.json({ error: message }, { status });
  }
}
