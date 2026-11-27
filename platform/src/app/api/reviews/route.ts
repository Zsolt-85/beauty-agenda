import { NextResponse } from "next/server";
import { RouteError } from "@/lib/admin";
import { submitReview } from "@/lib/client-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/reviews — body `{ token, rating, text, bookingId? }`.
 * The review-purpose signed token identifies the client; eligibility and the
 * one-review-per-booking rule are re-checked server-side before the insert.
 * There is deliberately no DELETE handler: providers cannot remove reviews.
 */
export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new RouteError("A JSON review object is required");
    }
    const result = await submitReview(body as Record<string, unknown>);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const status = error instanceof RouteError ? error.status : 500;
    const message =
      error instanceof Error ? error.message : "The review could not be published";
    return NextResponse.json({ error: message }, { status });
  }
}
