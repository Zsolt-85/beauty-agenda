/**
 * Review eligibility rules.
 *
 * Only the client who made a completed booking may review it, and only once.
 * `booking` and `existingReviews` are database rows, so identifiers are
 * snake_case (`client_id`, `booking_id`).
 */

import type { Booking, Review } from "./db/types";

export function reviewEligibility(
  booking: Booking,
  reviewerId: string,
  existingReviews: Review[],
): { eligible: boolean; reason: string } {
  if (booking.status !== "completed") {
    return {
      eligible: false,
      reason: "Only a completed booking can be reviewed.",
    };
  }

  if (reviewerId !== booking.client_id) {
    return {
      eligible: false,
      reason: "Only the client who made the booking can review it.",
    };
  }

  if (existingReviews.some((review) => review.booking_id === booking.id)) {
    return {
      eligible: false,
      reason: "This booking already has a review.",
    };
  }

  return {
    eligible: true,
    reason: "The booking client may leave one review.",
  };
}
