/**
 * Database row types for the marketplace schema.
 *
 * These mirror the columns in `supabase/migrations/0001_init.sql` exactly
 * (snake_case, as returned by Supabase). Timestamps are ISO-8601 strings.
 */

export type IsoTimestamp = string;
export type IsoDate = string;
export type TimeOfDay = string;

export type ProfileStatus = "pending" | "active" | "paused";
export type BookingStatus = "confirmed" | "completed" | "cancelled";
export type Locale = "ro" | "hu" | "en";

/**
 * Public registration input (camelCase domain object). Contains only identity
 * and catalog data: no card, fee or payment fields are accepted.
 */
export interface RegisterProviderInput {
  businessName: string;
  ownerName: string;
  phone: string;
  category: string;
  city: string;
  proofUrl?: string | null;
  description?: string | null;
}

/** A provider business. Public only while `status = 'active'`. */
export interface Profile {
  id: string;
  slug: string;
  owner_name: string;
  business_name: string;
  phone_e164: string;
  category: string;
  city: string;
  description: string | null;
  proof_url: string | null;
  status: ProfileStatus;
  trial_ends_at: IsoTimestamp | null;
  created_at: IsoTimestamp;
}

/** A bookable service. `price_display` is free text and is never charged. */
export interface Service {
  id: string;
  profile_id: string;
  name: string;
  description: string | null;
  duration_min: number;
  price_display: string;
  active: boolean;
}

/** Recurring weekly availability. `weekday` is 0 = Sunday ... 6 = Saturday. */
export interface AvailabilityRule {
  id: string;
  profile_id: string;
  weekday: number;
  start_time: TimeOfDay;
  end_time: TimeOfDay;
  slot_minutes: number;
}

/**
 * A date-specific override. Both times null means the whole day is blocked;
 * otherwise the window between them is blocked.
 */
export interface AvailabilityException {
  id: string;
  profile_id: string;
  date: IsoDate;
  start_time: TimeOfDay | null;
  end_time: TimeOfDay | null;
  reason: string | null;
}

/**
 * A client, keyed by E.164 phone. `origin_profile_id` is set once on first
 * registration and is immutable — it drives the referral credit.
 */
export interface Client {
  id: string;
  phone_e164: string;
  email: string | null;
  locale: string;
  origin_profile_id: string | null;
  attributed_at: IsoTimestamp | null;
  created_at: IsoTimestamp;
}

export interface Booking {
  id: string;
  client_id: string;
  profile_id: string;
  service_id: string;
  start_at: IsoTimestamp;
  end_at: IsoTimestamp;
  status: BookingStatus;
  completed_at: IsoTimestamp | null;
  created_at: IsoTimestamp;
}

/** A verified review: one per completed booking, by the booking's client. */
export interface Review {
  id: string;
  booking_id: string;
  client_id: string;
  profile_id: string;
  rating: number;
  text: string | null;
  created_at: IsoTimestamp;
}

/** Referral credit ledger entry (a fee discount, never a payment). */
export interface ReferralCredit {
  id: string;
  client_id: string;
  origin_profile_id: string;
  booked_profile_id: string;
  booking_id: string;
  amount_usd: number;
  created_at: IsoTimestamp;
  voided: boolean;
}

/** Append-only audit trail for admin operations. */
export interface AdminAction {
  id: string;
  actor: string;
  action: string;
  target: string;
  created_at: IsoTimestamp;
}

/** Admin-editable "what goes well with this category" suggestion map. */
export interface ComplementaryService {
  id: string;
  category: string;
  suggested_category: string;
}
