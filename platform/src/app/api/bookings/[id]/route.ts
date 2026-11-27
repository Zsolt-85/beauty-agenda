import { NextResponse } from "next/server";
import { RouteError } from "@/lib/admin";
import {
  cancelBooking,
  rescheduleBooking,
  siteOriginFromRequest,
} from "@/lib/bookings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * PATCH /api/bookings/:id — cancel or reschedule with a signed booking link.
 * The token is checked against the row's client; cancellations keep the row.
 */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body: unknown = await request.json().catch(() => ({}));
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new RouteError("A JSON object is required");
    }
    const data = body as Record<string, unknown>;
    const token =
      typeof data.token === "string"
        ? data.token
        : new URL(request.url).searchParams.get("token");
    const action = data.action ?? "cancel";
    const siteOrigin = siteOriginFromRequest(request);

    if (action === "cancel") {
      const booking = await cancelBooking(id, token);
      return NextResponse.json({ bookingId: booking.id, status: booking.status });
    }

    if (action === "reschedule") {
      const result = await rescheduleBooking(
        id,
        token,
        data.startAt,
        siteOrigin,
      );
      return NextResponse.json({
        bookingId: result.bookingId,
        previousBookingId: id,
        status: "confirmed",
        signedLink: result.signedLink,
        whatsappText: result.whatsappText,
        whatsappUrl: result.whatsappUrl,
      });
    }

    throw new RouteError("Unknown booking action", 400);
  } catch (error) {
    const status = error instanceof RouteError ? error.status : 500;
    const message =
      error instanceof Error ? error.message : "The booking could not be changed";
    return NextResponse.json({ error: message }, { status });
  }
}
