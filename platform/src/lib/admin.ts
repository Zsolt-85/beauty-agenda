/**
 * Server-only provider registration and admin operations.
 *
 * These functions are exported here rather than from `src/app/api/admin/route.ts`
 * because Next.js rejects any named export from a route module other than the
 * HTTP handlers and its config keys. The route is the HTTP adapter for them.
 *
 * Registration is public and never accepts money, card or fee data. Privileged
 * writes are authorized by the route (ADMIN_SECRET) before they reach this
 * module; all writes use the service-role client, never the browser client.
 */

import { randomUUID } from "node:crypto";
import { BUSINESS } from "@/lib/config";
import { completeBooking } from "@/lib/completion";
import { crossBookingRate } from "@/lib/credit";
import type {
  Booking,
  ComplementaryService,
  Profile,
  ProviderAccessCode,
  ReferralCredit,
  RegisterProviderInput,
} from "@/lib/db/types";
import { normalizePhone } from "@/lib/phone";
import { generateAccessCode } from "./pro-access";
import { signProviderToken } from "./signed-links";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

const TRIAL_MS = BUSINESS.trialDays * 24 * 60 * 60 * 1000;
const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

import { RouteError } from "./route-error";
export { RouteError } from "./route-error";

function trialEndsAt(from: Date = new Date()): string {
  return new Date(from.getTime() + TRIAL_MS).toISOString();
}

function requiredText(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new RouteError(`${label} is required`);
  }
  return value.trim();
}

function optionalText(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new RouteError(`${label} must be text`);
  return value.trim() || null;
}

function optionalProofUrl(value: unknown): string | null {
  const text = optionalText(value, "Proof URL");
  if (!text) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    return url.toString();
  } catch {
    throw new RouteError("Proof URL must be an http(s) URL");
  }
}

function positiveInt(value: unknown, label: string): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new RouteError(`${label} must be a positive integer`);
  }
  return parsed;
}

function timeOfDay(value: unknown, label: string): string {
  const text = requiredText(value, label);
  if (!TIME_OF_DAY.test(text)) {
    throw new RouteError(`${label} must use HH:MM`);
  }
  return text;
}

function optionalTimeOfDay(value: unknown, label: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  return timeOfDay(value, label);
}

function weekday(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 6) {
    throw new RouteError("Weekday must be between 0 and 6");
  }
  return parsed;
}

function isoDate(value: unknown): string {
  const text = requiredText(value, "Date");
  if (!ISO_DATE.test(text)) {
    throw new RouteError("Date must be YYYY-MM-DD");
  }
  const [year, month, day] = text.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  // Date.parse/Date.UTC roll impossible dates (e.g. 2026-02-31) into the next
  // month. Compare the components back so only real calendar days are kept.
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RouteError("Date must be YYYY-MM-DD");
  }
  return text;
}

function slugify(businessName: string): string {
  const base = businessName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${base || "provider"}-${randomUUID().slice(0, 8)}`;
}

async function insertRow(
  tableName: string,
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data, error } = await getSupabaseAdminClient()
    .from(tableName)
    .insert(values)
    .select()
    .single();
  if (error) throw new RouteError(error.message, 502);
  return (data ?? {}) as Record<string, unknown>;
}

async function recordAdminAction(
  action: string,
  target: string,
  actor = "admin",
): Promise<void> {
  const { error } = await getSupabaseAdminClient()
    .from("admin_actions")
    .insert({ actor, action, target });
  if (error) throw new RouteError(error.message, 502);
}

async function requireActiveProfile(id: string): Promise<void> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .select("status")
    .eq("id", id)
    .single();
  if (error) throw new RouteError("Profile not found", 404);
  if (data?.status !== "active") {
    throw new RouteError("Only approved (active) providers can be edited", 409);
  }
}

/** Minimal pilot metrics: no money, invoices or provider rankings. */
export interface AdminMetrics {
  /** Publicly listed (approved, not paused) providers. */
  providersLive: number;
  /** Distinct clients with at least one non-cancelled booking. */
  activeClients: number;
  /** Non-cancelled bookings; cancelled rows remain in the audit trail. */
  bookings: number;
  /** Clients with bookings at two or more distinct completed providers. */
  crossBookings: number;
  /** crossBookings / clients with at least one completed booking (0 when none). */
  crossBookingRate: number;
  /** Active (non-voided) $5 discount ledger rows. */
  credits: number;
  /** Voided ledger rows, kept for audit. */
  creditsVoided: number;
}

export function computeAdminMetrics(input: {
  profiles: Profile[];
  bookings: Booking[];
  credits: ReferralCredit[];
}): AdminMetrics {
  const liveBookings = input.bookings.filter((row) => row.status !== "cancelled");
  const activeClientIds = new Set(liveBookings.map((row) => row.client_id));

  // Only completed bookings count, and only their providers are distinct
  // providers. A confirmed or cancelled booking cannot make a cross-booker.
  const providersByClient = new Map<string, Set<string>>();
  for (const row of input.bookings) {
    if (row.status !== "completed") continue;
    const providers = providersByClient.get(row.client_id) ?? new Set<string>();
    providers.add(row.profile_id);
    providersByClient.set(row.client_id, providers);
  }
  const crossBookingClients = [...providersByClient.entries()].filter(
    ([, providers]) => providers.size >= 2,
  );

  return {
    providersLive: input.profiles.filter((row) => row.status === "active").length,
    activeClients: activeClientIds.size,
    bookings: liveBookings.length,
    crossBookings: crossBookingClients.length,
    crossBookingRate: crossBookingRate(
      [...providersByClient].map(([id, providers]) => ({
        id,
        providerIds: [...providers],
      })),
    ),
    credits: input.credits.filter((row) => !row.voided).length,
    creditsVoided: input.credits.filter((row) => row.voided).length,
  };
}

/** Provider "mark completed" is authorized by ADMIN_SECRET in the route. */
export async function markBookingComplete(
  bookingId: string,
  now: Date = new Date(),
): Promise<{ bookingId: string; status: string }> {
  const id = requiredText(bookingId, "Booking ID");
  await completeBooking(id, now);
  const { data, error } = await getSupabaseAdminClient()
    .from("bookings")
    .select("status")
    .eq("id", id)
    .single();
  if (error) throw new RouteError(error.message, 502);
  return { bookingId: id, status: (data as { status: string }).status };
}

/** Everything the console needs; callable only after the route checks ADMIN_SECRET. */
export async function getAdminState() {
  const supabase = getSupabaseAdminClient();
  const [
    profiles,
    adminActions,
    services,
    availabilityRules,
    availabilityExceptions,
    complementaryServices,
    bookings,
    referralCredits,
    accessCodes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase.from("admin_actions").select("*").order("created_at", { ascending: true }),
    supabase.from("services").select("*"),
    supabase.from("availability_rules").select("*"),
    supabase.from("availability_exceptions").select("*"),
    supabase.from("complementary_services").select("*"),
    supabase.from("bookings").select("*"),
    supabase.from("referral_credits").select("*"),
    supabase.from("provider_access_codes").select("*").order("created_at", { ascending: false }),
  ]);
  for (const result of [
    profiles,
    adminActions,
    services,
    availabilityRules,
    availabilityExceptions,
    complementaryServices,
    bookings,
    referralCredits,
    accessCodes,
  ]) {
    if (result.error) throw new RouteError(result.error.message, 502);
  }

  const typedBookings = (bookings.data ?? []) as Booking[];
  const typedCredits = (referralCredits.data ?? []) as ReferralCredit[];

  return {
    profiles: (profiles.data ?? []) as Profile[],
    adminActions: adminActions.data ?? [],
    services: services.data ?? [],
    availabilityRules: availabilityRules.data ?? [],
    availabilityExceptions: availabilityExceptions.data ?? [],
    complementaryServices: (complementaryServices.data ?? []) as ComplementaryService[],
    bookings: typedBookings,
    providerAccessCodes: (accessCodes.data ?? []) as ProviderAccessCode[],
    metrics: computeAdminMetrics({
      profiles: (profiles.data ?? []) as Profile[],
      bookings: typedBookings,
      credits: typedCredits,
    }),
  };
}

/**
 * Public provider registration. Always lands as `pending`; the trial clock
 * starts now and is reset by approval. Extra fields (cards, fees, status) are
 * ignored rather than stored.
 */
export async function registerProvider(
  input: RegisterProviderInput,
): Promise<{ profileId: string; status: "pending" }> {
  const businessName = requiredText(input?.businessName, "Business name");
  const ownerName = requiredText(input?.ownerName, "Owner name");
  const category = requiredText(input?.category, "Category");
  const city = requiredText(input?.city, "City");
  const phoneE164 = normalizePhone(requiredText(input?.phone, "Phone"));
  if (!phoneE164) {
    throw new RouteError("Phone must be a Romanian mobile number");
  }

  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .insert({
      slug: slugify(businessName),
      owner_name: ownerName,
      business_name: businessName,
      phone_e164: phoneE164,
      category,
      city,
      description: optionalText(input?.description, "Description"),
      proof_url: optionalProofUrl(input?.proofUrl),
      status: "pending",
      trial_ends_at: trialEndsAt(),
    })
    .select("id,status")
    .single();

  if (error) {
    // Public registration path: never echo Supabase's raw message to the
    // browser. Log the detail server-side and return a generic validation error.
    console.error("[registerProvider] insert failed", error);
    throw new RouteError("Registration could not be completed", 502);
  }
  return { profileId: data.id as string, status: "pending" };
}

async function setStatus(
  id: string,
  status: "active" | "paused",
  resetTrial: boolean,
  actionLabel: "approve" | "pause" | "activate",
): Promise<Record<string, unknown>> {
  const profileId = requiredText(id, "Profile ID");
  const patch: Record<string, unknown> = { status };
  if (resetTrial) {
    patch.trial_ends_at = trialEndsAt();
    // Seven days of Pro start when the provider goes live, not at registration.
    patch.pro_access_until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .update(patch)
    .eq("id", profileId)
    .select("id,status,trial_ends_at")
    .single();
  if (error) throw new RouteError(error.message, 502);

  await recordAdminAction(actionLabel, profileId);
  return (data ?? {}) as Record<string, unknown>;
}

/** Approval makes a profile public and starts a fresh 30-day trial. */
export async function approveProfile(id: string): Promise<Record<string, unknown>> {
  return setStatus(id, "active", true, "approve");
}

/** Create a one-time 30-day code after offline payment is arranged. */
export async function makeAccessCode(profileId: string) {
  const id = requiredText(profileId, "Profile ID");
  await requireActiveProfile(id);
  const row = await insertRow("provider_access_codes", {
    code: generateAccessCode(),
    profile_id: id,
    duration_days: 30,
  });
  await recordAdminAction("make_access_code", id);
  return row;
}

/** Issue a passwordless Pro link; the owner delivers it on WhatsApp. */
export async function makeProLink(profileId: string) {
  const id = requiredText(profileId, "Profile ID");
  await requireActiveProfile(id);
  const token = signProviderToken(id, new Date(Date.now() + 365 * 24 * 60 * 60 * 1000));
  await recordAdminAction("make_pro_link", id);
  return { token, url: `/pro?token=${token}` };
}

/** Non-payment is a soft pause; the profile is never deleted. */
export async function pauseProfile(id: string): Promise<Record<string, unknown>> {
  return setStatus(id, "paused", false, "pause");
}

/**
 * Re-listing a paused provider restores visibility but does NOT restart the
 * 30-day trial: only approval stamps that window (Task 4 ruling).
 */
export async function activateProfile(id: string): Promise<Record<string, unknown>> {
  return setStatus(id, "active", false, "activate");
}

export async function addService(body: Record<string, unknown>, actor = "admin") {
  const profileId = requiredText(body.profileId, "Profile ID");
  await requireActiveProfile(profileId);
  const durationMin = positiveInt(body.durationMin, "Duration (minutes)");
  const { data: ruleRows, error: ruleError } = await getSupabaseAdminClient()
    .from("availability_rules")
    .select("slot_minutes")
    .eq("profile_id", profileId);
  if (ruleError) throw new RouteError(ruleError.message, 502);
  const slotLengths = [
    ...new Set((ruleRows ?? []).map((row) => (row as { slot_minutes: number }).slot_minutes)),
  ];
  if (slotLengths.length > 1) {
    throw new RouteError(
      "This provider has conflicting availability slot lengths; fix those first",
      409,
    );
  }
  // A booking always covers the generated slot, so a different displayed
  // duration would silently mislead the client (Task 6 ruling). With no rules
  // yet there is no length to compare; addAvailabilityRule enforces the
  // reverse direction when the grid is created.
  if (slotLengths.length === 1 && slotLengths[0] !== durationMin) {
    throw new RouteError(
      `Duration must equal the availability slot length (${slotLengths[0]} minutes)`,
      422,
    );
  }

  const row = await insertRow("services", {
    profile_id: profileId,
    name: requiredText(body.name, "Service name"),
    description: optionalText(body.description, "Description"),
    duration_min: durationMin,
    price_display: requiredText(body.priceDisplay, "Price (display only)"),
    active: true,
  });
  await recordAdminAction("add_service", profileId, actor);
  return row;
}

export async function addAvailabilityRule(body: Record<string, unknown>, actor = "admin") {
  const profileId = requiredText(body.profileId, "Profile ID");
  await requireActiveProfile(profileId);
  const start = timeOfDay(body.startTime, "Start time");
  const end = timeOfDay(body.endTime, "End time");
  if (start >= end) throw new RouteError("Start time must be before end time");
  const slotMinutes = positiveInt(body.slotMinutes, "Slot minutes");

  // Mirror of addService: existing services must keep matching the slot grid.
  const { data: serviceRows, error: serviceError } = await getSupabaseAdminClient()
    .from("services")
    .select("duration_min")
    .eq("profile_id", profileId);
  if (serviceError) throw new RouteError(serviceError.message, 502);
  const durations = [
    ...new Set((serviceRows ?? []).map((row) => (row as { duration_min: number }).duration_min)),
  ];
  if (durations.length > 0 && (durations.length > 1 || durations[0] !== slotMinutes)) {
    throw new RouteError(
      "Slot minutes must equal the duration of this provider's services",
      422,
    );
  }

  const row = await insertRow("availability_rules", {
    profile_id: profileId,
    weekday: weekday(body.weekday),
    start_time: start,
    end_time: end,
    slot_minutes: slotMinutes,
  });
  await recordAdminAction("add_availability_rule", profileId, actor);
  return row;
}

export async function addAvailabilityException(body: Record<string, unknown>, actor = "admin") {
  const profileId = requiredText(body.profileId, "Profile ID");
  await requireActiveProfile(profileId);
  const start = optionalTimeOfDay(body.startTime, "Start time");
  const end = optionalTimeOfDay(body.endTime, "End time");
  if ((start === null) !== (end === null)) {
    throw new RouteError("Both exception times must be given, or neither");
  }
  if (start && end && start >= end) {
    throw new RouteError("Start time must be before end time");
  }
  const row = await insertRow("availability_exceptions", {
    profile_id: profileId,
    date: isoDate(body.date),
    start_time: start,
    end_time: end,
    reason: optionalText(body.reason, "Reason"),
  });
  await recordAdminAction("add_availability_exception", profileId, actor);
  return row;
}

function suggestionCategory(value: unknown, label: string): string {
  const text = requiredText(value, label).toLowerCase();
  if (!/^[a-z0-9][a-z0-9 -]{0,39}$/.test(text)) {
    throw new RouteError(`${label} must be a simple category name`);
  }
  return text;
}

/** Admin-editable complementarity map; never a paid or per-client placement. */
export async function addComplementaryService(body: Record<string, unknown>) {
  const category = suggestionCategory(body.category, "Category");
  const suggestedCategory = suggestionCategory(
    body.suggestedCategory,
    "Suggested category",
  );
  if (category === suggestedCategory) {
    throw new RouteError("A category cannot complement itself");
  }

  const { error } = await getSupabaseAdminClient()
    .from("complementary_services")
    .upsert(
      { category, suggested_category: suggestedCategory },
      { onConflict: "category,suggested_category" },
    );
  if (error) throw new RouteError(error.message, 502);

  await recordAdminAction("add_complementary", `${category}->${suggestedCategory}`);
  return { category, suggested_category: suggestedCategory };
}

export async function removeComplementaryService(body: Record<string, unknown>) {
  const id = requiredText(body.id, "Suggestion ID");
  const { error } = await getSupabaseAdminClient()
    .from("complementary_services")
    .delete()
    .eq("id", id);
  if (error) throw new RouteError(error.message, 502);

  await recordAdminAction("remove_complementary", id);
  return { id };
}
