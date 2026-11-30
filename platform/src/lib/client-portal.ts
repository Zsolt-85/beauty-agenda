/**
 * Server-only client portal: bookings by signed link and verified reviews.
 *
 * Client-specific rows and every write use the service-role client, so the
 * browser can never query bookings or mint a review (RLS stays strict). The
 * public catalog reads (active provider/service names and published reviews)
 * go through the request's anon server client. A token's *purpose* is checked
 * before any of these reads or writes — a valid signature alone is not enough.
 */

import { RouteError } from "@/lib/admin";
import type { Booking, Review } from "@/lib/db/types";
import type { Locale } from "@/lib/i18n/messages";
import { reviewEligibility } from "@/lib/reviews";
import {
  signClientToken,
  verifyClientTokenForPurpose,
  type ClientTokenPayload,
  type ClientTokenPurpose,
} from "@/lib/signed-links";
import {
  getSupabaseAdminClient,
  getSupabaseServerClient,
} from "@/lib/supabase/server";

const REVIEW_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_REVIEW_TEXT = 2000;

export interface Eligibility {
  eligible: boolean;
  reason: string;
}

export interface ClientBooking {
  booking: Booking;
  eligibility: Eligibility;
  reviewLink: string | null;
}

export interface ReviewContext {
  token: string;
  clientId: string;
  booking: Booking;
  eligibility: Eligibility;
}

export interface PortalNames {
  profiles: Map<string, string>;
  services: Map<string, string>;
  /** Public profile slugs, so a thank-you page can link back to the profile. */
  slugs: Map<string, string>;
}

/** A token with the wrong purpose is indistinguishable from an invalid one. */
export function clientClaims(
  token: unknown,
  purpose: ClientTokenPurpose,
): ClientTokenPayload {
  if (typeof token !== "string" || !token) {
    throw new RouteError("A signed client link is required", 401);
  }
  const claims = verifyClientTokenForPurpose(token, purpose);
  if (!claims) {
    throw new RouteError("This link is invalid, expired, or not for this page", 401);
  }
  return claims;
}

/**
 * Review links are minted for the client, never for a phone number or email.
 * The booking is an additional query parameter; the server re-checks ownership
 * and eligibility when the link is opened and again when the form is posted.
 */
export function reviewLink(
  clientId: string,
  bookingId: string,
  locale: Locale,
): string | null {
  try {
    const token = signClientToken(
      clientId,
      "review",
      new Date(Date.now() + REVIEW_TTL_MS),
    );
    const query = new URLSearchParams({ booking: bookingId, locale });
    return `/review/${encodeURIComponent(token)}?${query.toString()}`;
  } catch {
    // Without LINK_SECRET no usable link can be issued; hide the control.
    return null;
  }
}

/** Public RLS read: what is actually published on provider profiles. */
export async function loadPublicReviews(): Promise<Review[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.from("reviews").select("*");
  if (error) throw new RouteError(error.message, 502);
  return (data ?? []) as Review[];
}

/** Public RLS read: display names only, never client phone numbers or emails. */
export async function loadPublicNames(): Promise<PortalNames> {
  const supabase = await getSupabaseServerClient();
  const [profiles, services] = await Promise.all([
    supabase.from("profiles").select("id,business_name,slug"),
    supabase.from("services").select("id,name"),
  ]);
  if (profiles.error || services.error) {
    throw new RouteError((profiles.error ?? services.error)!.message, 502);
  }
  return {
    profiles: new Map(
      ((profiles.data ?? []) as Array<{ id: string; business_name: string }>).map(
        (row) => [row.id, row.business_name],
      ),
    ),
    slugs: new Map(
      ((profiles.data ?? []) as Array<{ id: string; slug: string }>).map(
        (row) => [row.id, row.slug],
      ),
    ),
    services: new Map(
      ((services.data ?? []) as Array<{ id: string; name: string }>).map(
        (row) => [row.id, row.name],
      ),
    ),
  };
}

async function clientBookings(clientId: string): Promise<Booking[]> {
  const { data, error } = await getSupabaseAdminClient()
    .from("bookings")
    .select("*")
    .eq("client_id", clientId);
  if (error) throw new RouteError(error.message, 502);
  return (data ?? []) as Booking[];
}

export async function loadClientBookings(
  token: unknown,
  locale: Locale,
): Promise<{ clientId: string; bookings: ClientBooking[] }> {
  const claims = clientClaims(token, "bookings");
  const [bookings, reviews] = await Promise.all([
    clientBookings(claims.clientId),
    loadPublicReviews(),
  ]);

  return {
    clientId: claims.clientId,
    bookings: bookings.map((booking) => {
      const decision = reviewEligibility(booking, claims.clientId, reviews);
      return {
        booking,
        eligibility: { eligible: decision.eligible, reason: decision.reason },
        reviewLink: decision.eligible
          ? reviewLink(claims.clientId, booking.id, locale)
          : null,
      };
    }),
  };
}

export async function loadReviewContext(
  token: unknown,
  bookingId: string | undefined,
): Promise<ReviewContext> {
  const claims = clientClaims(token, "review");
  const [bookings, reviews] = await Promise.all([
    clientBookings(claims.clientId),
    loadPublicReviews(),
  ]);
  const booking = bookingId
    ? bookings.find((row) => row.id === bookingId)
    : bookings.find(
        (row) => reviewEligibility(row, claims.clientId, reviews).eligible,
      );
  if (!booking) throw new RouteError("Booking not found for this link", 404);

  const decision = reviewEligibility(booking, claims.clientId, reviews);
  return {
    token: typeof token === "string" ? token : "",
    clientId: claims.clientId,
    booking,
    eligibility: { eligible: decision.eligible, reason: decision.reason },
  };
}

function ratingOf(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
    throw new RouteError("Rating must be a whole number from 1 to 5", 422);
  }
  return value;
}

function textOf(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new RouteError("Review text must be text", 422);
  const text = value.trim();
  if (text.length > MAX_REVIEW_TEXT) {
    throw new RouteError(`Review text must be at most ${MAX_REVIEW_TEXT} characters`, 422);
  }
  return text || null;
}

/**
 * POST /api/reviews: the token must be review-purpose, the booking must belong
 * to that client and be completed, and it must not already be reviewed. The
 * unique index on reviews.booking_id is the final race-safe guard.
 */
export async function submitReview(body: Record<string, unknown>) {
  const claims = clientClaims(body.token, "review");
  const rating = ratingOf(body.rating);
  const text = textOf(body.text);
  const bookingId =
    typeof body.bookingId === "string" && body.bookingId ? body.bookingId : null;

  const supabase = getSupabaseAdminClient();
  const [bookings, reviews] = await Promise.all([
    clientBookings(claims.clientId),
    supabase.from("reviews").select("*").eq("client_id", claims.clientId),
  ]);
  if (reviews.error) throw new RouteError(reviews.error.message, 502);

  const booking = bookingId
    ? bookings.find((row) => row.id === bookingId)
    : bookings.find(
        (row) =>
          reviewEligibility(row, claims.clientId, reviews.data ?? []).eligible,
      );
  if (!booking) throw new RouteError("Booking not found for this link", 404);

  const decision = reviewEligibility(
    booking,
    claims.clientId,
    (reviews.data ?? []) as Review[],
  );
  if (!decision.eligible) throw new RouteError(decision.reason, 409);

  const { data, error } = await supabase
    .from("reviews")
    .insert({
      booking_id: booking.id,
      client_id: claims.clientId,
      profile_id: booking.profile_id,
      rating,
      text,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      throw new RouteError("This booking already has a review.", 409);
    }
    throw new RouteError(error.message, 502);
  }

  return {
    reviewId: (data as { id: string }).id,
    bookingId: booking.id,
    profileId: booking.profile_id,
    rating,
    text,
  };
}
