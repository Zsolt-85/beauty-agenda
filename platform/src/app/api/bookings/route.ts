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
    // Intentional, user-facing validation errors keep their message. Anything
    // else is an internal failure: log the details on the server and return a
    // generic message so Supabase/PostgREST text never reaches the browser.
    if (error instanceof RouteError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[/api/bookings] unexpected error", error);
    return NextResponse.json(
      { error: "The booking could not be completed" },
      { status: 500 },
    );
  }
}
